import test from "node:test";
import assert from "node:assert/strict";
import { Volumes } from "../dist/volumes.js";
import { CosmicScene } from "../dist/cosmic-scene.js";
import { objects } from "../dist/cosmic-objects.js";
import { turn } from "../dist/orientation.js";
import {
  anchorPan,
  companionPosition,
  nearbyOrbiters,
  orbitLabel,
  projectOrbits,
  rotateOffset,
  sampleOrbits,
  splitOrbit,
} from "../dist/deep-projection.js";
import { systemPose } from "../dist/orbit-camera.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " vs " + b);
function view(id) {
  const n = objects.get(id);
  const scene = Object.assign(Object.create(CosmicScene.prototype), {
    w: 390,
    h: 844,
    node: n,
    volumes: new Volumes(),
    points: new Map(),
    chartPages: new Map(),
    orbitScene: true,
    rotatable: true,
    zoomState() {},
    travel() {
      throw Error("unexpected scene change");
    },
  });
  scene.center();
  scene.layout();
  return scene;
}

test("Zoom, translation and twist keep the same point under the fingers", () => {
  const focus = { x: 512, y: 290 },
    pan = { x: -42, y: 11 };
  const from = { x: 307, y: 194 },
    to = { x: 312, y: 231 };
  for (const [ratio, angle] of [
    [1, 0],
    [1.4, 0.23],
    [0.2, -1.4],
  ]) {
    const after = anchorPan(focus, pan, from, to, ratio, angle);
    const rotated = rotateOffset(
      from.x - focus.x - pan.x,
      from.y - focus.y - pan.y,
      angle,
    );
    close(focus.x + after.x + rotated.x * ratio, to.x);
    close(focus.y + after.y + rotated.y * ratio, to.y);
  }
});

test("Deep Sky zooms to the Moon under the cursor without navigating", () => {
  const scene = view("earth"),
    p = scene.points.get("moon");
  for (const factor of [1.42, 1.62, 1.74]) {
    scene.changeZoom(factor, p.x, p.y);
    const { x, y } = scene.focus;
    close(x + scene.goalX + (p.x - x) * scene.goalZoom, p.x);
    close(y + scene.goalY + (p.y - y) * scene.goalZoom, p.y);
  }
  scene.center();
  assert.equal(scene.goalZoom, 1);
  assert.equal(scene.goalX, 0);
});

test("Deep zoom retains the cursor anchor for every satellite", () => {
  for (const id of [
    "earth",
    "saturn",
    "mars",
    "jupiter",
    "neptune",
    "uranus",
  ]) {
    const scene = view(id);
    for (const p of scene.points.values()) {
      scene.center();
      scene.changeZoom(6, p.x, p.y);
      close(scene.goalX, 5 * (scene.focus.x - p.x));
      close(scene.goalY, 5 * (scene.focus.y - p.y));
    }
  }
});

test("The visible wings of Saturn’s rings follow its tilt during system selection", () => {
  const p = {
    px: 100,
    py: 100,
    z: 1,
    drawRadius: 30,
    pose: { lat: 0.4, roll: 0 },
  };
  const points = new Map([["saturn", p]]);
  assert.deepEqual(nearbyOrbiters(points, 151, 100, 0), ["saturn"]);
  assert.deepEqual(nearbyOrbiters(points, 100, 151, 0), []);
  p.pose.roll = Math.PI / 2;
  assert.deepEqual(nearbyOrbiters(points, 151, 100, 0), []);
  assert.deepEqual(nearbyOrbiters(points, 100, 151, 0), ["saturn"]);
});

test("Full-image feature selection starts from the measured photo coordinates and cancels on fit", () => {
  const scene = view("andromeda");
  scene.inspecting = true;
  scene.guideTo(0.32, 0.64);
  assert.equal(scene.goalZoom, 2.25);
  assert.deepEqual(scene.guide, { u: 0.32, v: 0.64 });
  scene.changeZoom(1 / scene.goalZoom);
  assert.equal(scene.guide, null);
  assert.equal(scene.goalZoom, 1);
});

test("Each host's moon pins and paths move with the camera, then reset together", () => {
  for (const id of [
    "earth",
    "mars",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
  ]) {
    const scene = view(id);
    const points = new Map(scene.points);
    assert.deepEqual(
      [...points.keys()],
      objects.get(id).children.filter((i) => objects.get(i).satellite),
    );
    Object.assign(scene, turn(scene, 0.52, -0.43));
    scene.updateOrbits();
    for (const [moon, initial] of points) {
      const p = scene.points.get(moon);
      assert.ok(Math.hypot(p.x - initial.x, p.y - initial.y) > 1, moon);
      const path = scene.orbits.find((o) => o.id === moon);
      assert.ok(path.front.flat().every((v) => v.depth >= 0));
      assert.ok(path.back.flat().every((v) => v.depth <= 0));
    }
    scene.center();
    scene.updateOrbits();
    for (const [moon, initial] of points) {
      const p = scene.points.get(moon);
      assert.ok(Math.hypot(p.x - initial.x, p.y - initial.y) < 0.1, moon);
    }
  }
});

test("Every star-system miniature uses the same orbit positions as its full scene", () => {
  const epoch = Date.UTC(2026, 11, 12);
  for (const id of objects.get("solar-neighborhood").children) {
    const system = objects.get(id).system;
    const pose = systemPose(system);
    const small = projectOrbits(
      system,
      pose,
      { x: 0, y: 0, r: 1 },
      sampleOrbits(system, epoch, 48),
    );
    const big = projectOrbits(
      system,
      pose,
      { x: 823, y: 331, r: 411 },
      sampleOrbits(system, epoch),
    );
    assert.equal(small.length, system.planets.length);
    for (let i = 0; i < big.length; i++) {
      close(big[i].x, 823 + small[i].x * 411);
      close(big[i].y, 331 + small[i].y * 411);
      close(big[i].depth, small[i].depth * 411);
    }
  }
});

test("The orbit path splits precisely at a depth crossing, even between samples", () => {
  const { front, back } = splitOrbit([
    { x: 1, y: 5, depth: 1 },
    { x: 5, y: 9, depth: -3 },
  ]);
  assert.deepEqual(front[0][1], { x: 2, y: 6, depth: 0 });
  assert.deepEqual(front[0][1], back[0][0]);
});

test("Occulted moons keep individual label slots and do not intercept host taps", () => {
  const positions = new Map([
    ["moon", { px: 100, py: 100, z: -8, drawRadius: 8, hiddenByHost: true }],
    ["planet", { px: 99, py: 99, z: 0, drawRadius: 10 }],
    ["near", { px: 101, py: 102, z: 9, drawRadius: 3 }],
  ]);
  assert.deepEqual(nearbyOrbiters(positions, 100, 100, 22), ["near"]);
  assert.deepEqual(nearbyOrbiters(positions, 94, 96, 22), ["planet"]);
  assert.deepEqual(nearbyOrbiters(positions, 91, 109, 22), ["near", "planet"]);
  for (const [width, top, bottom] of [
    [320, 100, 320],
    [844, 75, 296],
    [1366, 100, 650],
  ]) {
    const host = { x: width * 0.55, y: (top + bottom) / 2, r: 52 };
    const items = Array.from({ length: 6 }, () => ({ ...host, size: 16 }));
    const used = [];
    for (const p of items) {
      const slot = orbitLabel(p, 63, { width, top, bottom }, items, used, host);
      assert.ok(
        slot.left >= 0 &&
          slot.right < width &&
          slot.top >= top &&
          slot.bottom < bottom,
      );
      assert.ok(
        !used.some(
          (u) =>
            u.right > slot.left &&
            u.left < slot.right &&
            u.bottom > slot.top &&
            u.top < slot.bottom,
        ),
      );
      used.push(slot);
    }
  }
});

test("Binary companions move in three dimensions while preserving separation", () => {
  const focus = { x: 0, y: 0, width: 222 },
    pose = { yaw: 0.35, lat: 0.19, roll: 0 };
  for (const id of ["antares", "sirius", "eta-carinae"]) {
    assert.ok(view(id).points.has(id + "-b"));
    assert.ok(objects.has(id + "-b"));
    const a = companionPosition(id, pose, focus);
    const b = companionPosition(id, turn(pose, 0.72, -0.32), focus);
    close(Math.hypot(a.x, a.y, a.depth), Math.hypot(b.x, b.y, b.depth));
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 5);
  }
});
