import assert from "node:assert/strict";
import test from "node:test";
import { objects } from "../dist/cosmic-objects.js";
import { stellarStyle } from "../dist/stellar-disc.js";
import { stellarView, stellarExtent, renderStellarPixels } from "../dist/stellar-geometry.js";

const stars = [...objects.values()].filter(n => n.starType);
const materials = [...stars, ...stars.flatMap(s =>
  s.radiusPair ? [s.radiusPair.first, s.radiusPair.second] : [])];

test("Changing a color or glow cannot disguise the same fine texture on two stars", () => {
  // A four-neighbor Laplacian suppresses limb-darkening and broad changes
  // in brightness. Normalize each frame before comparing the small features.
  const size = 288;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const previous = [];
  let maximum = 0, pair;
  for (const n of materials) {
    const style = stellarStyle(n);
    renderStellarPixels(pixels, size, style, stellarView(style.ratio, 0.38, 0.19));
    const values = [];
    for (let y = 81; y < size - 82; y += 3)
      for (let x = 81; x < size - 82; x += 3) {
        const k = 4 * (y * size + x) + 1;
        values.push((pixels[k-4] + pixels[k+4] +
          pixels[k-4*size] + pixels[k+4*size]) * 0.25 - pixels[k]);
      }
    const norm = Math.hypot(...values);
    assert.ok(norm > 0, n.id);
    const data = values.map(v => v / norm);
    for (const [name, reference] of previous) {
      let dot = 0;
      for (let k = 0; k < data.length; k++) dot += data[k] * reference[k];
      if (dot > maximum) {
        pair = name + " and " + n.id;
        maximum = dot;
      }
    }
    previous.push([n.id, data]);
  }
  assert.ok(maximum < 0.35, pair + " share fine detail, similarity " + maximum);
});

test("At inspection scale every material retains visible tonal variation in software", () => {
  // Render a central 128 px square in the same viewport-aware path as
  // a close approach. Earlier 108 px thumbnails missed flat white fields.
  const width = 128, r = 2048;
  const span = width / (stellarExtent * r);
  const box = {width, height:width, u:-span/2, v:span/2, du:span, dv:span};
  const pixels = new Uint8ClampedArray(width * width * 4);
  for (const n of materials) {
    const style = stellarStyle(n);
    renderStellarPixels(pixels,width,style,stellarView(style.ratio,0.38,0.19),0,box);
    let max = 0, min = 255, clipped = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      max = Math.max(max,pixels[i+1]);
      min = Math.min(min,pixels[i+1]);
      clipped += Math.max(pixels[i],pixels[i+1],pixels[i+2]) === 255;
    }
    assert.ok(max - min >= 6 && clipped < width, n.id + " clipped or uniform crop");
  }
});
