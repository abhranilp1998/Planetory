import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { objects } from "../dist/cosmic-objects.js";
import { paintSurface } from "../dist/materials.js";

function map(body, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  paintSurface(body, data, width, height);
  return data;
}

test("the two thermal diagrams retain the v1.3.0 RGBA values at preview and full size", () => {
  for (const [id, preview, full] of [
    ["trappist-1-b", "833a6ae8f515fcc0d78b4c7be409e8c2b9f320ad2a2097a0329ced71b44644e2",
      "c0d592cab9e83eb6cfb686ade64d58ac1bc9ec5dbbfd7604fad81bee9489916b"],
    ["trappist-1-c", "781a708166779c6c22535850c624393609482bcd52d1e5ec1a30ce6048d88ea6",
      "6ff3aca0ed80da9bb2fca0e1f570ab4e724ea893081f0bb8989297e93cd4e7a1"],
  ]) {
    for (const [width, expected] of [[128, preview], [512, full]]) {
      const data = map(objects.get(id).body, width, width / 2);
      assert.equal(createHash("sha256").update(data).digest("hex"), expected, id);
    }
  }
});

test("banded previews retain broad, varied structures instead of repetitive thin stripes", () => {
  const peaks = new Set();
  for (const { body } of objects.values()) {
    if (!body?.letter || !(body.radiusEarth >= 4)) continue;
    const data = map(body, 128, 64);
    // Average across longitude, skipping the polar caps.
    const rows = Array.from({ length: 48 }, (_, y) => {
      let total = 0;
      for (let x = 0; x < 128; x++) {
        const i = ((y + 8) * 128 + x) * 4;
        total += 2 * data[i] + 4 * data[i + 1] + data[i + 2];
      }
      return total / (7 * 128);
    });
    const mean = rows.reduce((a, b) => a + b) / rows.length;
    const contrast = Math.sqrt(rows.reduce((a, b) => a + (b - mean) ** 2, 0) / rows.length);
    assert.ok(contrast > 12, body.id);
    // Find the strongest nonconstant Fourier component of this latitude profile.
    const power = Array.from({ length: rows.length / 2 }, (_, k) => {
      let real = 0, imaginary = 0;
      for (const [i, value] of rows.entries()) {
        const angle = 2 * Math.PI * (k + 1) * i / rows.length;
        real += (value - mean) * Math.cos(angle);
        imaginary += (value - mean) * Math.sin(angle);
      }
      return real ** 2 + imaginary ** 2;
    });
    const cycles = power.indexOf(Math.max(...power)) + 1;
    assert.ok(cycles <= 7, body.id);
    peaks.add(cycles);
  }
  assert.ok(peaks.size >= 4);
});
