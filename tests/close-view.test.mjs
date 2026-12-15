import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { visibleTiles, EarthDetail } from "../dist/earth-detail.js";
import { rasterWindow } from "../dist/raster-window.js";

test("The global mosaic has a complete 24 x 12 set with sampling gutters", () => {
  for (let i = 0; i < 288; i++) {
    const path =
      "../dist/assets/textures/blue-marble/" +
      Math.floor(i / 24) +
      "-" +
      (i % 24) +
      ".webp";
    const file = readFileSync(new URL(path, import.meta.url));
    assert.equal(file.toString("ascii", 8, 16), "WEBPVP8 ");
    assert.equal(file.readUInt16LE(26) & 16383, 902, path);
    assert.equal(file.readUInt16LE(28) & 16383, 902, path);
  }
});
const pose = {
  w: 1200,
  h: 800,
  x: 600,
  y: 400,
  r: 5000,
  lat: 0,
  lon: 0,
  roll: 0,
  q: 0.00674,
};
test("Visible blue marble cells wrap longitude, follow rotation and stop at the poles", () => {
  const ids = (v) => visibleTiles({ ...pose, ...v }, 16);
  assert.deepEqual(ids({}).sort(), [131, 132, 155, 156]);
  assert.deepEqual(ids({ lon: Math.PI }).sort(), [120, 143, 144, 167]);
  assert.deepEqual(ids({ lon: Math.PI }), ids({ lon: -Math.PI }));
  for (const sign of [-1, 1]) {
    const pole = ids({ lat: (sign * Math.PI) / 2, roll: 0.4 });
    assert.ok(pole.length && pole.length <= 16);
    assert.ok(
      pole.every(
        (i) => i >= 0 && i < 288 && Math.floor(i / 24) === (sign > 0 ? 0 : 11),
      ),
    );
  }
  assert.ok(ids({ r: 1000, x: 0, y: 0 }).length <= 16);
  assert.deepEqual(ids({ x: 8000 }), []);
});
test("Earth requests stay bounded during a drag and cannot evict pending tiles", () => {
  const old = globalThis.Image;
  const requests = [];
  try {
    globalThis.Image = class {
      set src(url) {
        requests.push(url);
        this.onerror();
      }
    };
    const cache = new EarthDetail(null, 400);
    for (let i = 0; i < 40; i++) cache.update({ ...pose, lon: i }, i * 110);
    assert.equal(requests.length, 3);
    assert.equal(cache.slots.size, 3);
    cache.dispose();
    assert.equal(cache.slots.size, 0);
  } finally {
    globalThis.Image = old;
  }
});
test("Zoom renders only the visible window and keeps cropped coordinates in the original projection", () => {
  const c = {
    canvas: { width: 800, height: 600 },
    getTransform: () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }),
  };
  const crop = rasterWindow(c, 100, 80, 3000, 2600, 1200000);
  assert.equal(crop.width, 800);
  assert.equal(crop.height, 600);
  assert.equal(crop.u * 3000, -100);
  assert.equal(crop.v * 2600, 80);
  assert.ok(Math.abs(crop.dv * 2600 - 300) < 1e-5);
  assert.equal(rasterWindow(c, 1700, 800, 100, 100, 500000), null);
});

import { stellarStyle } from "../dist/stellar-disc.js";
import {
  renderStellarPixels,
  stellarView,
  stellarExtent,
} from "../dist/stellar-geometry.js";

test("A cropped stellar raster samples the same 3D surface as the uncropped star", () => {
  const style = stellarStyle({
    id: "sun",
    starType: "dwarf",
    color: "#ffcc66",
  });
  const view = stellarView(1, 0.31, -0.42);
  const n = 256,
    width = 90,
    height = 50,
    left = 72,
    top = 106;
  const full = new Uint8ClampedArray(n * n * 4),
    crop = new Uint8ClampedArray(width * height * 4);
  renderStellarPixels(full, n, style, view, 5);
  renderStellarPixels(crop, n, style, view, 5, {
    width,
    height,
    u: (2 * left) / n - 1,
    v: 1 - (2 * top) / n,
    du: (2 * width) / n,
    dv: (2 * height) / n,
    roll: 0,
  });
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let k = 0; k < 4; k++) {
        const a = full[((top + y) * n + left + x) * 4 + k],
          b = crop[(y * width + x) * 4 + k];
        assert.ok(Math.abs(a - b) <= 1);
      }
  assert.ok(stellarExtent > 1);
});

import { earthPoint, zoomLimit } from "../dist/close-view.js";
import { objects } from "../dist/cosmic-objects.js";
test("The atmosphere target follows the screen ray, including rolled and wrapped views", () => {
  const p = { ...pose, lat: 0, lon: 0, r: 100 };
  assert.deepEqual(earthPoint(p, { x: 600, y: 400 }), [0, 0]);
  assert.deepEqual(earthPoint(p, { x: 650, y: 400 }), [0, 30]);
  assert.deepEqual(
    earthPoint({ ...p, lon: Math.PI }, { x: 650, y: 400 }),
    [0, -150],
  );
  assert.deepEqual(
    earthPoint({ ...p, roll: Math.PI / 2 }, { x: 600, y: 350 }),
    [0, 30],
  );
  assert.equal(earthPoint(p, { x: 701, y: 400 }), null);
});
test("Stellar, planetary and remnant close-ups use the extended camera range", () => {
  for (const id of ["sun", "sirius", "vega"])
    assert.equal(zoomLimit(objects.get(id)), 16);
  for (const id of ["earth", "mars", "saturn"])
    assert.equal(zoomLimit(objects.get(id)), 12);
  for (const id of ["sol", "star-chart", "universe"])
    assert.equal(zoomLimit(objects.get(id)), 6);
});

test("The four tiles sharing a corner blend continuously as one loads", () => {
  const detail = new EarthDetail(null, 500);
  detail.strength = 1;
  const data = new Uint8Array(902 * 902 * 4);
  for (const id of [131, 132, 155, 156]) {
    detail.slots.set(id, { alpha: 1, map: { data } });
    detail.table[id * 4 + 2] = 255;
  }
  for (const level of [0, 82, 255]) {
    detail.table[156 * 4 + 2] = level;
    detail.slots.get(156).alpha = level / 255;
    for (const u of [0.5 - 1e-8, 0.5 + 1e-8])
      for (const v of [0.5 - 1e-8, 0.5 + 1e-8]) {
        const alpha = detail.sample(u, v, []);
        assert.ok(Math.abs(alpha - level / 255) < 1e-8);
      }
  }
});
