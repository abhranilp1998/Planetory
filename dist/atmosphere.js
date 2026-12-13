import { flight, layerSources, coordinates } from "./atmosphere-data.js";
import { atmosphereRenderer } from "./atmosphere-render.js";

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
let locatorVersion;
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
function regionalMap(show) {
  const map = renderer?.surfaceMap;
  const locator = $("descent-locator");
  locator.hidden = !show || !map;
  if (locator.hidden) return;
  const [lat, lon] = target;
  const key = lat + "/" + lon;
  if (locatorVersion === key) return;
  locatorVersion = key;
  const poster = $("locator-map");
  const context = poster.getContext("2d");
  const { width, height } = poster;
  const { naturalWidth: mapW, naturalHeight: mapH } = map;
  const x = (0.5 + lon/360) * mapW;
  const y = (0.5 - lat/180) * mapH;
  const cropW = mapW * 12/360;
  const cropH = cropW * height/width;
  const sx = x - cropW/2, sy = y - cropH/2;
  context.fillStyle = "#101728";
  context.fillRect(0,0,width,height);
  const cx = width/cropW, cy = height/cropH;
  for (const wrap of [-1,0,1]) {
    context.drawImage(map, (wrap*mapW-sx)*cx, -sy*cy, mapW*cx, mapH*cy);
  }
  $("locator-caption").textContent = lat.toFixed(2) + "°, " + lon.toFixed(2) + "°";
}
function draw(time) {
  const camera = shells ? 18800 : altitude;
  $("descent-altitude").textContent = format(camera);
  const atTarget = !!renderer && !shells && index === flight.length - 1 && altitude <= 0.81;
  $("surface-marker").hidden = !atTarget;
  regionalMap(atTarget && Math.abs(latitude - target[0]) < .01 && Math.abs(((longitude-target[1]+540)%360)-180)<.01);
  renderer?.draw({ latitude, longitude, altitude: camera, index, shells, ions, orbit: shells ? orbit : 0, animate: !motion.matches, time });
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
  $("descent-mode-note").textContent = shells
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
function travel(goal, [goalLat, goalLon] = target) {
  cancelAnimationFrame(frame);
  frame = 0;
  if (motion.matches || !renderer) {
    [altitude, latitude, longitude] = [goal, goalLat, goalLon];
    refresh();
    return;
  }
  const start = performance.now(), low = Math.log(altitude), high = Math.log(goal);
  const lat = latitude, lon = longitude, delta = ((goalLon - lon + 540) % 360) - 180;
  function tick(time) {
    const progress = Math.min(1, (time - start) / 900);
    const eased = progress*progress*(3-2*progress);
    altitude = Math.exp(low + (high-low)*eased);
    latitude = lat + (goalLat-lat)*eased;
    longitude = lon + delta*eased;
    draw(time);
    frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    if (!frame) longitude = goalLon;
  }
  frame = requestAnimationFrame(tick);
}
function select(next, stamp = true) {
  if (next < 0 || next >= flight.length || (next === index && stamp)) return;
  index = next;
  if (stamp) history.replaceState(null, "", "#" + flight[index].id);
  showReading(true);
  travel(altitudeOf(index));
}
function step(delta) { select(index + Math.sign(delta)); }
$("ascend").onclick = () => step(-1);
$("descend").onclick = () => step(1);
$("shells").onclick = () => {
  shells = !shells;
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
  const waiting = performance.now() - wheelTime < 430;
  const atEnd = index + Math.sign(event.deltaY) < 0 || index + Math.sign(event.deltaY) >= flight.length;
  if (!waiting && atEnd) return;
  event.preventDefault();
  if (waiting) return;
  wheelTime = performance.now();
  step(event.deltaY);
}, { passive: false });
let swipe;
canvas.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit };
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointercancel = () => { swipe = null; };
canvas.onpointermove = (event) => {
  if (!shells || swipe?.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  if (Math.abs(dx) < Math.abs(event.clientY - swipe.y)) return;
  orbit = swipe.orbit - dx * .38;
  draw(performance.now());
};
canvas.onpointerup = (event) => {
  if (swipe?.id !== event.pointerId) return;
  const delta = swipe.y - event.clientY;
  const x = Math.abs(swipe.x - event.clientX);
  swipe = null;
  if (Math.abs(delta) >= 34 && Math.abs(delta) > x) step(delta);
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
  step(event.key.endsWith("Down") ? 1 : -1);
};

function aim(pair, label) {
  ++geolocationToken;
  $("use-location").disabled = false;
  $("target-lat").value = pair[0];
  $("target-lon").value = pair[1];
  $("target-name").textContent = label + " · " + pair.map((value) => value.toFixed(2) + "°").join(", ");
  $("target-status").textContent = "Target set. Descend through the layers or select Surface.";
  target = pair;
  travel(altitudeOf(index));
}
$("target-form").onsubmit = (event) => {
  event.preventDefault();
  const pair = coordinates($("target-lat").value, $("target-lon").value);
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
    const pair = coordinates(coords.latitude, coords.longitude);
    if (pair) aim(pair, "Device location");
    else fail();
  }, fail, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 });
  function fail() {
    if (token !== geolocationToken) return;
    $("target-status").textContent = "Location could not be read. Enter coordinates or use Kolkata.";
    $("use-location").disabled = false;
  }
};
window.addEventListener("hashchange", () => select(layerAt(), false));
new ResizeObserver(refresh).observe(scene);
showReading(false);
refresh();
