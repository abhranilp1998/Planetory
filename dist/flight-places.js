import { coordinates } from "./atmosphere-data.js?v=39";

export function placeChoices(data) {
  const seen = new Set(),
    choices = [];
  if (!Array.isArray(data?.features)) return choices;
  for (const item of data.features) {
    if (
      item?.geometry?.type !== "Point" ||
      !Array.isArray(item.geometry.coordinates)
    )
      continue;
    const [lon, lat] = item.geometry.coordinates;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const point = coordinates(lat, lon, 5);
    const p = item.properties;
    if (!point || typeof p?.name !== "string" || !p.name.trim()) continue;
    const label = p.name.trim().slice(0, 100);
    const extra = [
      ...new Set(
        [p.city, p.state, p.country].filter(
          (s) => typeof s === "string" && s !== label,
        ),
      ),
    ]
      .join(", ")
      .slice(0, 140);
    const key = point.join("/");
    if (seen.has(key)) continue;
    seen.add(key);
    choices.push({ point, label, extra });
    if (choices.length === 5) break;
  }
  const repeated = choices.map(({ label, extra }) => label + " " + extra);
  for (const [i, c] of choices.entries()) {
    if (repeated.indexOf(repeated[i]) !== repeated.lastIndexOf(repeated[i]))
      c.extra = [c.extra, c.point.join(", ")].filter(Boolean).join(" · ");
  }
  return choices;
}

// Google receives the actual landing viewpoint only on explicit click.
// The tile grid uses spherical Mercator, with metres scaled at the target.
export function viewpoint(target, site) {
  const deg = 180 / Math.PI,
    lat = target[0] / deg,
    radius = 6371000 * Math.cos(lat);
  const phi =
    Math.atan(Math.sinh(Math.asinh(Math.tan(lat)) - site.z / radius)) * deg;
  const lon = ((target[1] + (site.x / radius) * deg + 540) % 360) - 180;
  return [phi, lon];
}

export function panorama(target, site, yaw, pitch) {
  const deg = 180 / Math.PI;
  const [phi, lon] = viewpoint(target, site);
  const url = new URL("https://www.google.com/maps/@");
  url.search = new URLSearchParams({
    api: "1",
    map_action: "pano",
    viewpoint: phi.toFixed(6) + "," + lon.toFixed(6),
    heading: ((Math.round(yaw * deg) % 360) + 360) % 360,
    pitch: Math.round(Math.max(-90, Math.min(90, pitch * deg))),
  });
  return url.href;
}

export function installSearch(aim) {
  const form = document.getElementById("place-form"),
    input = document.getElementById("place-query");
  const status = document.getElementById("place-status"),
    list = document.getElementById("place-results");
  let request;
  function clear() {
    request?.abort();
    request = null;
    list.replaceChildren();
    status.textContent = "";
    form.querySelector("button").disabled = false;
  }
  input.oninput = clear;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    clear();
    if (!query) return;
    const current = (request = new AbortController());
    const deadline = setTimeout(() => current.abort(), 8500);
    form.querySelector("button").disabled = true;
    status.textContent = "Searching the world map…";
    try {
      const url = new URL("https://photon.komoot.io/api/");
      url.search = new URLSearchParams({ q: query, limit: 5, lang: "en" });
      const response = await fetch(url, {
        signal: current.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
      if (!response.ok) throw Error("Search failed");
      const choices = placeChoices(await response.json());
      if (request !== current) return;
      status.textContent = choices.length
        ? "Choose a flight target."
        : "No match. Add a city or try coordinates.";
      for (const { point, label, extra } of choices) {
        const button = document.createElement("button"),
          detail = document.createElement("small");
        detail.textContent = extra || point.join(", ");
        button.type = "button";
        button.append(label, detail);
        button.onclick = () => aim(point, label);
        list.append(button);
      }
    } catch {
      if (request === current)
        status.textContent =
          "Place search is unavailable. Try again or use coordinates below.";
    } finally {
      clearTimeout(deadline);
      if (request === current) form.querySelector("button").disabled = false;
    }
  };
  return clear;
}
