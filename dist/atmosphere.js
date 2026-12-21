import { bindTouchButton, onGestureInterruption } from "./touch-button.js";
import { requestLocation } from "./device-location.js";
import { modelAsset } from "./model-loading.js";
import { kolkata, presetAt } from "./kolkata.js";
import { wheelPixels } from "./wheel.js";
import { surfaceControls } from "./surface.js";
import { installSearch, panorama } from "./flight-places.js";
import { flight, layerSources, coordinates } from "./atmosphere-data.js?v=39";
import { atmosphereRenderer } from "./atmosphere-render.js";
import { tilePlan, mosaic, mercatorLimit } from "./flight-map.js?v=39";

const $ = (id) => document.getElementById(id);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = $("descent-canvas");
const scene = canvas.parentElement;
const article = $("descent-facts");
const sample = kolkata[0].point;
const start = kolkata.find(p=>p.model===new URL(location.href).searchParams.get("kolkata"));
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const format = (value) => number.format(value) + " km";
const altitudeOf = (index) => flight[index].altitude;
const layerAt = () => Math.max(0, flight.findIndex(({ id }) => "#" + id === location.hash));
let index = layerAt();
let shells = false, ions = false;
// Accept only an explicit projection from the globe, once in this tab.
// Device location and the coordinates entered in the form stay separate.
function fromGlobe() {
  const url=new URL(location.href);
  if (url.searchParams.get("from")!=="globe" || start) return null;
  url.searchParams.delete("from");
  history.replaceState(null,"",url);
  try {
    const point=JSON.parse(sessionStorage.getItem("atlas-globe-point"));
    sessionStorage.removeItem("atlas-globe-point");
    if (Array.isArray(point) && point.length===2 && point.every(Number.isFinite))
      return coordinates(...point,4);
  } catch { /* Storage may be disabled. */ }
  return null;
}
const selectedPoint=fromGlobe();
let target = selectedPoint ?? start?.point ?? sample;
let [latitude, longitude] = target;
let orbit = 0;
let altitude = altitudeOf(index);
let frame = 0;
let geolocationToken = 0;
let pausedAnimation;

const renderer = atmosphereRenderer(canvas, refresh);
const stops = flight.map(({ name, id }, i) => {
  const stop = document.createElement("button");
  stop.type = "button";
  stop.textContent = name;
  stop.setAttribute("aria-controls", "descent-facts");
  stop.onclick = () => select(i);
  stop.dataset.layer = id;
  document.querySelector(".descent-stops").append(stop);
  return stop;
});
for (const [label, source] of layerSources) {
  const row = document.createElement("li");
  const a = document.createElement("a");
  a.href = source;
  a.textContent = label;
  row.append(a);
  $("atmosphere-sources").append(row);
}

function refresh() {
  const status = $("descent-render-status"), retry = $("descent-retry");
  const state = renderer?.status ?? "unsupported";
  status.hidden = state === "ready";
  retry.hidden = state !== "unavailable";
  status.textContent = state === "loading" ? "Loading Earth imagery…"
    : state === "unavailable" ? "Earth imagery or the graphics context is unavailable."
    : state === "unsupported" ? "3D is unavailable in this browser. You can still step through the layer guide."
    : "";
  if (!frame) draw(performance.now());
}
let request, mapKey, fadeFrame, fadeStart = -Infinity, pending, journey = 0;
let overlays = [null, null];
let reloadStreet = false;
function mapNotice(message, failed = false, reload = false) {
  reloadStreet = reload;
  $("map-retry").textContent = reload ? "Reload page" : "Retry";
  $("map-notice").hidden = !message;
  $("map-state").textContent = message;
  $("map-retry").hidden = !failed;
}
const groundCanvas = $("street-canvas");
const compass = $("street-bearing");
const isLocal = () => !shells && index >= flight.length-2;
const onStreet = () => !!city && isLocal() && altitude <= .155;
let city, stage, turn=0, pitch=0, heading=0;
const surface=surfaceControls({
  canvas, motion, resetDirection,
  selectStop:id=>select(flight.findIndex(stop=>stop.id===id)),
  redraw:()=>draw(performance.now()),
});
const clearSearch=installSearch(aim);
$("height-sources").onchange=()=>{
  $("height-key").hidden=!$("height-sources").checked;
  draw(performance.now());
};
$("panorama").onclick=()=>{
  if (onStreet()) window.open(panorama(target,city.site,heading,streetPitch()),"_blank","noopener,noreferrer");
};
const tour = $("kolkata-stop");
tour.add(new Option("Visit a landmark…", ""));
for (const [i,place] of kolkata.entries()) tour.add(new Option(place.name,String(i)));
tour.onchange = () => {
  if (!tour.value) return;
  const place=kolkata[Number(tour.value)];
  aim(place.point,place.name,true);
};
function describeScene({polygons,spacing,elevation,map,research,default:unknown,landmark}) {
  $("landmark-key").hidden=!landmark;
  $("terrain-detail").textContent="Mapzen terrain · "+spacing+" m grid spacing · "+elevation+" m approximate elevation at landing.";
  $("height-detail").textContent=polygons
    ? number.format(polygons)+" building polygons · "+[landmark && landmark+" landmark models",map && number.format(map)+" map heights",research && number.format(research)+" satellite estimates",unknown && number.format(unknown)+" nominal heights (5 m)"].filter(Boolean).join(" · ")
    : "No mapped buildings here. This may reflect incomplete coverage.";
  $("show-sources").hidden=!polygons;
  $("research-detail").hidden=$("height-credit").hidden=!research;
}
function landmarkRange() {
  const {x,z} = surface.position ?? city.site;
  return Math.round(Math.hypot(city.focus.x-x, city.focus.z-z))+" m to building centre";
}
function streetPitch(){
  const focus=city?.site.landmark;
  return (focus ? Math.atan2(focus.aim-1.7,focus.distance) : 1.69-Math.PI/2)+pitch;
}
function resetDirection() { turn=pitch=0; }
compass.onclick=()=>{ resetDirection(); draw(performance.now()); };
groundCanvas.addEventListener("webglcontextlost", event=>{
  event.preventDefault();
  surface.close();
  city=stage=null;
  if (isLocal()) {
    mapNotice("3D scene interrupted",true);
    showReading(false);
    draw(performance.now());
  }
});
groundCanvas.addEventListener("webglcontextrestored",()=>{ if (isLocal()) requestDetail(true); });

// Re-request a rejected entry URL. A browser may still cache the failure
// of a child module until the document itself is reloaded.
let streetModules, moduleFailures = 0;
function streetModule(path) {
  const url = import.meta.resolve?.(path) ?? path;
  return modelAsset(url, source => import(source));
}
async function prepareCity(controller) {
  streetModules ??= [
    streetModule("./street-data.js?v=44"),
    streetModule("./street-render.js"),
  ];
  const modules = await Promise.all(streetModules.map(asset =>
    asset.state === "unavailable" ? asset.retry() : asset.ready));
  if (controller.signal.aborted || controller !== request) return;
  if (modules.includes(null)) {
    moduleFailures++;
    throw new Error("Street files unavailable");
  }
  moduleFailures = 0;
  const [{loadCity,sceneSummary,walker},{cityRenderer}] = modules;
  const deadline=setTimeout(()=>controller.abort(),15000);
  try {
    const data=await loadCity(target,controller.signal);
    if(controller.signal.aborted || controller!==request) return;
    stage ??= cityRenderer(groundCanvas);
    stage.load(data);
    city=data;
    surface.load(city,walker(city));
    describeScene(sceneSummary(city));
  } finally {clearTimeout(deadline);}
}

function requestDetail(force = false) {
  if (!renderer || !scene.clientWidth) return;
  const ground = isLocal();
  const plan = shells ? null : tilePlan(target, altitudeOf(index), scene.clientWidth / (scene.clientHeight || 1));
  // Keep the same mesh and satellite underlay across resizes and camera stops.
  const key = ground ? "local/"+target.join("/") : plan?.key ?? "none";
  if (!force && mapKey === key) return pending;
  pending = null;
  mapKey = key;
  request?.abort();
  request = null;
  if (!plan) {
    mapNotice(!shells && index > 0 ? "Outside map coverage · world texture only" : "");
    return;
  }
  const existing = overlays.find((map) => map?.key === plan.key);
  const wantMap = !existing && (!ground || (altitude > 1.2 && !motion.matches));
  const wantCity = ground && !city;
  if (existing) {
    overlays = [overlays[1]===existing ? overlays[0] : overlays[1],existing];
    fadeStart=-Infinity;
  }
  if (!wantMap && !wantCity) { mapNotice(""); return; }
  const controller = request = new AbortController();
  mapNotice(wantCity ? "Building terrain and streets…" : "Loading satellite imagery…");
  const satellite = new AbortController();
  controller.signal.addEventListener("abort",()=>satellite.abort(),{once:true});
  const imagery = wantMap ? mosaic(plan,satellite).then(map=>{
    if (controller!==request) return;
    overlays=[overlays[1],map];
    fadeStart=motion.matches ? -Infinity : performance.now();
    cancelAnimationFrame(fadeFrame);
    function fade(time) {
      if (!frame) draw(time);
      if (time < fadeStart+420) fadeFrame=requestAnimationFrame(fade);
    }
    fadeFrame=requestAnimationFrame(fade);
  }) : null;
  // Terrain gates touchdown. Satellite images may finish independently.
  if (ground) imagery?.catch(() => {});
  pending=Promise.allSettled([ground ? null : imagery,wantCity ? prepareCity(controller) : null]).then(([photo,mesh])=>{
    if(controller!==request) return;
    pending=null;
    if (ground && !city && moduleFailures > 1) {
      mapNotice("Street files unavailable. Reload to try again. Private targets will reset.", true, true);
    } else if(mesh.status==="rejected" || (ground && !city)) {
      mapNotice("Local 3D unavailable · holding above the target",true);
    } else if(photo.status==="rejected" && !ground) {
      mapNotice("Local imagery unavailable · regional view",true);
    } else mapNotice("");
    if (ground) showReading(false);
    if(!frame) draw(performance.now());
  });
  if (wantCity) showReading(false);
  return pending;
}
$("map-retry").onclick = async () => {
  if (reloadStreet) return location.reload();
  const token=journey;
  await requestDetail(true);
  if (token===journey && city && isLocal()) travel(altitudeOf(index));
};
function draw(time) {
  const camera = shells ? 18800 : !city ? Math.max(1.2,altitude) : altitude;
  const atTarget = !!renderer && !shells && altitude < 701 &&
    Math.abs(latitude - target[0]) < .000001 && Math.abs(((longitude-target[1]+540)%360)-180)<.000001;
  const local = city && atTarget && camera<1.1;
  const transition=local ? Math.min(1,(1.1-camera)/.30) : 0;
  const visibility=transition*transition*(3-2*transition);
  $("descent-altitude").textContent = camera<1 ? number.format(camera*1000)+" m" : format(camera);
  $("height-reference").textContent = local ? "Above local terrain" : "Above mean Earth radius";
  $("surface-marker").hidden = !atTarget || camera<.78;
  $("target-fix").hidden = !atTarget || camera>1;
  const fade = Math.min(1, Math.max(0, (time-fadeStart)/420));
  const maps = overlays.filter(Boolean).sort((a,b) => b.altitude-a.altitude);
  const blend = [0,0];
  if (atTarget) maps.forEach((map,i) => {
    const ratio = camera / map.altitude;
    const weight = map === overlays[1] ? fade : 1;
    blend[i] = Math.max(0,Math.min(1,(1.33-ratio)/.33))*weight;
  });
  if (blend[1] >= .99999) blend[0] = 0;
  const photo=maps.find(m=>m.altitude===1.2);
  $("sat-credit").hidden = !(visibility<1 && blend.some(v=>v>0) || local && photo && camera>.012);
  $("osm-credit").hidden = !local;
  groundCanvas.hidden=!local;
  compass.hidden=!local || camera>.155;
  $("scene-data").hidden=!onStreet();
  $("panorama").disabled=camera>.0018;
  if (onStreet()) {
    $("panorama").hidden=$("panorama-note").hidden=flight[index].id!=="surface" || !!city.site.water;
    $("scene-label").textContent=$("panorama").hidden ? "Local data" : "Local data & Street View";
  }
  if (local) {
    groundCanvas.style.opacity=String(visibility);
    const yaw=stage.draw(camera*1000,turn,pitch,photo,target[0],$("height-sources").checked,surface.position);
    heading=yaw;
    if (city.focus && onStreet() && flight[index].id==="surface") {
      const range=landmarkRange();
      if ($("layer-range").textContent!==range) $("layer-range").textContent=range;
    }
    const degrees=(Math.round(yaw*180/Math.PI)%360+360)%360;
    compass.querySelector("svg").style.transform="rotate("+(-degrees)+"deg)";
    compass.querySelector("span").textContent=["N","NE","E","SE","S","SW","W","NW"][Math.round(degrees/45)%8]+" "+degrees+"°";
  }
  surface.update(onStreet() && local && destination>=flight.length-2 ? {
    target, heading, pitch:streetPitch(), street:flight[index].id==="surface",
    ground:camera<=.001701 && flight[index].id==="surface",
  } : null);
  // A global texture cannot resolve a street. If the tile provider is
  // unavailable, keep a regional locator instead of stretching a few texels
  // over the screen. Retain the selected layer, marker and Retry action.
  // Hold the regional locator while the first tile set is pending. Ease
  // into the requested scale as that imagery becomes available.
  const reveal = !maps.length ? 0 : maps.length === 1 ? fade : 1;
  const regional = !shells && !local && camera < 1450 && reveal < 1;
  const shown = regional
    ? 1450 * Math.pow(camera / 1450, reveal * reveal * (3 - 2 * reveal))
    : camera;
  $("altitude-label").textContent = regional ? "Layer altitude" : "Camera altitude";
  if (regional) $("height-reference").textContent="Regional view";
  if (visibility<1) renderer?.draw({ latitude, longitude, altitude: shown, index, shells, ions, orbit: shells ? orbit : 0,
    animate: !motion.matches, time, maps, blend, target });
}
function showReading(animate) {
  const here = flight[index];
  stops.forEach((button, i) => {
    if (i === index) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  $("layer-title").textContent = here.name;
  $("layer-tag").textContent = here.tag;
  $("layer-range").textContent = here.high ? "≈ " + number.format(here.low) + "–" + format(here.high) : "Selected coordinates";
  $("layer-copy").textContent = here.copy;
  $("layer-landmark").textContent = here.landmark;
  $("kolkata-guide").hidden=!isLocal();
  $("kolkata-tour").hidden=isLocal();
  const preset=presetAt(target);
  tour.value=preset ? String(kolkata.indexOf(preset)) : "";
  tour.options[0].disabled=true;
  $("kolkata-source").hidden=!preset;
  if(preset)$("kolkata-source").href=preset.reference;
  if (shells && index>=flight.length-2) {
    $("layer-range").textContent="Inside the troposphere";
    $("layer-copy").textContent="Switch off 3D layer view to return to the local terrain.";
    $("layer-landmark").textContent="";
  } else if (isLocal()) {
    if (city) {
      const {site}=city;
      $("layer-range").textContent=here.id==="surface"
        ? (site.name || (site.offRoad ? "At the target" : "Nearby road")) + (site.d>=1 ? " · "+Math.round(site.d)+" m from target" : "")
        : "150 m above terrain";
      if (here.id==="surface" && site.offRoad) $("layer-copy").textContent="No nearby road was found. Look around the terrain at the selected coordinates.";
      if(here.id==="surface" && site.water) {
        $("layer-range").textContent="Water surface";
        $("layer-copy").textContent="The selected point is on mapped water. The camera stays here instead of moving to a nearby street.";
      }
      if (city.focus || preset===kolkata[0]) {
        $("layer-tag").textContent="Kolkata · "+here.name;
        $("layer-title").textContent=preset.name;
        $("layer-range").textContent=here.id==="surface" ? (city.focus ? landmarkRange() : site.name) : "150 m above terrain";
        $("layer-copy").textContent=preset.copy;
        $("layer-landmark").textContent=preset.note;
      }
      if (!city.blocks.length) $("layer-landmark").textContent="No building footprints available here. Showing the local terrain.";
    } else {
      $("layer-range").textContent=!renderer || Math.abs(target[0])>=mercatorLimit || (mapKey==="local/"+target.join("/") && !pending)
        ? "Street scene unavailable" : "Preparing the local scene";
      $("layer-copy").textContent=Math.abs(target[0])>=mercatorLimit
        ? "This target is beyond the street tiles’ latitude limit of about 85°. Choose another location for a ground view."
        : "The descent continues when local elevation and street data are available.";
      $("layer-landmark").textContent="Coverage varies by location. You can also select the Kolkata sample under Flight target.";
    }
  }
  $("ascend").disabled = index === 0;
  $("descend").disabled = index === flight.length - 1;
  // Name the destination in the accessibility tree without expanding the
  // mobile toolbar. Use the current layer, just like step() on a reversal.
  for (const [id,next] of [["ascend",index-1],["descend",index+1]]) {
    const stop = flight[next];
    if (stop) $(id).setAttribute("aria-description", "Next stop: " + stop.name);
    else $(id).removeAttribute("aria-description");
  }
  $("shells").setAttribute("aria-pressed", String(shells));
  $("ionosphere").setAttribute("aria-pressed", String(ions));
  $("ionosphere-note").hidden = !ions;
  $("descent-mode-note").textContent = destination !== index ? "Flying to " + flight[destination].name + " · Select a layer to stop there."
    : shells
    ? "Layer spacing exaggerated. Drag sideways to rotate, or scroll to highlight a layer."
    : isLocal() && city ? "Drag to look around · Tap the compass to reset"
    : "Scroll or swipe the globe to descend.";
  if (animate && !motion.matches) {
    pausedAnimation?.cancel();
    pausedAnimation = article.animate(
      [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 265, easing: "ease-out" },
    );
  }
}
async function travel(goal, [goalLat, goalLon] = target) {
  const token = ++journey;
  cancelAnimationFrame(frame);
  frame = 0;
  const detail = requestDetail();
  // Never block an atmospheric step on optional satellite downloads.
  // At the two ground stops wait for the local mesh before descending.
  if (isLocal()) await detail;
  if (token !== journey) return;
  if (isLocal() && !city) {
    altitude=Math.max(altitude,1.2);
    [latitude,longitude]=target;
    index=destination;
    showReading(false);
    draw(performance.now());
    return;
  }
  if (motion.matches || !renderer || shells) {
    if (index !== destination) {
      index = destination;
      goal = altitudeOf(index);
      requestDetail();
      showReading(false);
    }
    [altitude, latitude, longitude] = [goal, goalLat, goalLon];
    refresh();
    return;
  }
  // On a direct street link there is no satellite underlay to crossfade.
  // Enter on the terrain itself, avoiding a magnified global texture.
  if (isLocal() && city && !overlays.some(Boolean) && altitude===1.2) altitude=.75;
  if (goal===altitude && latitude===goalLat && longitude===goalLon) { draw(performance.now()); return; }
  const nearGround=Math.min(goal,altitude)<.2;
  const duration = nearGround ? (Math.min(goal,altitude)<.01 ? 2650 : 1880) : destination === index ? 900 : 475;
  const fromTurn=Math.atan2(Math.sin(turn),Math.cos(turn)),fromPitch=pitch;
  const start = performance.now(), low = Math.log(altitude), high = Math.log(goal);
  const lat = latitude, lon = longitude, delta = ((goalLon - lon + 540) % 360) - 180;
  function tick(time) {
    const progress = Math.max(0, Math.min(1, (time - start) / (duration + Math.abs(low - high)*95)));
    const eased = progress*progress*(3-2*progress);
    turn=fromTurn*(1-eased);
    pitch=fromPitch*(1-eased);
    altitude = progress === 1 ? goal : Math.exp(low + (high-low)*eased);
    latitude = lat + (goalLat-lat)*eased;
    longitude = lon + delta*eased;
    draw(time);
    frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    if (!frame) {
      longitude = goalLon;
      if (destination !== index) advance();
    }
  }
  frame = requestAnimationFrame(tick);
}
// For long jumps, show each intermediate region as the field of view
// shrinks. A new selection can interrupt at any point.
let destination = index, wheelRun;
function advance() {
  index += Math.sign(destination - index);
  showReading(true);
  travel(altitudeOf(index));
}
function select(next, stamp = true, fromWheel = false) {
  if (!fromWheel) wheelRun = null;
  if (next < 0 || next >= flight.length || (next === index && destination === next && stamp)) return;
  surface.cancel();
  if(next<flight.length-2) surface.close();
  destination = next;
  if (stamp) history.replaceState(null, "", "#" + flight[next].id);
  if (motion.matches || !renderer || shells) index = next;
  advance();
}
function step(delta) { select(index + Math.sign(delta)); }
for (const id of ["ascend", "descend"]) bindTouchButton($(id));
$("ascend").onclick = () => step(-1);
$("descend").onclick = () => step(1);
$("shells").onclick = () => {
  wheelRun = null;
  shells = !shells;
  resetDirection();
  if (shells) {
    ++journey;
    cancelAnimationFrame(frame);
    frame = 0;
    index = destination;
    altitude = altitudeOf(index);
    [latitude, longitude] = target;
  }
  requestDetail();
  if (!motion.matches) canvas.animate([{opacity:.28},{opacity:1}],{duration:350,easing:"ease-out"});
  showReading(false);
  draw(performance.now());
};
$("ionosphere").onclick = () => {
  ions = !ions;
  showReading(false);
  draw(performance.now());
};
$("descent-retry").onclick = () => { renderer?.retry(); refresh(); };
// One intentional vertical gesture selects one layer. travel() already
// eases the camera, so fresh input can redirect it without queuing flights
// or waiting for a tile request. Ignore the same gesture's momentum tail.
canvas.addEventListener("wheel", (event) => {
  const delta = wheelPixels(event, canvas.clientHeight);
  if (!delta) return;
  const direction = Math.sign(delta), next = index + direction;
  if (next < 0 || next >= flight.length) return;
  event.preventDefault();
  const now = performance.now();
  if (!wheelRun || wheelRun.direction !== direction || now - wheelRun.time > 150)
    wheelRun = { direction, amount: 0, moved: false };
  wheelRun.time = now;
  if (wheelRun.moved) return;
  wheelRun.amount += Math.abs(delta);
  if (wheelRun.amount < 16) return;
  wheelRun.moved = true;
  select(next, true, true);
}, { passive: false });
let swipe, pinchDistance, pinchUsed = false;
const fingers = new Map();
onGestureInterruption(() => {
  fingers.clear();
  swipe = wheelRun = null;
  pinchUsed = false;
});
function separation() {
  const [p, q] = fingers.values();
  return Math.hypot(q.x-p.x, q.y-p.y);
}
canvas.onpointerdown = (event) => {
  if (event.button !== 0) return;
  wheelRun = null;
  if (event.pointerType === "touch") {
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if (fingers.size === 1) pinchUsed = false;
    if (fingers.size > 1) {
      swipe = null;
      if (fingers.size > 2) pinchUsed = true;
      pinchDistance = separation();
      return;
    }
  }
  if (!event.isPrimary) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit, turn, pitch };
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointercancel = (event) => {
  fingers.delete(event.pointerId);
  pinchUsed = true;
  swipe = null;
};
canvas.onpointermove = (event) => {
  if (fingers.has(event.pointerId)) {
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    if (fingers.size === 2) {
      const dist = separation();
      if (!pinchUsed && Math.abs(dist-pinchDistance) > 35) {
        pinchUsed = true;
        step(dist-pinchDistance);
      }
      return;
    }
  }
  if (swipe?.id !== event.pointerId) return;
  if (onStreet() && !frame) {
    turn=swipe.turn-(event.clientX-swipe.x)*.005;
    pitch=Math.max(-.63,Math.min(.92,swipe.pitch+(event.clientY-swipe.y)*.004));
    draw(performance.now());
    return;
  }
  if (!shells) return;
  const dx = event.clientX - swipe.x;
  if (Math.abs(dx) < Math.abs(event.clientY - swipe.y)) return;
  orbit = swipe.orbit - dx * .38;
  draw(performance.now());
};
canvas.onpointerup = (event) => {
  fingers.delete(event.pointerId);
  if (swipe?.id !== event.pointerId) return;
  const delta = swipe.y - event.clientY;
  const x = Math.abs(swipe.x - event.clientX);
  swipe = null;
  if (!onStreet() && Math.abs(delta) >= 34 && Math.abs(delta) > x) step(delta);
};
canvas.onkeydown = (event) => {
  if (onStreet() && !frame && ["ArrowLeft","ArrowRight"].includes(event.key)) {
    event.preventDefault();
    turn+=event.key==="ArrowLeft" ? -.18 : .18;
    draw(performance.now());
    return;
  }
  if (shells && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    orbit += event.key === "ArrowLeft" ? -12 : 12;
    draw(performance.now());
    return;
  }
  if (!["ArrowDown","ArrowUp","PageDown","PageUp"].includes(event.key)) return;
  event.preventDefault();
  if (!event.repeat || (!pending && !frame)) step(event.key.endsWith("Down") ? 1 : -1);
};

function aim(pair, label, sharePreset = false) {
  wheelRun = null;
  surface.close();
  clearSearch();
  $("scene-data").open=false;
  $("height-sources").checked=false;
  $("height-key").hidden=true;
  destination = index;
  // Share only named public presets. Custom and device coordinates stay in memory.
  const url=new URL(location.href);
  const model=sharePreset && presetAt(pair)?.model;
  if(model)url.searchParams.set("kolkata",model);
  else url.searchParams.delete("kolkata");
  url.hash=flight[index].id;
  history.replaceState(null,"",url);
  request?.abort();
  overlays = [null, null];
  city=null;
  resetDirection();
  if (altitude<1.2) altitude=1.2;
  mapKey = null;
  shells = false;
  ++geolocationToken;
  $("use-location").disabled = false;
  $("target-lat").value = pair[0];
  $("target-lon").value = pair[1];
  $("place-query").value = "";
  $("target-fix").textContent = label.length > 21 ? "Selected place" : label;
  $("target-name").textContent = label;
  $("target-status").textContent = "Target set. Descend through the layers or select Street level.";
  target = pair;
  showReading(false);
  draw(performance.now());
  document.querySelector(".descent-location").open = false;
  if (isLocal()) [latitude,longitude]=pair;
  travel(altitudeOf(index));
}
$("target-form").onsubmit = (event) => {
  event.preventDefault();
  const pair = coordinates($("target-lat").value, $("target-lon").value, 5);
  if (pair) aim(pair, "Custom");
  else $("target-status").textContent = "Enter latitude from −90 to 90 and longitude from −180 to 180.";
};
$("reset-location").onclick = () => aim(sample, "Kolkata");
$("use-location").onclick = () => {
  const token = ++geolocationToken;
  $("use-location").disabled = true;
  $("target-status").textContent = "Waiting for browser location permission…";
  requestLocation(navigator, (pair) => {
    if (token === geolocationToken) aim(pair, "Approximate location");
  }, fail);
  function fail(error) {
    if (token !== geolocationToken) return;
    $("target-status").textContent = (error?.code === 1 ? "Location permission is off." : error?.code === 3 ? "Location request timed out." : "Location is unavailable.") + " Enter coordinates or use Kolkata.";
    $("use-location").disabled = false;
  }
};
window.addEventListener("hashchange", () => select(layerAt(), false));
new ResizeObserver(() => { requestDetail(); refresh(); }).observe(scene);
$("target-fix").textContent = start?.name ?? "Kolkata · sample";
if (selectedPoint) {
  $("target-name").textContent = $("target-fix").textContent = "Globe selection";
  $("target-lat").value=target[0];
  $("target-lon").value=target[1];
}
if(start){
  $("target-name").textContent=start.name+" · Kolkata";
  $("target-lat").value=target[0];
  $("target-lon").value=target[1];
}
if (isLocal()) altitude=1.2;
showReading(false);
$("descent").removeAttribute("aria-busy");
refresh();
travel(altitudeOf(index));
