// All search times are UTC milliseconds. No observed or projected dates are
// stored in the catalog. This module also runs in a dedicated module worker.
import {
  AngleBetween, Equator, GeoVector, HelioVector, Horizon, HorizonFromVector,
  MakeTime, Observer, RotateVector, Rotation_EQJ_HOR, SearchMoonPhase,
  Spherical, VectorFromSphere,
} from "./vendor/astronomy-2.1.19.js";
import brightStars from "./bright-stars.js";

export const DAY = 86400000;
export const planets = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
export const stars = ["Aldebaran", "Elnath", "Pollux", "Regulus", "Spica", "Antares"];
const fixed = new Map(brightStars.filter(row => stars.includes(row[0])).map(row => [
  row[0], VectorFromSphere(new Spherical(row[8], row[7] * 15, 1), MakeTime(new Date(0))),
]));

export const categories = {
  pair: "Planet pairs", lunar: "Moon & planets", star: "Moon & stars",
  group: "Planet groups", phase: "Earth, Moon & Sun", axis: "Earth, Sun & planet",
};
const pair = (kind, ...bodies) => ({ kind, bodies, limit: 5 });
const group = bodies => ({ kind: "group", bodies, limit: 30 });
const catalog = [
  ...planets.map(p => pair("lunar", "Moon", p)),
  ...stars.map(s => pair("star", "Moon", s)),
  {kind: "phase", bodies: ["Earth", "Moon", "Sun"], limit: 6},
  ...planets.map(p => pair("axis", "Earth", "Sun", p)),
];
for (const [i, a] of planets.entries()) {
  for (const [j, b] of planets.entries()) {
    if (j <= i) continue;
    catalog.push(pair("pair", a, b));
    for (const c of planets.slice(j+1, 5)) catalog.push(group([a, b, c]));
  }
}
export function configurations(selected = [], kind = "") {
  selected = [...new Set(selected)];
  if (selected.length >= 3 && selected.every(b => planets.includes(b)))
    return !kind || kind === "group" ? [group(selected)] : [];
  return catalog.filter(c => (!kind || c.kind === kind) &&
    selected.every(b => c.bodies.includes(b)) &&
    !(selected.length === 2 && c.kind === "group"));
}

// Apparent, Earth-centred J2000 directions versus simultaneous geometric
// radii. A fresh cache per sample lets the catalog share ephemerides.
function frame(t) {
  const time = MakeTime(new Date(t)), geo = new Map(), helio = new Map();
  return {
    apparent(b) {
      if (fixed.has(b)) return fixed.get(b);
      if (!geo.has(b)) geo.set(b, GeoVector(b, time, true));
      return geo.get(b);
    },
    radius(b) {
      if (!helio.has(b)) helio.set(b, HelioVector(b, time));
      return helio.get(b);
    },
  };
}

export function diameter(vectors) {
  let width = 0;
  for (let i = 1; i < vectors.length; ++i)
    for (let j = 0; j < i; ++j)
      width = Math.max(width, AngleBetween(vectors[i], vectors[j]));
  return width;
}

export const physical = c => c.kind === "phase" || c.kind === "axis";
function angle(c, f) {
  if (c.kind === "phase")
    // GeoVector("Moon") returns GeoMoon directly, without light-time
    // or aberration. Earth→Sun is the negative of Sun→Earth.
    return 180 - AngleBetween(f.apparent("Moon"), f.radius("Earth"));
  if (c.kind === "axis") return AngleBetween(f.radius("Earth"), f.radius(c.bodies[2]));
  return diameter(c.bodies.map(f.apparent));
}
function measure(c, f) {
  const a = angle(c, f);
  return physical(c) ? Math.min(a, 180-a) : a;
}
export function separation(c, t) { return measure(c, frame(t)); }

// Golden section works on the non-smooth maximum of three or more angles too.
function minimum(fn, a, b) {
  const ratio = (Math.sqrt(5)-1)/2;
  let x = b-ratio*(b-a), y = a+ratio*(b-a), fx = fn(x), fy = fn(y);
  while (b-a > 300) {
    if (fx < fy) {
      b = y; y = x; fy = fx;
      x = b-ratio*(b-a); fx = fn(x);
    } else {
      a = x; x = y; fx = fy;
      y = a+ratio*(b-a); fy = fn(y);
    }
  }
  return Math.round((a+b)/2);
}
function crossing(fn, a, b) {
  const inside = fn(a) <= 0;
  while (b-a > 300) {
    const t = (a+b)/2;
    if ((fn(t) <= 0) === inside) a = t;
    else b = t;
  }
  return Math.round((a+b)/2);
}

// Refine extrema near the boundary even if both surrounding samples lie
// outside. This catches short grazing passes and split observing windows.
function intervals(samples, fn, margin, closest) {
  const points = [];
  for (let i=1; i<samples.length-1; i++) {
    const [a, x] = samples[i-1], [, y] = samples[i], [b, z] = samples[i+1];
    if (y <= x && y < z && y < margin && (closest || y >= 0)) {
      const t = minimum(fn, a, b);
      points.push([t, fn(t)]);
    }
    if (y >= x && y > z && y > -margin && y <= 0) {
      const t = minimum(t => -fn(t), a, b);
      points.push([t, fn(t)]);
    }
  }
  points.push(...samples);
  points.sort((a,b) => a[0]-b[0]);
  const spans = [];
  let start, peak, best = Infinity;
  for (let i=0; i<points.length; i++) {
    const [t,y] = points[i];
    if (y <= 0) {
      if (start == null) start = i ? crossing(fn, points[i-1][0], t) : t;
      if (y < best) { peak = t; best = y; }
    }
    if (start != null && (y > 0 || i === points.length-1)) {
      const end = y > 0 ? crossing(fn, points[i-1][0], t) : t;
      if (end > start) spans.push({start, peak, end});
      start = undefined;
      best = Infinity;
    }
  }
  return spans;
}

function event(c, span) {
  const {start, peak} = span, f = frame(peak);
  const e = {...c, ...span, gap: measure(c, f), targets: c.bodies};
  if (physical(c)) {
    e.opposite = angle(c, f) > 90;
    if (c.kind === "phase") {
      e.targets = ["Moon"];
      const phase = SearchMoonPhase(e.opposite ? 180 : 0, new Date(start), 2);
      if (phase && +phase.date <= e.end) e.phaseTime = +phase.date;
    } else e.targets = [c.bodies[2]];
  }
  return e;
}

export function findEvents(from, to, selected = [], kind = "") {
  const events = [], configs = configurations(selected, kind);
  for (const lunar of [true, false]) {
    const batch = configs.filter(c => c.bodies.includes("Moon") === lunar);
    if (!batch.length) continue;
    const step = lunar ? DAY/8 : DAY/2;
    const rows = batch.map(() => []);
    for (let t=Math.floor(from/step)*step-step*2; t<=to+step*2; t+=step) {
      const f = frame(t);
      batch.forEach((c,i) => rows[i].push([t, measure(c, f)-c.limit]));
    }
    batch.forEach((c,i) => {
      const samples = rows[i], fn = t => separation(c, t)-c.limit;
      // Search beyond the requested range to recover the real crossings of
      // a pass already in progress, including slow outer-planet encounters.
      for (const sign of [-1, 1]) {
        let edge = samples.at(sign < 0 ? 0 : -1);
        while (edge[1] <= 0) {
          const t = edge[0]+sign*step;
          edge = [t, fn(t)];
          if (sign < 0) samples.unshift(edge);
          else samples.push(edge);
        }
      }
      for (const span of intervals(samples, fn, 3, true))
        if (span.end > from && span.start < to) events.push(event(c, span));
    });
  }
  return events.sort((a,b) => a.peak-b.peak);
}

export function localSky(e, t, place) {
  const o = new Observer(place[1], place[2], 0), time = MakeTime(new Date(t));
  const sun = Equator("Sun", time, o, true, true);
  const solar = Horizon(time, o, sun.ra, sun.dec, null).altitude;
  const targets = e.targets.map(name => {
    if (fixed.has(name)) {
      const v = fixed.get(name);
      const h = HorizonFromVector(RotateVector(Rotation_EQJ_HOR(time, o), v), "normal");
      return {name, altitude: h.lat, azimuth: h.lon, v};
    }
    const eq = Equator(name, time, o, false, true);
    const h = HorizonFromVector(RotateVector(Rotation_EQJ_HOR(time, o), eq.vec), "normal");
    return {name, altitude: h.lat, azimuth: h.lon, v: eq.vec};
  });
  const gap = diameter(targets.map(p => p.v));
  let margin = Math.min(-6-solar, ...targets.map(p => p.altitude-10));
  // Do not suggest both objects are visible when the Moon could cover one.
  if (targets.length === 2 && targets[0].name === "Moon") {
    const radius = Math.asin(1737.4 / (targets[0].v.Length()*149597870.7))*180/Math.PI;
    margin = Math.min(margin, gap-radius-0.02);
  }
  return {solar, targets, gap, margin};
}

// The local minimum can differ from the catalogue peak by hours. Search
// all local minima in the event (including diurnal parallax), even in daylight.
export function localClosest(e, place) {
  if (physical(e)) return null;
  const fn = t => localSky(e, t, place).gap;
  const points = [];
  for (let t=e.start; t<e.end; t+=DAY/8) points.push([t, fn(t)]);
  points.push([e.end, fn(e.end)]);
  let [time, gap] = points[0];
  for (const [i, [t, y]] of points.entries()) {
    if (y > points[i-1]?.[1] || y > points[i+1]?.[1]) continue;
    const x = minimum(fn, points[i-1]?.[0] ?? t, points[i+1]?.[0] ?? t);
    const refined = fn(x);
    if (y < gap) { time = t; gap = y; }
    if (refined < gap) { time = x; gap = refined; }
  }
  return {time, gap};
}

export function viewingWindows(e, place) {
  if (e.kind === "phase" && !e.opposite) return [];
  const fn = t => -localSky(e, t, place).margin;
  const step = DAY/72, samples = [];
  // Pad the samples to capture extrema next to the event boundary.
  for (let t=e.start-step; t<=e.end+step*1.5; t+=step) samples.push([t,fn(t)]);
  return intervals(samples, fn, 8, false).map(span => ({
    start: Math.max(e.start, span.start), end: Math.min(e.end, span.end),
  })).filter(w => w.end > w.start);
}

export function status(e, now) {
  return now < e.start ? "Upcoming" : now < e.end ? "Ongoing" : "Past";
}
export function milestone(e, now) {
  const dates = [[e.start, "Starts"], [e.peak, "Closest"], [e.end, "Ends"]];
  for (const w of e.windows ?? []) dates.push([w.start, "Window opens"], [w.end, "Window closes"]);
  return dates.sort((a,b) => a[0]-b[0]).find(([t]) => t > now);
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = ({data: {from, to, selected, kind, place, next, observable}}) => {
    let events = [];
    if (next) {
      for (let t=from; t<to && !events.length; t+=180*DAY) {
        const end = Math.min(to, t+180*DAY);
        for (const e of findEvents(t, end, selected, kind)) {
          if (e.peak < t || e.peak >= end) continue;
          if (observable && !viewingWindows(e, place).some(w => w.end > from)) continue;
          events.push(e);
          break;
        }
      }
    } else events = findEvents(from, to, selected, kind);
    self.postMessage({events});
    // Prioritise the soonest active or future opportunities. Leave the UI
    // responsive while longer intervals finish, especially at high latitudes.
    const order = events.map((e,i) => i).sort((a,b) =>
      Math.abs(events[a].peak-Date.now()) - Math.abs(events[b].peak-Date.now()));
    for (const i of order) self.postMessage({i, windows: viewingWindows(events[i], place),
      local: localClosest(events[i], place)});
    self.postMessage({done:true});
  };
}
