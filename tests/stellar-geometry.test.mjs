import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { objects, starIds } from "../dist/cosmic-objects.js";
import { viewVector } from "../dist/orbit-camera.js";
import { stellarStyle, drawStellarMini } from "../dist/stellar-disc.js";
import {
  stellarView,
  stellarExtent,
  projectStellarPoint,
  prominencePoint,
  renderStellarPixels,
} from "../dist/stellar-geometry.js";

const style = (id) => stellarStyle(objects.get(id));
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + " ≠ " + y);

test("The oblate projection agrees with the atlas camera at arbitrary latitudes", () => {
  for (const id of ["sun", "achernar", "regulus", "altair"]) {
    const ratio = style(id).ratio;
    for (const lat of [-1.57, -0.82, 0, 0.47, 1.57]) {
      const pose = { yaw: 0.92, lat, roll: 0 };
      const view = stellarView(ratio, pose.yaw, lat);
      const p = projectStellarPoint(view, 0.3, 0.4, -0.8);
      const q = viewVector(pose, { x: 0.3, y: 0.8, z: 0.4 * ratio });
      near(p.x, q.x);
      near(p.y, q.y);
    }
  }
});

test("Prominences stay anchored, disappear behind the star and clear the limb", () => {
  const sun = style("sun");
  assert.ok(sun.sites.length);
  assert.ok(style("trappist-1-star").sites.length);
  assert.equal(style("sirius-b").sites.length, 0);
  assert.equal(style("crab-pulsar").sites.length, 0);
  for (const site of sun.sites) {
    for (const k of [0, 1]) {
      const p = prominencePoint(site, 0, k);
      near(Math.hypot(p.x, p.y, p.z), 1);
      const q = prominencePoint(site, 100, k);
      near(p.x, q.x);
      near(p.y, q.y);
      near(p.z, q.z);
    }
    const p = prominencePoint(site, 0, 0.5);
    assert.ok(Math.hypot(p.x, p.y, p.z) > 1);
    const az = Math.atan2(p.x, p.z);
    const point = (delta) =>
      projectStellarPoint(stellarView(1, az + delta, 0), p.x, p.y, p.z);
    assert.equal(point(0).hidden, false);
    assert.equal(point(Math.PI).hidden, true);
    assert.equal(point(Math.PI / 2 + 0.07).hidden, false);
    assert.equal(point(Math.PI / 2 + 0.07).limb, true);
  }
});

test("Magnetic poles and the two Crab Pulsar beams follow the same trajectory", () => {
  const pose = { yaw: 1.23, lat: -0.43, roll: 0 };
  for (const t of [0, 0.45, 8.2]) {
    const p = projectStellarPoint(
      stellarView(1, pose.yaw + t * style("crab-pulsar").speed, pose.lat),
      0.39,
      0.92,
      0,
    );
    const q = viewVector(pose, {
      x: 0.39 * Math.cos(t * 1.67),
      y: 0.39 * Math.sin(t * 1.67),
      z: 0.92,
    });
    near(p.x, q.x);
    near(p.y, q.y);
    near(p.depth, q.depth);
  }
});

test("Every catalog photosphere responds to both axes, including the software fallback", () => {
  const size = 44;
  const seen = new Set();
  for (const id of starIds) {
    const s = style(id);
    const draw = (yaw, lat) => {
      const data = new Uint8ClampedArray(size * size * 4);
      renderStellarPixels(data, size, s, stellarView(s.ratio, yaw, lat), 2);
      assert.equal(data[3], 0);
      assert.equal(data[((size * size) / 2 + size / 2) * 4 + 3], 255);
      return createHash("sha256").update(data).digest("hex");
    };
    const initial = draw(0, 0);
    assert.equal(initial, draw(0, 0));
    assert.notEqual(initial, draw(0.7, 0), id);
    assert.notEqual(initial, draw(0, 0.8), id);
    seen.add(initial);
  }
  assert.equal(seen.size, starIds.length);
});

test("Small projections share a backing store per identity, rotate continuously, and update on tilt or zoom", () => {
  let writes = 0,
    canvases = 0;
  const rolls = [];
  const ctx = {
    createImageData(w, h) {
      return { data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData() {
      writes++;
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    save() {},
    restore() {},
    translate() {},
    rotate(angle) {
      rolls.push(angle);
    },
    scale() {},
    fillRect() {},
    drawImage() {},
  };
  const original = globalThis.document;
  globalThis.document = {
    createElement() {
      canvases++;
      return { getContext: () => ctx };
    },
  };
  try {
    const star = objects.get("achernar");
    const draw = (pose, r = 12) => drawStellarMini(ctx, star, 0, 0, r, pose, 2);
    draw({});
    draw({ roll: 0.9 });
    assert.equal(writes, 1);
    assert.equal(rolls.at(-1), -0.9);
    draw({ yaw: 0.5 });
    draw({ yaw: 0.5, lat: 0.54 });
    draw({ yaw: 0.5, lat: 0.54 }, 22);
    assert.equal(writes, 4);
    assert.equal(canvases, 1);
    // A prolonged browse at high zoom must not pin a large bitmap per star.
    const stars = starIds.filter((id) => !style(id).sites.length).slice(0, 30);
    for (const id of stars)
      drawStellarMini(ctx, objects.get(id), 0, 0, 120, {}, 2);
    assert.equal(writes, 4 + stars.length);
    assert.ok(canvases <= 21, canvases + " canvases");
    drawStellarMini(ctx, objects.get(stars[0]), 0, 0, 120, {}, 2);
    assert.equal(writes, 5 + stars.length);
  } finally {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  }
});

test("The optically thin corona changes under rotation and mirrors when viewed from the opposite side", () => {
  const n = 92,
    sun = style("sun");
  function draw(yaw) {
    const data = new Uint8ClampedArray(n * n * 4);
    renderStellarPixels(data, n, sun, stellarView(1, yaw, 0), 0.9);
    return data;
  }
  const start = draw(0),
    side = draw(Math.PI / 2),
    opposite = draw(Math.PI);
  let changed = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = stellarExtent * (((i + 0.5) * 2) / n - 1),
        y = stellarExtent * (((j + 0.5) * 2) / n - 1);
      if (x * x + y * y <= 1) continue;
      const q = (j * n + i) * 4 + 3,
        other = (j * n + n - 1 - i) * 4 + 3;
      if (Math.abs(start[q] - side[q]) > 10) changed++;
      assert.ok(Math.abs(start[q] - opposite[other]) <= 1);
    }
  assert.ok(changed > 400);
});
