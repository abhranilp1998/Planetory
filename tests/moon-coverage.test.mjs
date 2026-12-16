import test from "node:test";
import assert from "node:assert/strict";
import { objects } from "../dist/cosmic-objects.js";
import { smallNote, smallSources } from "../dist/model-view.js";
import { moonRadii, moonSource, shapeSource } from "../dist/moon-geometry.js";
import { polarNote, shadeCap } from "../dist/polar-surface.js";

test("The missing-data mask stops at the first nonuniform RGB texel per longitude", () => {
  const w = 256, h = 128;
  for (const id of ["miranda", "triton"]) {
    const raw = new Uint8ClampedArray(w * h * 4);
    for (let k = 0; k < raw.length; k += 4) raw.set([99, 99, 99, 255], k);
    const border = Array.from({ length: w }, (_, x) =>
      (id === "miranda" ? 65 : 31) + Math.abs(128 - x) % 11);
    for (let x = 0; x < w; x++) {
      // Include green-only differences and matching pixels beyond the edge.
      raw[4 * (border[x] * w + x) + x % 3] += 1;
    }
    const pixels = raw.slice();
    assert.deepEqual(Array.from(shadeCap(id, pixels, w, h)), border);
    let boundaryMarks = 0;
    for (let x = 0; x < w; x++) {
      assert.equal(pixels[4 * x], pixels[0], "longitude artifact at pole");
      for (let y = 0; y < h; y++) {
        const k = 4 * (y * w + x);
        if (y >= border[x]) {
          for (let c = 0; c < 4; c++) assert.equal(pixels[k + c], raw[k + c]);
        } else if (pixels[k] - pixels[k + 2] > 20) boundaryMarks++;
      }
    }
    assert.ok(boundaryMarks > 30);
    const changed = raw.slice();
    changed[0] = 0;
    const copy = changed.slice();
    assert.equal(shadeCap(id, changed, w, h), undefined);
    assert.deepEqual(changed, copy, "unexpected source should stay untouched");
  }
});

test("Both viewer profiles distinguish packaged textures from coverage references", () => {
  for (const id of Object.keys(moonRadii)) {
    const moon = objects.get(id), links = smallSources(moon);
    assert.deepEqual(links[0], moonSource(id));
    assert.equal(links.includes(shapeSource), id !== "mimas");
    assert.match(links.at(-1)[1], /^https:\/\/science\.nasa\.gov\//);
    assert.notEqual(links[0][1], links.at(-1)[1]);
    assert.match(smallNote(moon), /NASA/);
    if (id === "miranda" || id === "triton") {
      assert.match(polarNote(id), /Gold dashes/);
      assert.match(smallNote(moon), /approximates the imaging limit/);
      assert.notEqual(links.at(-1)[1], moon.imageSource);
    } else assert.equal(polarNote(id), "");
  }
  assert.match(smallNote(objects.get("titan")), /haze/);
  assert.match(smallNote(objects.get("mimas")), /normal map/);
});
