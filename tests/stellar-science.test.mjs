import test from "node:test";
import assert from "node:assert/strict";
import { chartStars } from "../dist/discoveries.js";
import { objects } from "../dist/cosmic-objects.js";
import { factsFor, referencesFor, relatedObjects } from "../dist/object-details.js";
import { stellarStyle } from "../dist/stellar-disc.js";
import { stellarView, renderStellarPixels } from "../dist/stellar-geometry.js";

test("Alpha Centauri A and B use the two existing HIP targets and the same VLTI fit", () => {
  const primary = objects.get("rigil-kentaurus");
  const secondary = objects.get(primary.companion.id);
  assert.equal(primary.hip, 71683);
  assert.equal(secondary.hip, 71681);
  assert.equal(secondary.id, "toliman");
  assert.equal(secondary.companionOf, primary.id);
  assert.ok(stellarStyle(primary).rgb[2] > stellarStyle(secondary).rgb[2]);
  assert.equal(relatedObjects(primary)[0], secondary.id);
  assert.equal(relatedObjects(secondary)[0], primary.id);
  assert.equal(primary.companion.ratio, 0.8632 / 1.2234);
  for (const [object, component, radius] of [[primary, "A", 1.2234], [secondary, "B", 0.8632]]) {
    const facts = new Map(factsFor(object));
    assert.equal(facts.get("Designation"), "Alpha Centauri " + component);
    assert.equal(facts.get("Radius"), radius + " solar radii");
    assert.ok(referencesFor(object).some(([, url]) => url.includes("1610.06185")));
  }
});

test("Four rotating stars show gravity darkening anchored to the published fits", () => {
  for (const [id, pole, equator, source] of [
    ["vega", 10070, 8910, "1211.6055"],
    ["altair", 8450, 6860, "0706.0867"],
    ["achernar", 17124, 12673, "aa24144-14"],
    ["regulus", 15400, 10314, "0501261"],
  ]) {
    const star = objects.get(id);
    assert.deepEqual(star.gravityDarkening, { pole, equator });
    const facts = new Map(factsFor(star));
    assert.equal(facts.get("Polar temperature (fit)"), "≈" + pole.toLocaleString("en-US") + " K");
    assert.equal(facts.get("Equatorial temperature (fit)"), "≈" + equator.toLocaleString("en-US") + " K");
    assert.ok(referencesFor(star).some(([, url]) => url.includes(source)));
    const style = stellarStyle(star);
    const [red, green, blue] = style.equator;
    assert.ok(1 > red && red > green && green > blue && blue > 0);
    assert.ok(style.ratio < 1);
    // Sample identical central areas to separate latitude from limb darkening.
    const center = (lat) => {
      const pixels = new Uint8ClampedArray(128 * 128 * 4);
      renderStellarPixels(pixels, 128, style, stellarView(style.ratio, 0.4, lat));
      let light = 0;
      for (let y = 52; y < 76; y++)
        for (let x = 52; x < 76; x++) light += pixels[4 * (y * 128 + x) + 1];
      return light / 576;
    };
    assert.ok(center(Math.PI / 2) > center(0) + 20, id);
  }
});

test("Hot supergiants avoid giant cool cells and solar spot patterns", () => {
  const cool = stellarStyle(objects.get("betelgeuse"));
  for (const id of ["naos", "rigel"]) {
    const hot = stellarStyle(objects.get(id));
    assert.ok(hot.convection < cool.convection / 3);
    assert.ok(hot.contrast < cool.contrast);
    assert.equal(hot.spots, 0);
    assert.equal(hot.sites.length, 0);
  }
});

test("Chart display colors warm continuously with catalog B−V", () => {
  const samples = chartStars.map((star) => {
    const [r, , b] = stellarStyle(star).rgb;
    return [Number(new Map(star.facts).get("Color index (B−V)")), r - b];
  }).sort(([a], [b]) => a - b);
  for (let i = 1; i < samples.length; i++) {
    const [index, color] = samples[i];
    const [previousIndex, previousColor] = samples[i - 1];
    assert.ok(color >= previousColor);
    // Limit jumps to the steepest palette segment + rounding to 8-bit.
    assert.ok(color - previousColor <= (index - previousIndex) * 180 + 1);
  }
});

test("Cool dwarf textures stay fixed when only the raster density changes", () => {
  for (const id of ["proxima-centauri", "trappist-1-star", "barnards-star"]) {
    const style = stellarStyle(objects.get(id));
    const view = stellarView(style.ratio, 0.56, -0.38);
    const render = (size, material) => {
      const pixels = new Uint8ClampedArray(size * size * 4);
      renderStellarPixels(pixels, size, material, view);
      return pixels;
    };
    // Two odd multiples of 11 have exactly coincident pixel centers.
    // Both rasters resolve the same granulation band, below the transition.
    const sample = (step) => {
      const size = step * 11;
      const pixels = render(size, style);
      const centers = [];
      const index = (i) => Math.floor((i + 0.5) * step);
      for (let j = 2; j < 9; j++)
        for (let i = 2; i < 9; i++) {
          const k = 4 * (index(j) * size + index(i));
          centers.push(pixels[k], pixels[k + 1], pixels[k + 2]);
        }
      return centers;
    };
    assert.deepEqual(sample(17), sample(19), id + " granulation moved");

    // Removing prominences should leave the wider active regions visible.
    const patches = render(187, { ...style, sites: [] });
    const quiet = render(187, { ...style, sites: [], spots: 0 });
    let dark = 0;
    for (let k = 0; k < quiet.length; k += 4)
      if (quiet[k + 3] === 255 && quiet[k] - patches[k] > 50) dark++;
    assert.ok(dark > 100, id + " missing distributed active regions");
  }
});
