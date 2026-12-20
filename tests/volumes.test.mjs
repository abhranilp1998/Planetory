import assert from "node:assert/strict";
import test from "node:test";
import { objects, galaxyIds, fieldIds } from "../dist/cosmic-objects.js";
import { homePose, turn } from "../dist/orientation.js";
import { makeVolume } from "../dist/volume-models.js";
import {
  volumeCamera,
  volumePixels,
  volumePoint,
} from "../dist/volume-raster.js";
import { lensPixels, inverseRadius } from "../dist/volume-lensing.js";
import {
  redshiftCount,
  redshiftAsset,
  redshiftFields,
  redshiftPositions,
  comovingDistance,
} from "../dist/redshift-field.js";
import { Volumes, hasVolume, volumeNote } from "../dist/volumes.js";

const samples = await redshiftAsset().ready;
test("Generated catalog counts agree with all published deep-field samples", () => {
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(redshiftFields).sort());
  assert.equal(redshiftCount("veil"), 0);
  for (const [id, rows] of Object.entries(samples))
    assert.equal(redshiftCount(id), rows.length, id);
});

const holes = ["sgr-a", "m87-star"];
const clouds = [
  ...galaxyIds,
  ...fieldIds,
  "galactic-center",
  "ngc-206",
  "ngc-604",
  "tarantula",
];
const close = (a, b) =>
  assert.ok(Math.abs(a - b) < 1e-7, `${a} does not match ${b}`);
const size = 120;
const frame = () => new Uint8ClampedArray(size * size * 4);

test("All extended targets have models and interpretation notes", () => {
  assert.deepEqual(
    [...objects.values()]
      .filter(hasVolume)
      .map((n) => n.id)
      .sort(),
    [
      ...clouds,
      ...holes,
      ...[...objects.values()].filter((n) => n.remnant).map((n) => n.id),
    ].sort(),
  );
  for (const id of [...clouds, ...holes]) {
    const n = objects.get(id);
    assert.ok(n.image && n.imageSource, id);
    assert.match(volumeNote(n), /illustrat|model|simulat|compressed/i);
  }
  for (const id of ["earth", "sun", "mimas", "constructor", "missing"]) {
    assert.equal(hasVolume({ id }), false);
    assert.equal(volumeNote({ id }), "");
  }
});

test("Each scene has spatial depth, visible structures in multiple directions and registered child markers", () => {
  for (const id of clouds) {
    const m = makeVolume(id, 14);
    const node = objects.get(id);
    assert.deepEqual(
      [...m.anchors.keys()].sort(),
      [...node.children].sort(),
      id,
    );
    assert.ok(m.data.every(Number.isFinite), id);
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.data.length; i += 7)
      for (let j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], m.data[i + j]);
        max[j] = Math.max(max[j], m.data[i + j]);
      }
    assert.ok(
      max.every((t, j) => t - min[j] > 0.14),
      id,
    );
    const a = volumePixels(m, volumeCamera(id), size, frame());
    const b = volumePixels(
      m,
      volumeCamera(id, turn(homePose(id), 1.2, 0.73)),
      size,
      frame(),
    );
    const brightness = a.reduce((s, v, i) => s + (i % 4 === 3 ? v : 0), 0);
    assert.ok(brightness > 20000, id);
    assert.ok(
      a.some((v, i) => Math.abs(v - b[i]) > 100),
      id,
    );
  }
});

test("A quarter-turn carries depth into screen x and a reverse turn restores the original point", () => {
  const start = homePose("andromeda");
  const end = turn(start, Math.PI / 2, 0);
  const pos = volumePoint(volumeCamera("andromeda", end), [0, 0, 0.27], 700);
  close(pos.x, 189);
  close(pos.y, 0);
  close(pos.depth, 0);
  const reset = volumeCamera("andromeda", turn(end, -Math.PI / 2, 0));
  reset.forEach((v, i) => close(v, i % 4 === 0 ? 1 : 0));
});

test("NGC 206 follows Andromeda's entire 3D camera, including roll and scale", () => {
  const n = objects.get("andromeda");
  const v = new Volumes();
  const start = homePose(n.id),
    turned = turn(start, 0.67, 0.38);
  turned.roll -= 0.35;
  const p = v.project(n, "ngc-206", 800, start);
  const q = v.project(n, "ngc-206", 800, turned);
  const r = v.project(n, "ngc-206", 1600, turned);
  assert.ok(Math.abs(p.depth - q.depth) > 60);
  close(q.x * 2, r.x);
  close(q.y * 2, r.y);
  const actual = volumePoint(
    volumeCamera(n.id, turned),
    v.model.anchors.get("ngc-206"),
    800,
  );
  assert.deepEqual(actual, q);
  assert.ok(v.model.data.length > 100000 * 7);
});

test("Light rays inside the Schwarzschild critical impact parameter are captured while outer rays escape", () => {
  const critical = 1.5 * Math.sqrt(3);
  assert.equal(inverseRadius(critical - 0.1, Math.PI * 1.99), 1);
  assert.equal(inverseRadius(critical + 0.1, Math.PI * 1.99), 0);
  // Gravity bends the ray more strongly than the straight-line result 1/b.
  assert.ok(inverseRadius(5, Math.PI / 2) > 1 / 5);
});

test("Both lensed disks animate, respond to a changed viewing axis and preserve a dark center", () => {
  const shots = [];
  for (const id of holes) {
    const m = volumeCamera(id),
      cache = {};
    const a = lensPixels(id, m, size, frame(), 0, cache);
    const b = lensPixels(id, m, size, frame(), 2, cache);
    const c = lensPixels(
      id,
      volumeCamera(id, turn(homePose(id), 1, 0.3)),
      size,
      frame(),
      2,
      cache,
    );
    const center = 4 * ((size * size) / 2 + size / 2);
    assert.ok(a[center] < 10 && a[center + 3] === 255);
    assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 10));
    assert.ok(b.some((v, i) => Math.abs(v - c[i]) > 60));
    shots.push(a);
  }
  assert.ok(shots[0].some((v, i) => Math.abs(v - shots[1][i]) > 70));
});

test("Chart previews reuse the raster until the camera changes, independently of the main scene", () => {
  const raster = {
    createImageData: (frameSize) => ({
      data: new Uint8ClampedArray(4 * frameSize ** 2),
    }),
    putImageData() {
      this.renders = (this.renders || 0) + 1;
    },
  };
  const ctx = {
    drawImage() {
      this.draws = (this.draws || 0) + 1;
    },
  };
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => raster }) };
  try {
    const v = new Volumes(),
      n = objects.get("andromeda");
    assert.ok(v.preview(ctx, n, 10, 10, 57));
    assert.ok(v.preview(ctx, n, 15, 19, 88));
    assert.equal(raster.renders, 1);
    assert.ok(v.preview(ctx, n, 10, 10, 57, turn(homePose(n.id), 0.39, 0.4)));
    assert.equal(raster.renders, 2);
    assert.equal(ctx.draws, 3);
    assert.equal(v.id, null);
    assert.equal(v.preview(ctx, objects.get("earth"), 0, 0, 50), false);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test("Spectroscopic fields preserve observed positions while separating sources by model distance", () => {
  assert.equal(comovingDistance(0), 0);
  assert.ok(Math.abs(comovingDistance(1) - 3401) < 8);
  for (const [id, n] of Object.entries({
    jades: 929,
    hudf: 68,
    "smacs-0723": 137,
  })) {
    assert.equal(redshiftCount(id), n);
    const points = redshiftPositions(id),
      pose = volumeCamera(id);
    assert.equal(new Set(points.map((p) => p.name)).size, n);
    for (const [i, p] of points.entries()) {
      assert.ok(
        p.z > 0 && [p.x, p.y, p.depth, p.ra, p.dec].every(Number.isFinite),
      );
      if (i) assert.ok(p.depth <= points[i - 1].depth);
      const opening = volumePoint(pose, [p.x, p.y, p.depth], 1);
      assert.ok(Math.abs(opening.x) < 0.44 && Math.abs(opening.y) < 0.45);
    }
    assert.match(volumeNote(objects.get(id)), /spectroscopic sources/);
  }
});

test("Off-center rectangular crops keep their ray coordinates and clear stale shadow pixels", () => {
  const n = 192,
    width = 73,
    height = 81,
    x = 54,
    y = 60;
  const area = {
    height,
    u: (2 * x) / n - 1,
    v: 1 - (2 * y) / n,
    du: (2 * width) / n,
    dv: (2 * height) / n,
  };
  for (const id of holes) {
    const camera = volumeCamera(id),
      cache = {};
    const entire = lensPixels(
      id,
      camera,
      n,
      new Uint8ClampedArray(n * n * 4),
      5,
    );
    const out = new Uint8ClampedArray(width * height * 4);
    lensPixels(id, camera, width, out, 5, cache, area);
    for (let i = 0; i < height; i++)
      assert.deepEqual(
        out.slice(i * width * 4, (i + 1) * width * 4),
        entire.slice(((y + i) * n + x) * 4, ((y + i) * n + x + width) * 4),
      );
    lensPixels(id, camera, width, out, 5, cache, { ...area, u: -1, v: 1 });
    assert.equal(out[3], 0);
  }
});

test("Chart previews retain the correct pixel stride across sizes and resizes", (t) => {
  const writes = [];
  const context = {
    createImageData: (w, h) => ({
      width: w,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: (image) =>
      writes.push([image.width, image.data.some((v) => v > 0)]),
  };
  const doc = globalThis.document;
  t.after(() => {
    if (doc) globalThis.document = doc;
    else delete globalThis.document;
  });
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
  const v = new Volumes();
  const preview = (id, width) => {
    v.nextPreview = 0;
    return v.preview({ drawImage() {} }, objects.get(id), 0, 0, width);
  };
  assert.ok(preview("sgr-a", 90));
  assert.ok(preview("m87-star", 185));
  assert.ok(preview("sgr-a", 185));
  assert.ok(preview("sgr-a", 90));
  assert.deepEqual(writes, [
    [218, true],
    [368, true],
    [368, true],
  ]);
});

test("A magnified emission sample rounds the grid cusp and reuses one row", () => {
  const n = 121, data = [0,0,0, 1,0.5,0.25, 0], cache = {};
  const model = {data, density:1};
  const sample = (w, u = -0.01) => volumePixels(model, [1,0,0,0,1,0,0,0,1],
    n, new Uint8ClampedArray(n*n*4), cache, {w,u,v:0.01,du:0.02,dv:0.02});
  const base = sample(12);
  const zoom = sample(121);
  const index = (60*n+60)*4+3;
  assert.ok(base[index]-base[index+4] >= 3);
  assert.ok(Math.abs(zoom[index]-zoom[index+4]) < 2);
  assert.ok(zoom[index] > zoom[index+24] && zoom[index+24] > 0);
  const line = cache.line;
  assert.equal(line.length,cache.gridWidth*4);
  sample(121, 0.8);
  assert.deepEqual(sample(121),zoom);
  assert.equal(cache.line,line);
});
