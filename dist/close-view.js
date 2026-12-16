import { figure, intersections } from "./orientation.js";
import { icon } from "./icons.js";

// Keep map-to-object thresholds and observation photos independent of the
// much closer views supported by the two surface renderers.
export function zoomLimit(n) {
  return n?.starType ? 16 : n?.body ? 12 : n?.remnant ? 8 : 6;
}

// Invert the same screen-space ray used by both globe renderers. Coordinates
// refer to the atlas map. No device location is read here.
export function earthPoint(view, point) {
  if (!view || !point || !(view.r > 0)) return null;
  const { lat, lon, roll } = view,
    x = (point.x - view.x) / view.r,
    y = (view.y - point.y) / view.r;
  const { surface: z } = intersections("earth", lat, roll, x, y);
  if (!Number.isFinite(z)) return null;
  const east = x * Math.cos(roll) + y * Math.sin(roll),
    north = y * Math.cos(roll) - x * Math.sin(roll);
  const up =
    (Math.cos(lat) * north + Math.sin(lat) * z) *
    Math.sqrt(1 + figure("earth").q);
  const along = Math.cos(lat) * z - Math.sin(lat) * north;
  const degrees = 180 / Math.PI;
  const longitude = (lon + Math.atan2(east, along)) * degrees;
  return [
    Math.asin(Math.min(1, Math.max(-1, up))) * degrees,
    ((((longitude + 180) % 360) + 360) % 360) - 180,
  ].map((v) => Math.round(v * 1e4) / 1e4);
}

function enterEarth(point) {
  // One-shot, tab-scoped handoff. Do not put coordinates in browser history.
  if (point) {
    try {
      sessionStorage.setItem("atlas-globe-point", JSON.stringify(point));
      location.assign("./atmosphere.html?from=globe#exosphere");
      return;
    } catch {
      /* The regular guide also works with storage disabled. */
    }
  }
  location.assign("./atmosphere.html");
}

export function closeView(stage, guide) {
  const photo = stage.querySelector("#inspect");
  let observation = false;
  const panel = document.createElement("div");
  panel.className = "zoom-choice";
  panel.hidden = true;
  const open = document.createElement("button"),
    dismiss = document.createElement("button");
  const label = document.createElement("b"),
    hint = document.createElement("span");
  open.type = dismiss.type = "button";
  open.innerHTML = icon("layers");
  open.append(label, hint);
  dismiss.innerHTML = icon("close");
  dismiss.setAttribute("aria-label", "Dismiss atmosphere suggestion");
  dismiss.title = "Keep exploring";
  panel.append(open, dismiss);
  const marker = document.createElement("div");
  marker.className = "zoom-site";
  marker.hidden = true;
  marker.setAttribute("aria-hidden", "true");
  const readout = document.createElement("span");
  readout.className = "lens-readout";
  readout.hidden = true;
  stage.append(panel, marker, readout);
  let dismissed = false,
    last = null,
    point = null;
  dismiss.onclick = () => {
    dismissed = true;
    panel.hidden = marker.hidden = true;
    stage.focus({ preventScroll: true });
  };
  open.onclick = () => {
    if (observation) photo.click();
    else if (last === "earth") enterEarth(point);
    else guide.click();
  };
  return function update(id, zoom, view, anchor, archive = false, digital = false) {
    observation = !!(photo && archive);
    const threshold = observation
      ? id === "sgr-a" || id === "m87-star"
        ? 2.75
        : 4.5
      : 6.2;
    if (id !== last || zoom < threshold - 0.7) dismissed = false;
    last = id;
    const hide =
      !id ||
      dismissed ||
      zoom < threshold ||
      (observation ? photo.hidden : guide.hidden);
    const scale = zoom.toFixed(1) + (digital ? "× digital" : "×");
    const display = stage.id === "sky-stage" && id && hide && digital;
    if (readout.hidden === !!display) readout.hidden = !display;
    if (display && readout.textContent !== scale) readout.textContent = scale;
    if (panel.hidden !== hide) panel.hidden = hide;
    if (hide) {
      if (!marker.hidden) marker.hidden = true;
      return;
    }
    point = id === "earth" ? earthPoint(view, anchor) : null;
    const text = observation
      ? id === "sgr-a" || id === "m87-star"
        ? "View EHT image"
        : "View reference image"
      : id === "sun"
        ? "Explore solar layers"
        : id === "earth"
          ? "Enter atmosphere"
          : id === "mercury"
            ? "Explore exosphere"
            : "Explore atmosphere";
    if (label.textContent !== text) {
      label.textContent = text;
      open.innerHTML = icon(observation ? "photo" : "layers");
      open.append(label, hint);
      dismiss.setAttribute(
        "aria-label",
        observation
          ? "Dismiss image suggestion"
          : "Dismiss atmosphere suggestion",
      );
      if (observation || id === "earth") open.removeAttribute("aria-haspopup");
      else open.setAttribute("aria-haspopup", "dialog");
    }
    const coord = (v, dir) =>
      Math.abs(v).toFixed(1) + "°" + (v < 0 ? dir[1] : dir[0]);
    const tip =
      scale +
      (observation
        ? " · From the archive"
        : point
          ? " · " + coord(point[0], "NS") + "  " + coord(point[1], "EW")
          : id === "sun"
            ? " · Photosphere to corona"
            : id === "earth"
              ? " · Choose flight target"
              : " · Field guide");
    if (hint.textContent !== tip) hint.textContent = tip;
    if (marker.hidden === !!point) marker.hidden = !point;
    if (point) {
      marker.style.left = anchor.x + "px";
      marker.style.top = anchor.y + "px";
    }
  };
}
