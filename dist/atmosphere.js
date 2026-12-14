import { flight, layerSources, coordinates } from "./atmosphere-data.js?v=38";
import { atmosphereRenderer } from "./atmosphere-render.js?v=38";
import { tilePlan, mosaic } from "./flight-map.js?v=38";

const $ = (id) => document.getElementById(id);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = $("descent-canvas");
const scene = canvas.parentElement;
const article = $("descent-facts");
const sample = [22.57, 88.36];
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const format = (value) => number.format(value) + " km";
const altitudeOf = (index) => flight[index].altitude;
const layerAt = () => Math.max(0, flight.findIndex(({ id }) => "#" + id === location.hash));
let index = layerAt();
let shells = false, ions = false;
let [latitude, longitude] = sample;
let target = sample;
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
function mapNotice(message, failed = false) {
  $("map-notice").hidden = !message;
  $("map-state").textContent = message;
  $("map-retry").hidden = !failed;
}
function requestDetail(force = false) {
  if (!renderer || !scene.clientWidth) return;
  const plan = shells ? null : tilePlan(target, altitudeOf(index), scene.clientWidth / (scene.clientHeight || 1), scene.clientWidth);
  const key = plan?.key ?? "none";
  if (!force && mapKey === key) return pending;
  pending = null;
  mapKey = key;
  request?.abort();
  request = null;
  if (!plan) {
    mapNotice(!shells && index > 0 ? "Outside map coverage · world texture only" : "");
    return;
  }
  const existing = overlays.find((map) => map?.key === key);
  if (existing && !force) {
    overlays = [overlays[1] === existing ? overlays[0] : overlays[1],existing];
    fadeStart = -Infinity;
    mapNotice("");
    return;
  }
  const controller = request = new AbortController();
  mapNotice(plan.streets ? "Loading street map…" : "Loading satellite imagery…");
  pending = mosaic(plan, controller).then((map) => {
    if (!map || controller !== request) return;
    // Keep the satellite backdrop when resizing a street view.
    const before = map.streets && overlays[1]?.streets ? overlays[0] : overlays[1];
    overlays = [before, map];
    mapNotice("");
    fadeStart = motion.matches || (map.streets && altitude === map.altitude) ? -Infinity : performance.now();
    cancelAnimationFrame(fadeFrame);
    function fade(time) {
      if (!frame) draw(time);
      if (time < fadeStart + 420) fadeFrame = requestAnimationFrame(fade);
    }
    fadeFrame = requestAnimationFrame(fade);
  }).catch(() => {
    if (controller === request && key === mapKey) mapNotice("Local detail unavailable · showing lower resolution", true);
  }).finally(() => { if (controller === request) pending = null; });
  return pending;
}
$("map-retry").onclick = () => requestDetail(true);
function draw(time) {
  const camera = shells ? 18800 : altitude;
  $("descent-altitude").textContent = format(camera);
  const atTarget = !!renderer && !shells && altitude < 701 &&
    Math.abs(latitude - target[0]) < .000001 && Math.abs(((longitude-target[1]+540)%360)-180)<.000001;
  $("surface-marker").hidden = !atTarget;
  $("target-fix").hidden = !atTarget || altitude > 1;
  const fade = Math.min(1, Math.max(0, (time-fadeStart)/420));
  // Blend from coarse to fine at the same geographic point in both
  // directions. Street labels are only visible once the camera is level.
  const maps = overlays.filter(Boolean).sort((a,b) => b.altitude-a.altitude);
  const blend = [0,0];
  if (atTarget) maps.forEach((map,i) => {
    const ratio = altitude / map.altitude;
    const amount = map.streets ? (1.10-ratio)/.10 : (1.33-ratio)/.33;
    const weight = map === overlays[1] ? fade : 1;
    blend[i] = Math.max(0,Math.min(1,amount))*weight;
  });
  if (blend[1] >= .99999) blend[0] = 0;
  for (const [id,street] of [["sat-credit",false],["osm-credit",true]]) {
    $(id).hidden = !maps.some((map,i) => map?.streets === street && blend[i] > 0);
  }
  renderer?.draw({ latitude, longitude, altitude: camera, index, shells, ions, orbit: shells ? orbit : 0,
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
  $("ascend").disabled = index === 0;
  $("descend").disabled = index === flight.length - 1;
  $("shells").setAttribute("aria-pressed", String(shells));
  $("ionosphere").setAttribute("aria-pressed", String(ions));
  $("ionosphere-note").hidden = !ions;
  $("descent-mode-note").textContent = destination !== index ? "Flying to " + flight[destination].name + " · Select a layer to stop there."
    : shells
    ? "Layer spacing exaggerated. Drag sideways to rotate, or scroll to highlight a layer."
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
  await requestDetail();
  if (token !== journey) return;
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
  const duration = destination === index ? 900 : 475;
  const start = performance.now(), low = Math.log(altitude), high = Math.log(goal);
  const lat = latitude, lon = longitude, delta = ((goalLon - lon + 540) % 360) - 180;
  function tick(time) {
    const progress = Math.max(0, Math.min(1, (time - start) / (duration + Math.abs(low - high)*95)));
    const eased = progress*progress*(3-2*progress);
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
let destination = index;
function advance() {
  index += Math.sign(destination - index);
  showReading(true);
  travel(altitudeOf(index));
}
function select(next, stamp = true) {
  if (next < 0 || next >= flight.length || (next === index && destination === next && stamp)) return;
  destination = next;
  if (stamp) history.replaceState(null, "", "#" + flight[next].id);
  if (motion.matches || !renderer || shells) index = next;
  advance();
}
function step(delta) { select(index + Math.sign(delta)); }
$("ascend").onclick = () => step(-1);
$("descend").onclick = () => step(1);
$("shells").onclick = () => {
  shells = !shells;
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
let wheelTime = -Infinity;
canvas.addEventListener("wheel", (event) => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.ctrlKey) return;
  const now = performance.now();
  const waiting = pending || frame || now - wheelTime < 180;
  wheelTime = now;
  const atEnd = index + Math.sign(event.deltaY) < 0 || index + Math.sign(event.deltaY) >= flight.length;
  if (!waiting && atEnd) return;
  event.preventDefault();
  if (waiting) return;
  step(event.deltaY);
}, { passive: false });
let swipe, pinchDistance;
const fingers = new Map();
function separation() {
  const [p, q] = fingers.values();
  return Math.hypot(q.x-p.x, q.y-p.y);
}
canvas.onpointerdown = (event) => {
  if (event.button !== 0) return;
  if (event.pointerType === "touch") {
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if (fingers.size > 1) {
      swipe = null;
      pinchDistance = separation();
      return;
    }
  }
  if (!event.isPrimary) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit };
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointercancel = (event) => { fingers.delete(event.pointerId); swipe = null; };
canvas.onpointermove = (event) => {
  if (fingers.has(event.pointerId)) {
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    if (fingers.size === 2) {
      const dist = separation();
      if (!pending && !frame && Math.abs(dist-pinchDistance) > 35) {
        step(dist-pinchDistance);
        pinchDistance = dist;
      }
      return;
    }
  }
  if (!shells || swipe?.id !== event.pointerId) return;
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
  if (!pending && !frame && Math.abs(delta) >= 34 && Math.abs(delta) > x) step(delta);
};
canvas.onkeydown = (event) => {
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

function aim(pair, label, accuracy) {
  destination = index;
  history.replaceState(null, "", "#" + flight[index].id);
  request?.abort();
  overlays = [null, null];
  mapKey = null;
  shells = false;
  showReading(false);
  ++geolocationToken;
  $("use-location").disabled = false;
  $("target-lat").value = pair[0];
  $("target-lon").value = pair[1];
  const position = pair.map((value) => value.toFixed(4) + "°").join(", ");
  $("target-fix").textContent = position;
  $("target-name").textContent = label + " · " + (accuracy ? "±" + Math.ceil(accuracy) + " m" : position);
  $("target-status").textContent = "Target set. Descend through the layers or select Surface.";
  target = pair;
  draw(performance.now());
  document.querySelector(".descent-location").open = false;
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
  if (!navigator.geolocation) {
    $("target-status").textContent = "Location is unavailable here. Enter coordinates or use Kolkata.";
    return;
  }
  const token = ++geolocationToken;
  $("use-location").disabled = true;
  $("target-status").textContent = "Waiting for browser location permission…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (token !== geolocationToken) return;
    const pair = coordinates(coords.latitude, coords.longitude, 5);
    if (pair) aim(pair, "Your location", coords.accuracy);
    else fail();
  }, fail, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  function fail(error) {
    if (token !== geolocationToken) return;
    $("target-status").textContent = (error?.code === 1 ? "Location permission is off." : error?.code === 3 ? "Location request timed out." : "Location is unavailable.") + " Enter coordinates or use Kolkata.";
    $("use-location").disabled = false;
  }
};
window.addEventListener("hashchange", () => select(layerAt(), false));
new ResizeObserver(() => { requestDetail(); refresh(); }).observe(scene);
$("target-fix").textContent = "Kolkata · sample";
requestDetail();
showReading(false);
refresh();
