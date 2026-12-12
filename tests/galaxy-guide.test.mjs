import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { galaxyIds, objects } from "../dist/cosmic-objects.js";
import { galaxyGuide } from "../dist/galaxy-guide.js";

test("Every galaxy gets its own sourced, three-stop observation guide", () => {
  const captions = new Set();
  const sources = new Set();
  for (const id of galaxyIds) {
    const guide = galaxyGuide(id);
    assert.ok(guide, id);
    const {
      features,
      focus,
      source: [credit, href],
    } = guide;
    const url = new URL(href);
    assert.ok(credit && url.protocol === "https:", id);
    assert.match(url.hostname, /(^|\.)(nasa\.gov|esahubble\.org|eso\.org)$/);
    assert.ok(!sources.has(href), id);
    sources.add(href);
    assert.equal(features.length, 3, id);
    assert.equal(focus.length, features.length, id);
    assert.equal(
      new Set(features.map(([name]) => name)).size,
      features.length,
      id,
    );
    for (const [name, caption] of features) {
      assert.ok(name.length > 0 && name.length <= 26, id);
      assert.ok(caption.length > 0 && caption.length <= 140, id);
      assert.ok(!captions.has(caption), id);
      captions.add(caption);
    }
  }
});

test("Guide targets fall on distinct measured pixels in the shipped photographs", () => {
  for (const id of galaxyIds) {
    const photo = readFileSync(
      new URL("../dist/" + objects.get(id).image, import.meta.url),
    );
    // The local images use lossy VP8. A recrop or change of format warrants
    // checking that the observation stops still land on the right features.
    assert.equal(photo.toString("ascii", 12, 16), "VP8 ", id);
    const width = photo.readUInt16LE(26) & 0x3fff;
    const height = photo.readUInt16LE(28) & 0x3fff;
    const { focus } = galaxyGuide(id);
    const points = new Set();
    for (const [u, v] of focus) {
      assert.ok(u > 0 && u < 1 && v > 0 && v < 1, id);
      for (const pixel of [u * width, v * height]) {
        assert.ok(Math.abs(pixel - Math.round(pixel)) < 1e-8, id);
      }
      points.add(`${u},${v}`);
    }
    assert.equal(points.size, focus.length, id);
  }
});

test("Other destinations never inherit a galaxy guide", () => {
  for (const id of [
    "earth",
    "moon",
    "sol",
    "m87-star",
    "__proto__",
    "constructor",
    undefined,
  ]) {
    assert.equal(galaxyGuide(id), null);
  }
});
