import test from "node:test";
import assert from "node:assert/strict";
import { observe, skyLight, nightEvents } from "../dist/observer.js";
import { horizonDisk, horizonMap, direction } from "../dist/horizon.js";
import { validCoordinates } from "../dist/night-controls.js";
import { objects } from "../dist/cosmic-objects.js";

test("Fort Worth maximum eclipse agrees with USNO's tabulated directions", () => {
  // https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=12024&height=100&label=Fort+Worth%2C+TX&lat=32.725&lon=-97.321&submit=Get+Data
  const sky = observe(new Date("2024-04-08T18:41:36.700Z"), 32.725, -97.321);
  const [sun, moon] = sky.targets;
  assert.equal(sun.id, "sun");
  assert.equal(moon.id, "moon");
  assert.ok(
    Math.abs(sun.azimuth - 186.2) < 0.1 && Math.abs(sun.altitude - 64.7) < 0.1,
  );
  assert.ok(
    Math.hypot(sun.azimuth - moon.azimuth, sun.altitude - moon.altitude) < 0.04,
  );
  const pole = sky.targets.find((p) => p.id === "polaris");
  assert.ok(Math.abs(pole.altitude - 32.725) < 1);
});
test("the observer has a horizon and daylight determined by location and time", () => {
  const instant = new Date("2026-12-12T16:00:00Z");
  const india = observe(instant, 22.57, 88.36);
  const nyc = observe(instant, 40.71, -74.01);
  const australia = observe(instant, -33.87, 151.21);
  assert.equal(india.light, "Night");
  assert.equal(nyc.light, "Daylight");
  assert.ok(!australia.targets.some((p) => p.id === "polaris"));
  assert.ok(nyc.targets.some((p) => p.id === "sun"));
  assert.ok(!india.targets.some((p) => p.id === "sun"));
  const ids = objects.get("night-sky").children;
  assert.equal(new Set(ids).size, 114);
  for (const sky of [
    india,
    nyc,
    australia,
    observe(instant, 90, 180),
    observe(instant, -90, -180),
  ]) {
    assert.ok(sky.targets.length > 20 && sky.targets.length < 90);
    for (const p of sky.targets) {
      assert.ok(ids.includes(p.id) && p.altitude >= 0 && p.altitude <= 90);
      assert.ok(p.azimuth >= 0 && p.azimuth <= 360);
    }
  }
  assert.deepEqual([5, -4, -9, -13, -20].map(skyLight), [
    "Daylight",
    "Civil twilight",
    "Nautical twilight",
    "Astronomical twilight",
    "Night",
  ]);
});
test("looking up puts east on the left, north at the top and zenith at center", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [844, 390],
    [1366, 768],
  ]) {
    const disk = horizonDisk(w, h);
    const [north, east, up] = horizonMap(
      [
        { altitude: 0, azimuth: 0 },
        { altitude: 0, azimuth: 90 },
        { altitude: 90, azimuth: 200 },
      ],
      w,
      h,
    );
    assert.equal(north.y, disk.cy - disk.radius);
    assert.equal(east.x, disk.cx - disk.radius);
    assert.equal(up.x, disk.cx);
    assert.equal(up.y, disk.cy);
    assert.ok(
      disk.radius > 80 &&
        north.y > 60 &&
        east.x > 12 &&
        disk.cy + disk.radius < h - 70,
    );
    assert.equal(direction(east), "0° up · 90° E");
  }
});
test("manual coordinates require signed decimal degrees in range", () => {
  for (const pair of [
    ["", ""],
    [0, "  "],
    [1, 181],
    [-91, 0],
    ["NaN", 0],
    ["0xff", 32],
  ])
    assert.equal(validCoordinates(...pair), false);
  for (const pair of [
    [0, 0],
    [-90, -180],
    [90, 180],
    ["-33.86", "151.21"],
  ])
    assert.equal(validCoordinates(...pair), true);
});

import { requestLocation } from "../dist/night-controls.js";
test("device opt-in only supplies a rounded position, and denial leaves manual entry available", () => {
  const accepted = [],
    failed = [];
  const run = (device) =>
    requestLocation(
      device,
      (p) => accepted.push(p),
      () => failed.push(true),
    );
  run({});
  run({
    get geolocation() {
      throw Error("blocked");
    },
  });
  run({
    geolocation: {
      getCurrentPosition(_yes, no) {
        no();
      },
    },
  });
  run({
    geolocation: {
      getCurrentPosition(yes, _no, opts) {
        assert.equal(opts.enableHighAccuracy, false);
        assert.equal(opts.timeout, 10000);
        yes({
          coords: { latitude: 22.571234, longitude: 88.3599, altitude: 7 },
        });
      },
    },
  });
  assert.deepEqual(accepted, [[22.57, 88.36]]);
  assert.equal(failed.length, 3);
});

test("local events use the selected day, skip polar non-crossings and preserve UTC order",()=>{
  const start = new Date("2027-06-21T00:00Z");
  const rows = nightEvents(start,22.57,88.36);
  assert.ok(rows.every(({date},i)=>date>=start && date-start<86400000 && (!i || date>=rows[i-1].date)));
  const sun = rows.filter(row=>row.name==="Sun");
  assert.deepEqual(sun.map(row=>row.rising),[false,true]);
  assert.ok(sun[0].date.getUTCHours()===12 && sun[1].date.getUTCHours()===23);
  assert.ok(!nightEvents(start,81,0).some(row=>row.name==="Sun"));
  assert.ok(!nightEvents(new Date("2027-12-21T00:00Z"),81,0).some(row=>row.name==="Sun"));
});
