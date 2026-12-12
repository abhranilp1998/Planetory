import test from "node:test";
import assert from "node:assert/strict";
import {
  belt,
  beltPosition,
  beltRanks,
  nearbyBelt,
  createEncounters,
} from "../dist/small-encounters.js";
import { PLANETS } from "../dist/astronomy.js";
import { systemCamera, systemPose } from "../dist/orbit-camera.js";
import { asteroids } from "../dist/small-bodies.js";

const day = 86400000;
const epoch = Date.UTC(2026, 5, 9);

test("Main belt sample is numbered, unique and includes all applicable image targets", () => {
  const index = new Map(belt.map((b) => [b.number, b]));
  assert.equal(belt.length, 480);
  assert.equal(index.size, belt.length);
  assert.equal(index.get(1).name, "Ceres");
  for (const object of asteroids) {
    const inBelt = object.kind === "Main-belt asteroid";
    assert.equal(index.has(object.number), inBelt);
    if (inBelt) assert.equal(index.get(object.number).name, object.name);
  }
  for (const b of belt) {
    assert.ok(Number.isInteger(b.number) && b.number > 0 && b.name);
    assert.ok(b.a > 2 && b.a < 3.2 && b.a * (1 - b.e) > 1.666, b.name);
    assert.ok(
      b.diameter > 0 && b.rotation > 0 && b.n > 0 && b.albedo > 0,
      b.name,
    );
    assert.ok(Math.abs(b.period / 365.256 - b.a ** 1.5) < 0.001, b.name);
  }
});

test("Ceres follows JPL Horizons at epoch and within 0.0002 AU after six months", () => {
  // JPL#48 and DE441, heliocentric geometric J2000 ecliptic, AU, TDB.
  // https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%271%3B%27&CENTER=%27500%4010%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&REF_PLANE=ECLIPTIC&OUT_UNITS=AU-D&VEC_TABLE=1&TLIST=%272461200.5%27%20%272461387.5%27
  for (const [time, expected, tolerance] of [
    [epoch, [1.414905393343522, 2.369595284642237, -0.1856420349175861], 2e-8],
    [
      Date.UTC(2026, 11, 13),
      [-0.4869833936294348, 2.56947877468318, 0.1710472472466876],
      0.0002,
    ],
  ]) {
    const { x, y, z } = beltPosition(belt[0], time);
    const error = Math.hypot(x - expected[0], y - expected[1], z - expected[2]);
    assert.ok(error < tolerance, String(error));
  }
});

test("Each orbital preview returns to its start and remains between perihelion and aphelion", () => {
  for (const b of belt) {
    const base = beltPosition(b, epoch);
    for (let step = 1; step <= 16; step++) {
      const { x, y, z } = beltPosition(b, epoch + (b.period * day * step) / 16);
      const r = Math.hypot(x, y, z);
      assert.ok(
        r >= b.a * (1 - b.e) - 1e-10 && r <= b.a * (1 + b.e) + 1e-10,
        b.name,
      );
      if (step === 16)
        assert.ok(
          Math.hypot(x - base.x, y - base.y, z - base.z) < 1e-9,
          b.name,
        );
    }
  }
});

test("Coincident belt targets all remain accessible, sorted by distance then depth", () => {
  const p = [
    { x: 1, y: 1, depth: 2 },
    { x: 8, y: 6, depth: 5 },
    { x: 1, y: 1, depth: 3 },
    { x: 5, y: 4, depth: 4 },
  ];
  assert.deepEqual(nearbyBelt(p, 1, 1, 5), [p[2], p[0], p[3]]);
  assert.deepEqual(nearbyBelt(p, 1, 1, 0), []);
});

test("Belt rendering and selection follow solar camera tilt and magnification independently of time", () => {
  const sol = { id: "sol", planets: PLANETS };
  const scene = createEncounters(),
    pose = systemPose(sol);
  const noop = () => {};
  let dots = [],
    tooltip;
  const ctx = {
    globalAlpha: 1,
    save: noop,
    lineTo: noop,
    roundRect: noop,
    fillText(text) {
      tooltip = text;
    },
    getTransform() {
      return { a: 1, b: 0, c: 0, d: 1 };
    },
    canvas: { width: 360, height: 440 },
    measureText() {
      return { width: 86 };
    },
    restore: noop,
    beginPath: noop,
    stroke: noop,
    fill: noop,
    moveTo: noop,
    arc: (x, y, r) => {
      if (r < 3) dots.push([x, y, r]);
    },
  };
  let original, baseRadius;
  for (const camera of [
    systemCamera(sol, pose, { x: 180, y: 220, r: 150 }),
    systemCamera(
      sol,
      { ...pose, lat: -0.2, roll: 0.8 },
      { x: 180, y: 220, r: 260 },
    ),
  ]) {
    dots = [];
    const zoom = original ? 1.6 : 1;
    scene.draw(ctx, epoch, camera, 1, zoom);
    if (original) assert.ok(dots[0][2] > baseRadius);
    baseRadius = dots[0][2];
    const ceres = camera(beltPosition(belt[0], epoch), belt[0].a);
    if (original) assert.ok(!scene.hover(original.x, original.y, 1e-5));
    original = ceres;
    assert.equal(dots.length, belt.length);
    for (const [x, y] of dots) assert.ok(scene.hover(x, y, 1e-5));
    assert.ok(scene.hover(ceres.x, ceres.y, 1e-5));
    tooltip = undefined;
    scene.draw(ctx, epoch, camera, 1, zoom);
    assert.match(tooltip, /1 Ceres.*939.4 km/);
    assert.equal(scene.hover(-999, -999, 0), false);
  }
  scene.draw(ctx, epoch, null, 0);
  assert.equal(scene.hover(original.x, original.y, 5), false);
  assert.equal(scene.pick(original.x, original.y, 10), false);
});

test("Comparison names the strongest observed differences within the sample and preserves ties", () => {
  const pallas = beltRanks(belt[1]).find((r) => r.key === "i");
  assert.equal(pallas.rank, 1);
  assert.equal(pallas.order, "Highest first");
  const ceres = beltRanks(belt[0]).find((r) => r.key === "diameter");
  assert.equal(ceres.rank, 1);
  assert.equal(ceres.order, "Largest first");
  const shared = belt.find(
    (b) => belt.filter((t) => t.albedo === b.albedo).length > 1,
  );
  const same = belt
    .filter((b) => b.albedo === shared.albedo)
    .map((b) => beltRanks(b).find((r) => r.key === "albedo"));
  assert.ok(same.every((r) => r.tied && r.rank === same[0].rank));
});

test("All 480 catalogued belt objects can be found by number, name and designation", async () => {
  const { beltSearch } = await import("../dist/small-encounters.js");
  assert.equal(beltSearch("").length, 480);
  for (const body of belt) {
    for (const search of [
      body.name,
      String(body.number),
      "(" + body.number + ") " + body.name,
    ]) {
      assert.ok(
        beltSearch(search).some((m) => m.body === body && m.rank === 0),
        search,
      );
    }
  }
  assert.equal(beltSearch("unknown target").length, 0);
});
