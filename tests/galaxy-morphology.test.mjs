import assert from "node:assert/strict";
import test from "node:test";
import { galaxyIds, objects } from "../dist/cosmic-objects.js";
import {
  diskPoint, ringOrientation, southernWindRadius, tracedDisks, tracedRidges,
} from "../dist/galaxy-morphology.js";
import { makeVolume } from "../dist/volume-models.js";
import { volumeCamera, volumePoint } from "../dist/volume-raster.js";
import { volumeNote } from "../dist/volumes.js";

test("Centaurus A respects both ring fits and never extrapolates", () => {
  assert.deepEqual(ringOrientation(9), [71, 151]);
  assert.deepEqual(ringOrientation(39), [78, 95]);
  assert.deepEqual(ringOrientation(40), [89.7, 92]);
  assert.deepEqual(ringOrientation(72.5), [90.7, 126]);
  assert.deepEqual(ringOrientation(105), [118.3, 126]);
  assert.deepEqual(ringOrientation(150), [102.6, 126]);
  for (const r of [8.9, 150.01, NaN]) assert.throws(() => ringOrientation(r), RangeError);
});

for (const [id, spec] of Object.entries(tracedDisks)) {
  const { scale, radius, center, roll, tilt, origin = [0, 0] } = spec;
  const camera = volumeCamera(id);
  const target = ([x, y]) => [
    origin[0] + scale * (x - center[0]) / radius,
    -origin[1] + scale * (y - center[1]) / radius,
  ];
  test(id + " spline landmarks project to their reference pixels at reset", () => {
    const paths = tracedRidges(spec);
    for (const [index, ridge] of spec.ridges.entries()) {
      for (const pixel of ridge) {
        const [x, y] = diskPoint(spec, pixel);
        assert.ok(paths[index].some(([a, b]) => a === x && b === y));
        const v = y * Math.cos(tilt * Math.PI / 180);
        const p = volumePoint(camera, [
          origin[0] + scale * (x * Math.cos(roll) - v * Math.sin(roll)),
          origin[1] + scale * (x * Math.sin(roll) + v * Math.cos(roll)),
          -scale * y * Math.sin(tilt * Math.PI / 180),
        ], 1);
        const [u, w] = target(pixel);
        assert.ok(Math.hypot(u - p.x, w - p.y) < 1e-7);
      }
    }
  });

  test(id + " emits clusters at the marked locations in chart and full models", () => {
    for (const density of [1, 14]) {
      const { data } = makeVolume(id, density);
      const knots = spec.knots.map((pixel) => ({ xy: target(pixel), stars: 0 }));
      for (let i = 0; i < data.length; i += 7) {
        if (data[i + 3] <= 0) continue;
        const p = volumePoint(camera, [data[i], data[i + 1], data[i + 2]], 1);
        for (const k of knots) {
          if ((p.x - k.xy[0]) ** 2 + (p.y - k.xy[1]) ** 2 < 0.013 ** 2) k.stars++;
        }
      }
      for (const k of knots) assert.ok(k.stars * density > 95, JSON.stringify(k));
    }
  });
}

test("Every galaxy discloses its particular model assumptions", () => {
  const notes = galaxyIds.map((id) => volumeNote(objects.get(id)));
  assert.equal(new Set(notes).size, galaxyIds.length);
  assert.match(volumeNote(objects.get("centaurus-a")), /9 to 150 arcseconds/);
  for (const id of Object.keys(tracedDisks)) {
    assert.match(volumeNote(objects.get(id)), /hand traces/i);
    const host = id === "triangulum" ? "science.nasa.gov"
      : id === "sculptor" ? "www.eso.org" : "esahubble.org";
    assert.equal(new URL(objects.get(id).imageSource).hostname, host);
  }
});

test("M82 southern wind preserves the observed model range and blends the two rims", () => {
  assert.equal(southernWindRadius(0), 187.5);
  assert.equal(southernWindRadius(350), 197.5);
  assert.equal(southernWindRadius(800), 295);
  assert.throws(() => southernWindRadius(-1), RangeError);
  assert.throws(() => southernWindRadius(801), RangeError);
  assert.match(volumeNote(objects.get("cigar")), /enlarged/);
  assert.ok(objects.get("cigar").additionalSources.some(([, link]) => link.includes("shopbell")));
});

test("NGC 604 stays on the illustrated GALEX knot at both densities", () => {
  const spec = tracedDisks.triangulum;
  for (const density of [1, 14]) {
    const p = makeVolume("triangulum", density).anchors.get("ngc-604");
    const q = volumePoint(volumeCamera("triangulum"), p, spec.radius / spec.scale);
    assert.ok(Math.abs(q.x + spec.center[0] - 605) < 1e-6);
    assert.ok(Math.abs(q.y + spec.center[1] - 623) < 1e-6);
  }
});
