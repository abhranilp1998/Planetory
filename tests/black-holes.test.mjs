import assert from "node:assert/strict";
import test from "node:test";
import { sideViews } from "../dist/blast.js";
import { blackHoles } from "../dist/discoveries.js";
import { lensProfiles, lensPixels, orientation, rayTable } from "../dist/volume-lensing.js";
import { volumeCamera } from "../dist/volume-raster.js";
import { volumeNote } from "../dist/volumes.js";
import { scaleFor } from "../dist/object-scale.js";

const dot = (a, b) => a.reduce((sum, val, i) => sum + val * b[i], 0);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + " vs " + y);

test("Tilt, roll and the six-degree preset keep a right-handed disk frame", () => {
  for (const { id } of blackHoles) {
    const { roll, tilt } = lensProfiles[id];
    for (const pose of [undefined, sideViews[id], { yaw: 2.34, lat: -0.72, roll: 1.28 }]) {
      const m = volumeCamera(id, pose);
      const { normal, east, north } = orientation(m, roll, tilt * Math.PI / 180);
      for (const v of [normal, east, north]) near(dot(v, v), 1);
      near(dot(normal, east), 0);
      near(dot(normal, north), 0);
      near(dot(east, north), 0);
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3, k = (i + 2) % 3;
        near(east[j] * north[k] - east[k] * north[j], normal[i]);
      }
      if (pose === sideViews[id])
        assert.ok(Math.abs(Math.asin(normal[2]) * 180 / Math.PI - 6) < 0.1);
    }
  }
});

test("The ray table fits a 2048 texture limit and a dark disk has no synthetic rim", () => {
  const { width, height } = rayTable();
  assert.ok(Math.max(width, height) <= 2048);
  for (const { id } of blackHoles) {
    const m = volumeCamera(id), cache = {}, size = 144;
    const out = new Uint8ClampedArray(size * size * 4);
    lensPixels(id, m, size, out, 0, cache);
    cache.gas = new Float32Array(cache.gas.length);
    lensPixels(id, m, size, out, 0.3, cache);
    assert.ok(out.every((v, i) => i % 4 === 3 || v === 0));
    assert.equal(out[(size * size / 2 + size / 2) * 4 + 3], 255);
    assert.equal(out[3], 0);
  }
});

test("M87* has a southern crescent and Sgr A* evolves more rapidly in the model", () => {
  const n = 192;
  const movement = {};
  for (const { id } of blackHoles) {
    const cache = {};
    const frame = (t) => lensPixels(id, volumeCamera(id), n,
      new Uint8ClampedArray(4 * n * n), t, cache);
    const first = frame(0), next = frame(0.7);
    assert.deepEqual(frame(lensProfiles[id].seconds), first);
    // Premultiplied light over a black background, independent of page UI.
    const green = (v, p) => v[p + 1] * v[p + 3] / 255;
    let north = 0, south = 0, delta = 0;
    for (let i = 0; i < first.length; i += 4) {
      const light = green(first, i);
      if (i < first.length / 2) north += light;
      else south += light;
      delta += Math.abs(light - green(next, i));
    }
    if (id === "m87-star") assert.ok(south > 1.35 * north);
    movement[id] = delta / (north + south);
  }
  assert.ok(movement["sgr-a"] > 2 * movement["m87-star"]);
});

test("Angular uncertainties survive both object facts and physical scale lookup", () => {
  assert.notEqual(volumeNote(blackHoles[0]), volumeNote(blackHoles[1]));
  for (const obj of blackHoles) {
    const expected = obj.id === "sgr-a" ? "51.8 ± 2.3" : "42 ± 3";
    const scale = scaleFor(obj);
    assert.equal(scale.angular, expected + " microarcseconds");
    assert.ok(Number.isFinite(scale.km) && scale.km > 0);
    assert.match(obj.evidence, /April 2017 at 1.3 mm/);
    assert.match(obj.evidence, /non-spinning/);
    const facts = Object.fromEntries(obj.facts);
    assert.equal(facts["Model axis at reset"], lensProfiles[obj.id].tilt + "° from the line of sight");
  }
});
