import test from "node:test";
import assert from "node:assert/strict";
import { Scene, localSystem } from "../dist/scene.js";
import { homePose, turn } from "../dist/orientation.js";
import {
  viewVector,
  satelliteTracks,
  planetPose,
  reorient,
  systemPose,
} from "../dist/orbit-camera.js";
import { satellites } from "../dist/small-bodies.js";
import { trailAt } from "../dist/explorer-sky.js";
import { EXOPLANET_SYSTEMS } from "../dist/astronomy.js";

const epoch = Date.UTC(2026, 11, 12),
  day = 86400000;
const origin = { x: 0, y: 0, r: 100 };
const dx = -0.73,
  dy = 0.49;
function drag({ x, y, depth }) {
  const z = Math.cos(dy) * depth - Math.sin(dy) * y;
  return {
    x: Math.cos(dx) * x + Math.sin(dx) * z,
    y: Math.cos(dy) * y + Math.sin(dy) * depth,
    depth: Math.cos(dx) * z - Math.sin(dx) * x,
  };
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.depth - b.depth);
const same = (a, b) =>
  assert.ok(distance(a, b) < 1e-6, `camera mismatch ${JSON.stringify([a, b])}`);
test("A camera drag moves the pole, globe and every satellite path and marker by the same rotation", () => {
  const ids = new Set();
  for (const { id } of localSystem.planets) {
    const initial = homePose(id),
      moved = turn(initial, dx, dy);
    for (const v of [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
    ])
      same(viewVector(moved, v), drag(viewVector(initial, v)));
    const all = satelliteTracks(id, initial, origin, epoch);
    const after = satelliteTracks(id, moved, origin, epoch);
    all.forEach((moon, index) => {
      ids.add(moon.id);
      const next = after[index];
      same(next, drag(moon));
      moon.path.forEach((p, j) => same(next.path[j], drag(p)));
      same(moon.path[0], moon.path.at(-1));
      assert.ok(
        Math.min(...moon.path.map((p) => distance(p, moon))) <
          0.035 *
            Math.max(
              ...moon.path.map((p) => distance(p, { x: 0, y: 0, depth: 0 })),
            ),
      );
    });
  }
  assert.deepEqual(ids, new Set(["moon", ...satellites.map((s) => s.id)]));
});
test("All 15 moons move and return after their own orbital period", () => {
  for (const { id, parent, period } of [
    ...satellites,
    { id: "moon", parent: "earth", period: 27.32166 },
  ]) {
    const at = (t) =>
      satelliteTracks(parent, homePose(parent), origin, epoch + t * day).find(
        (m) => m.id === id,
      );
    assert.ok(distance(at(0), at(period / 2)) > 200, id);
    same(at(0), at(period));
  }
});
test("Planet to system and back preserves the viewing angle for all 82 worlds", () => {
  let worlds = 0;
  for (const system of [localSystem, ...EXOPLANET_SYSTEMS]) {
    const initial = systemPose(system);
    for (const { id } of system.planets) {
      worlds++;
      const moved = turn(homePose(id), dx, dy);
      const map = reorient(initial, moved, homePose(id));
      const back = planetPose(id, map, initial);
      for (const v of [
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
      ]) {
        same(viewVector(map, v), drag(viewVector(initial, v)));
        same(viewVector(moved, v), viewVector(back, v));
      }
    }
  }
  assert.equal(worlds, 82);
});
function scene() {
  const s = Object.create(Scene.prototype);
  Object.assign(
    s,
    {
      w: 1280,
      h: 800,
      system: localSystem,
      body: localSystem.planets[2],
      target: 0,
    },
    homePose("earth"),
  );
  s.centerLens();
  return s;
}
test("A short phone fits the local disk above a wrapped caption without changing gesture scale", () => {
  const s=scene();
  s.w=320;
  s.h=421;
  s.toolBounds={y:0,w:144,h:56};
  for(const top of [104,148,184]) {
    s.captionTop=top;
    s.close=1;
    s.shift={x:0,y:0};
    const home=s.localGeometry();
    assert.ok(home.r>=22);
    assert.ok(home.y+home.r<=top-5);
    s.close=2;
    s.shift={x:8,y:-17};
    const zoom=s.localGeometry();
    assert.deepEqual(zoom,{x:home.x+8,y:home.y-17,r:home.r*2});
  }
});
test("Zoom keeps the point under the cursor and reverses the offset on both maps", () => {
  for (const target of [0, 1]) {
    const s = scene();
    s.target = target;
    const geo = () => (target ? s.mapGeometry() : s.localGeometry());
    const g = geo(),
      anchor = { x: g.x + 38, y: g.y - 26 };
    s.zoom(-0.45, anchor);
    s.close = s.targetClose;
    s.shift = { ...s.pan };
    const q = geo();
    assert.ok(Math.abs(q.x + 38 * s.close - anchor.x) < 1e-6);
    assert.ok(Math.abs(q.y - 26 * s.close - anchor.y) < 1e-6);
    s.zoom(0.45, anchor);
    assert.ok(Math.hypot(s.pan.x, s.pan.y) < 1e-6);
  }
});
test("Outward flight stops at system scale until another deliberate gesture", () => {
  const s = scene(),
    changes = [];
  s.onZoom = (level) => changes.push(level);
  s.rotate(dx, dy);
  const anchor = { x: 500, y: 400 };
  s.zoom(0.25, anchor);
  s.zoom(0.32, anchor);
  assert.deepEqual(changes, [1]);
  s.zoom(0.34);
  assert.deepEqual(changes, [1, 2]);
});
test("Meteor picking follows the full trail, resolves the closest streak and excludes the extended line", () => {
  const traces = [
    { x: 100, y: 100, tailX: 0, tailY: 0, event: "A" },
    { x: 100, y: 106, tailX: 0, tailY: 6, event: "B" },
  ];
  for (const p of [0, 25, 50, 99, 101])
    assert.equal(trailAt(traces, { x: p, y: p }, 6), "A");
  assert.equal(trailAt(traces, { x: 22, y: 27 }, 9), "B");
  assert.equal(trailAt(traces, { x: 121, y: 121 }, 10), undefined);
});

test("A direct shower visit and a switch from a moon system both clear tracks before Earth label placement", () => {
  const s = scene();
  s.shower = { id: "GEM" };
  for (const tracks of [undefined, [{ id: "moon" }]]) {
    s.tracks = tracks;
    s.drawLocal(origin, 0, epoch, false);
    assert.deepEqual(s.tracks, []);
    assert.equal(
      s.tracks.some((m) => m.id === "moon"),
      false,
    );
  }
});
