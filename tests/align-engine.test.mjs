import test from "node:test";
import assert from "node:assert/strict";
import {
  DAY, configurations, findEvents, localClosest, localSky, milestone,
  physical, planets, separation, stars, status, viewingWindows,
} from "../dist/align-engine.js";
import { cities } from "../dist/night-guide.js";
import { observe } from "../dist/observer.js";
import { AngleBetween, GeoVector, HelioVector } from "../dist/vendor/astronomy-2.1.19.js";

const [kolkata, , , , , sydney] = cities;
const minute = 60000;
const utc = Date.parse;
function near(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${actual} outside ${expected} ± ${tolerance}`);
}
function on(date, ...bodies) {
  const hits = findEvents(utc(date), utc(date) + DAY, bodies);
  assert.equal(hits.length, 1, date + " " + bodies.join(", "));
  return hits[0];
}
function checkPass(e) {
  assert.ok(e.start < e.peak && e.peak < e.end);
  near(separation(e, e.peak), e.gap, 1e-8);
  for (const sign of [-1, 1]) {
    const t = sign < 0 ? e.start : e.end;
    near(separation(e, t), e.limit, 0.0001);
    assert.ok(separation(e, t + sign * minute) > e.limit);
    assert.ok(separation(e, t - sign * minute) < e.limit);
    assert.ok(separation(e, e.peak + sign * minute) >= e.gap);
  }
}

// JPL Horizons airless directions and simultaneous vectors, with provenance,
// reference frames and tolerances discussed in research/aligns-references.md.
for (const [a, b, date, time, gap, localTime, localGap] of [
  ["Venus", "Jupiter", "2025-08-12", "06:39:11", 0.860463, "06:37:10", 0.860686],
  ["Moon", "Jupiter", "2027-01-23", "23:21:27", 1.355953, "23:52:45", 1.987918],
  // The Regulus direction is fixed to the Atlas catalog in both comparisons.
  ["Moon", "Regulus", "2027-01-24", "08:53:35", 1.348210, "08:39:52", 1.780584],
]) {
  test(`${a} and ${b} agree with Horizons at Earth's center and in Kolkata`, () => {
    const e = on(date, a, b);
    assert.equal(physical(e), false);
    checkPass(e);
    near(e.peak, utc(date + "T" + time + "Z"), 5 * minute);
    near(e.gap, gap, 0.01);
    const local = localClosest(e, kolkata);
    near(local.time, utc(date + "T" + localTime + "Z"), 5 * minute);
    near(local.gap, localGap, 0.01);
    near(localSky(e, local.time, kolkata).gap, local.gap, 1e-8);
  });
}

test("spatial alignment measures the three-dimensional angle at the Sun on either side", () => {
  const e = on("2027-02-19", "Mars", "Earth");
  assert.ok(physical(e) && !e.opposite);
  assert.deepEqual(e.targets, ["Mars"]);
  assert.equal(localClosest(e, kolkata), null);
  near(e.peak, utc("2027-02-19T16:05:21Z"), 5 * minute);
  near(e.gap, 1.815534, 0.01);
  checkPass(e);
  const other = on("2027-04-28", "Earth", "Mercury");
  assert.ok(other.opposite);
  const t = new Date(other.peak);
  near(other.gap, 180 - AngleBetween(HelioVector("Earth", t), HelioVector("Mercury", t)), 1e-8);
  assert.deepEqual(viewingWindows(other, kolkata), []);
});

test("USNO phase instants differ from closest geometry and new Moon offers no window", () => {
  // https://aa.usno.navy.mil/calculated/moon/phases?year=2026
  for (const [date, time, full] of [["2026-03-03", "11:38", true], ["2026-08-12", "17:37", false]]) {
    const e = on(date, "Earth", "Sun", "Moon");
    assert.ok(physical(e));
    assert.equal(e.opposite, full);
    checkPass(e);
    near(e.phaseTime, utc(date + "T" + time + ":00Z"), minute);
    assert.ok(e.phaseTime > e.start && e.phaseTime < e.end);
    assert.ok(Math.abs(e.peak - e.phaseTime) > minute);
    assert.deepEqual(e.targets, ["Moon"]);
    assert.equal(viewingWindows(e, kolkata).length > 0, full);
  }
});

test("a one-minute search within a year-long pass recovers its true edges and later minimum", () => {
  const t = utc("2025-05-01"), bodies = ["Neptune", "Saturn"];
  const [e] = findEvents(t, t + minute, bodies);
  assert.ok(e.start < t && e.peak > t + 200 * DAY && e.end - e.start > 365 * DAY);
  checkPass(e);
  assert.deepEqual(findEvents(e.end + minute, e.end + DAY, bodies), []);
  assert.deepEqual(findEvents(e.start - DAY, e.start - minute, bodies), []);
  const [late] = findEvents(e.end - 2 * minute, e.end - minute, bodies);
  for (const key of ["start", "peak", "end"]) near(late[key], e[key], 1000);
});

test("grazing Moon–Pollux pass falls entirely between adjacent three-hour samples", () => {
  const e = on("2027-06-07", "Moon", "Pollux");
  assert.ok(e.start > utc("2027-06-07T09:00Z") && e.end < utc("2027-06-07T12:00Z"));
  checkPass(e);
});

test("groups use the widest pair and support explicit larger selections", () => {
  const planets = ["Mercury", "Venus", "Mars", "Saturn"];
  const e = on("2026-03-08", ...planets);
  assert.equal(e.kind, "group");
  assert.deepEqual(e.targets, planets);
  checkPass(e);
  const v = planets.map(b => GeoVector(b, new Date(e.peak), true));
  const pairs = v.flatMap((a, i) => v.slice(i+1).map(b => AngleBetween(a, b)));
  near(e.gap, Math.max(...pairs), 1e-8);
  assert.equal(configurations([], "group").length, 10);
  assert.deepEqual(configurations(["Moon", "Mars", "Venus"]), []);
  assert.deepEqual(configurations(["Mars", "Mars", "Mars"]), configurations(["Mars"]));
  assert.deepEqual(configurations(["Regulus", "Venus"]), []);
  assert.deepEqual(configurations(["Jupiter", "Venus"]).map(c => c.kind), ["pair"]);
});

function checkWindows(e, place) {
  const windows = viewingWindows(e, place);
  for (const [i, {start, end}] of windows.entries()) {
    assert.ok(e.start <= start && start < end && end <= e.end);
    if (i) assert.ok(start > windows[i-1].end);
    const sky = localSky(e, (start + end) / 2, place);
    assert.ok(sky.solar <= -6 && sky.targets.every(p => p.altitude >= 10) && sky.margin >= 0);
    if (start > e.start) assert.ok(localSky(e, start - 1000, place).margin < 0);
    if (end < e.end) assert.ok(localSky(e, end + 1000, place).margin < 0);
  }
  return windows;
}

test("Kolkata has separate dawn windows even though the closest planet pair occurs by day", () => {
  const e = on("2025-08-12", "Venus", "Jupiter");
  assert.ok(localSky(e, e.peak, kolkata).solar > 0);
  const windows = checkWindows(e, kolkata);
  assert.equal(windows.length, 10);
  near(Math.min(...localSky(e, windows[0].start, kolkata).targets.map(p => p.altitude)), 10, 0.005);
  near(localSky(e, windows[0].end, kolkata).solar, -6, 0.005);
});

test("Moon–Jupiter directions match JPL with normal refraction and windows respect polar night", () => {
  const e = on("2027-01-23", "Moon", "Jupiter");
  const {targets: [moon, jupiter]} = localSky(e, utc("2027-01-23T23:53Z"), kolkata);
  near(moon.azimuth, 272.493, 0.01);
  near(moon.altitude, 28.781, 0.1);
  near(jupiter.azimuth, 273.894, 0.01);
  near(jupiter.altitude, 30.352, 0.1);
  assert.deepEqual(checkWindows(e, ["North", 90, 180]), [{start:e.start, end:e.end}]);
  assert.deepEqual(checkWindows(e, ["South", -90, -180]), []);
});

test("a potential lunar occultation splits a single dark Sydney sky into two windows", () => {
  const e = on("2025-03-20", "Moon", "Antares");
  const windows = checkWindows(e, sydney);
  assert.equal(windows.length, 2);
  const middle = localSky(e, (windows[0].end + windows[1].start) / 2, sydney);
  assert.ok(middle.targets.every(p => p.altitude > 10) && middle.solar < -6);
  assert.ok(middle.gap < 0.2 && middle.margin < 0);
});

test("every selectable sky target agrees with the Night Sky chart at the same instant", () => {
  const targets = ["Moon", ...planets, ...stars], seen = new Set();
  for (let i = 0; i < 8; ++i) {
    const t = utc("2027-01-23") + i * DAY/8;
    const chart = observe(new Date(t), kolkata[1], kolkata[2]);
    const sky = localSky({targets}, t, kolkata);
    near(sky.solar, chart.solarAltitude, 1e-7);
    for (const p of sky.targets) {
      const point = chart.targets.find(q => q.id === p.name.toLowerCase());
      assert.equal(!!point, p.altitude >= 0, p.name);
      if (!point) continue;
      near(p.altitude, point.altitude, 1e-7);
      near(p.azimuth, point.azimuth, 1e-7);
      seen.add(p.name);
    }
  }
  assert.equal(seen.size, targets.length);
});

test("timeline orders peaks and countdown advances exactly at each milestone", () => {
  const from = utc("2027-01-23");
  const events = findEvents(from, from + 2 * DAY, ["Moon"]);
  assert.ok(events.length >= 2);
  assert.ok(events.every((e, i) => !i || events[i-1].peak <= e.peak));
  const e = {start:10, peak:50, end:90, windows:[{start:20, end:40}, {start:60, end:90}]};
  assert.deepEqual([9, 10, 89, 90].map(t => status(e, t)), ["Upcoming", "Ongoing", "Ongoing", "Past"]);
  assert.deepEqual([9, 10, 20, 40, 50, 60, 90].map(t => milestone(e, t)), [
    [10,"Starts"], [20,"Window opens"], [40,"Window closes"], [50,"Closest"],
    [60,"Window opens"], [90,"Ends"], undefined,
  ]);
});
