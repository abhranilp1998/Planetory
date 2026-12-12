import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { objects, moonIds, asteroidIds } from "../dist/cosmic-objects.js";
import { smallModel } from "../dist/model-view.js";
import { hasVolume } from "../dist/volumes.js";
import { referencesFor, notesFor } from "../dist/object-details.js";
import {
  basis,
  ellipsoid,
  unpackMimas,
  moonRadii,
} from "../dist/moon-geometry.js";
import { rasterMoon, loadSurface } from "../dist/moon-model.js";
import * as packed from "../dist/mimas-mesh.js";
import { turn, homePose } from "../dist/orientation.js";
import { viewVector } from "../dist/orbit-camera.js";
import { previewOrbits } from "../dist/model-preview.js";
const near = (x, y, eps = 1e-6) =>
  assert.ok(Math.abs(x - y) < eps, x + " vs " + y);
const all = [...objects.values()];
const moons = Object.keys(moonRadii);
const mimas = unpackMimas(packed);
test("Every photographic destination has a geometry renderer. All catalog bodies and stars have a model path", () => {
  const photos = all.filter((n) => n.image);
  assert.equal(photos.length, 45);
  assert.equal(photos.filter(smallModel).length, 20);
  assert.equal(photos.filter(hasVolume).length, 25);
  for (const n of all) {
    if (!n.children?.length)
      assert.ok(
        n.starType || n.body || n.scaleFactor || smallModel(n) || hasVolume(n),
        n.id,
      );
    if (n.image) {
      assert.notEqual(smallModel(n), hasVolume(n), n.id);
      assert.ok(notesFor(n).length > 1, n.id);
      assert.ok(
        referencesFor(n).some(([, source]) => source === n.imageSource),
        n.id,
      );
    }
  }
  for (const id of [...moonIds, ...asteroidIds])
    assert.ok(objects.get(id).body || smallModel(objects.get(id)), id);
  assert.equal(all.filter((n) => n.body && !n.satellite).length, 82);
  assert.equal(all.filter((n) => n.starType).length, 123);
});
test("Every moon texture and small solar map ships in a browser-ready local asset", () => {
  const read = (key) =>
    readFileSync(
      new URL("../dist/assets/models/" + key + ".webp", import.meta.url),
    );
  assert.equal(moons.length, 12);
  for (const n of all.filter((n) => n.body && !n.body.letter))
    assert.ok(read(n.id + "-small").length < 16000, n.id);
  for (const id of [...moons, "mimas-normal"]) {
    const img = read(id);
    assert.equal(img.subarray(8, 12).toString(), "WEBP");
    assert.ok(img.length < 1024 * 1024);
    if (id !== "mimas-normal") {
      assert.ok(read(id + "-small").length < 16000);
      assert.ok(
        referencesFor(objects.get(id)).some(([, url]) =>
          url.endsWith("/" + id + "-3d-model/"),
        ),
        id,
      );
    }
  }
});
test("Dimension metadata cannot swap the active texture before decoding finishes", async () => {
  let release;
  const wait = new Promise((done) => {
    release = done;
  });
  const image = {
    naturalWidth: 2048,
    naturalHeight: 1024,
    complete: false,
    decode: () => wait,
  };
  const map = loadSurface("triton", image);
  assert.equal(map.image, null);
  image.complete = true;
  image.onload();
  assert.equal(map.image, null);
  release();
  assert.equal(await map.ready, image);
  assert.equal(map.image.src, "./assets/models/triton.webp");
  const failed = {};
  const broken = loadSurface("io", failed);
  failed.onerror();
  assert.equal(await broken.ready, null);
  assert.equal(broken.image, null);
});
test("NASA Mimas topology and JPL triaxial ellipsoids have indexed, normalized vertices and complete UVs", () => {
  assert.equal(mimas.vertex.length, 5559 * 8);
  assert.equal(mimas.index.length, 10930 * 3);
  for (const id of moons) {
    const { vertex: v, index: idx } = id === "mimas" ? mimas : ellipsoid(id);
    const [a, b, c] = moonRadii[id];
    assert.ok(idx.every((i) => i < v.length / 8));
    assert.ok(v.every(Number.isFinite));
    for (let i = 0; i < v.length; i += 8) {
      if (id !== "mimas")
        near(Math.hypot((v[i] * a) / b, (v[i + 1] * a) / c, v[i + 2]), 1);
      near(
        Math.hypot(v[i + 3], v[i + 4], v[i + 5]),
        1,
        id === "mimas" ? 0.008 : 1e-6,
      );
      assert.ok(
        v[i + 6] >= 0 && v[i + 6] <= 1 && v[i + 7] >= 0 && v[i + 7] <= 1,
      );
    }
  }
});
test("Surface vertices move in the same directions as an orbit through yaw, tilt, and roll", () => {
  for (const id of moons) {
    let pose = homePose(id);
    for (const [dx, dy] of [
      [0, 0],
      [0.31, 1.22],
      [-1.4, 1.71],
      [2.23, -0.71],
    ]) {
      pose = turn(pose, dx, dy);
      const v = basis(pose);
      const x = 0.21,
        y = -0.78,
        z = 0.47;
      const p = viewVector(pose, { x, y: -z, z: y });
      for (const [i, expected] of [p.x, -p.y, p.depth].entries()) {
        near(v[i * 3] * x + v[i * 3 + 1] * y + v[i * 3 + 2] * z, expected);
      }
    }
  }
});
test("Depth-buffer fallback occludes the back surface, rotates every moon and reserves the Miranda gap", () => {
  const tex = {
    width: 128,
    height: 64,
    data: new Uint8ClampedArray(128 * 64 * 4),
  };
  for (let i = 0; i < 128 * 64; i++)
    tex.data.set(
      [i % 128 < 64 ? 225 : 10, 29 + Math.floor(i / 128) * 3, 9, 255],
      4 * i,
    );
  for (const id of moons) {
    const mesh = id === "mimas" ? mimas : ellipsoid(id, 48);
    const draw = (pose) =>
      rasterMoon(
        mesh,
        basis(pose),
        tex,
        id,
        72,
        new Uint8ClampedArray(72 * 72 * 4),
      );
    const initial = homePose(id),
      a = draw(initial),
      b = draw(turn(initial, 1.83, 0.97));
    const opaque = a.filter((n, i) => i % 4 === 3 && n > 0).length;
    assert.ok(opaque > 2900 && opaque < 4100, id + " " + opaque);
    assert.ok(
      a.some((v, i) => v !== b[i]),
      id,
    );
    const center = 4 * (36 * 72 + 36);
    if (id === "miranda") {
      const north = draw({ lat: Math.PI / 2, roll: 0, yaw: 0 });
      assert.ok(north[center + 2] > north[center]);
      assert.ok(a[center + 2] < a[center + 1]);
    }
    if (id === "europa") {
      const red = (yaw) => draw({ lat: 0, roll: 0, yaw })[center];
      assert.ok(red(-Math.PI / 2) > red(Math.PI / 2) * 5);
    }
  }
});
test("Small system cards sort all hosts and planets by depth and change their projection on turn", () => {
  const systems = all.filter((n) => n.system);
  assert.equal(systems.length, 15);
  for (const { system } of systems) {
    const a = previewOrbits(system, 1789700000000),
      b = previewOrbits(system, a.epoch, turn(a.pose, 1.77, -0.93));
    assert.equal(a.bodies.length, system.planets.length + 1);
    assert.ok(a.bodies.every((p, i) => !i || p.depth >= a.bodies[i - 1].depth));
    assert.ok(
      a.tracks.every((p, i) => p.depth !== b.tracks[i].depth),
      system.id,
    );
  }
});
