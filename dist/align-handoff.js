// One same-tab transfer per explicit navigation. A reload starts fresh.
// Never add time, target or observer coordinates to a URL or history state.
import { cities } from "./night-guide.js";

const forSky = "atlas-aligns-to-night";
const forAligns = "atlas-night-to-aligns";

function observer(place) {
  if (!Array.isArray(place)) return null;
  const [name, lat, lon] = place;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return null;
  if (name === "Custom" || name === "My location") return [name, lat, lon];
  // Rehydrate the canonical preset including its time zone.
  return cities.find(city => city[0] === name && city[1] === lat && city[2] === lon);
}

function selection(place, time, target, participants) {
  const site = observer(place);
  if (!site || !Number.isFinite(time) || !Number.isFinite(+new Date(time))) return null;
  const id = value => typeof value === "string" && /^[a-z0-9-]+$/.test(value);
  return { place: site, time: Math.trunc(time),
    target: id(target) ? target : null,
    ...(Array.isArray(participants) && {participants: [...new Set(participants.filter(id))]}) };
}

function send(key, place, time, target, participants) {
  const data = selection(place, time instanceof Date ? +time : time, target, participants);
  if (!data) return false;
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...data, sent: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

function take(key) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    sessionStorage.removeItem(key);
    const { sent, place, time, target, participants } = JSON.parse(raw);
    // Ignore a transfer left over from an interrupted navigation.
    if (!Number.isFinite(sent) || Math.abs(Date.now() - sent) > 120000) return null;
    return selection(place, time, target, participants);
  } catch {
    return null;
  }
}

export function openNightSky(place, time, target, participants) {
  if (!send(forSky, place, time, target, participants)) return false;
  location.assign("./cosmos.html#night-sky");
  return true;
}

export function sendAlignment(place, time, target) {
  return send(forAligns, place, time, target);
}

export const takeNightSky = () => take(forSky);
export const takeAlignment = () => take(forAligns);
