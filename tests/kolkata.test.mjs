import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  kolkata,
  locateKolkata,
  frameLandmark,
  foundation,
  presetAt,
} from "../dist/kolkata.js";
import { buildLandmark } from "../dist/kolkata-mesh.js";
import {
  grid,
  tilesFor,
  dataset,
  readTile,
  landingSite,
  sceneSummary,
  walker,
} from "../dist/street-data.js";
import { streetMesh, streetPose } from "../dist/street-mesh.js";

const asset = (file) =>
  readFileSync(new URL("../dist/assets/kolkata/" + file, import.meta.url));

function sample(place) {
  const city = dataset(place.point);
  const center = grid(place.point, 14);
  for (const tile of tilesFor(center, city.radius)) {
    if (place.model) assert.equal(tile.row, 7138);
    else assert.equal(tile.col, 12213);
    readTile(
      city,
      asset((place.model ? tile.col : tile.row) + ".pbf"),
      tile,
      center,
    );
  }
  const terrain = grid(place.point, 12);
  for (const tile of tilesFor(terrain, 1450)) {
    assert.equal(tile.row, 1784);
    assert.ok([3052, 3053].includes(tile.col));
    const png = asset(tile.col === 3052 ? "3052.png" : "elevation.png");
    assert.equal(png.readUInt32BE(16), 256);
    assert.equal(png.readUInt32BE(20), 256);
  }
  city.spacing = terrain.size / 256;
  city.elevation = () => 0;
  locateKolkata(city, place.point, grid);
  city.site = landingSite(city);
  frameLandmark(city);
  return city;
}

for (const place of kolkata.slice(1)) {
  test(
    place.name + " matches the map and frames the model at street level",
    () => {
      const city = sample(place);
      const ids = city.blocks
        .filter((b) => b.landmark)
        .map((b) => b.landmark.id);
      assert.deepEqual(ids.sort(), [36165294, 112025097, 112025100].sort());
      assert.equal(sceneSummary(city).landmark, 3);
      assert.equal(city.focus.model, place.model);
      const { site, focus } = city;
      let highest = -Infinity;
      buildLandmark(
        (v) => {
          assert.ok(v.every(Number.isFinite));
          highest = Math.max(highest, v[1]);
        },
        focus,
        0,
        -1,
      );
      assert.ok(Math.abs(highest - place.rise) < 0.01);
      for (const aspect of [0.48, 1.6]) {
        const { look, extent } = streetPose(site, 1.7, aspect);
        const alignment =
          (look[0] * (focus.x - site.x) + look[2] * (focus.z - site.z)) /
          site.landmark.distance;
        assert.ok(alignment > 0.94);
        assert.ok(extent[0] * site.landmark.distance > place.width / 2);
        assert.ok(
          streetPose(site, 1.7, aspect, Math.PI).look[2] * look[2] <= 0,
        );
      }
      const walk = walker(city);
      assert.equal(walk.step(site.yaw, 3), "");
      assert.ok(Math.abs(walk.offset - 3) < 0.01);
    },
  );
}

test("Bowbazar renders local shopfronts and signs without monument overrides", () => {
  const city = sample(kolkata[0]);
  assert.ok(city.bowbazar);
  assert.equal(city.focus, undefined);
  assert.ok(!city.blocks.some((b) => b.landmark));
  const { vertices, firstWall } = streetMesh(city);
  const types = new Set();
  for (let i = firstWall * 8 + 5; i < vertices.length; i += 8)
    types.add(vertices[i]);
  assert.ok(types.has(8) && types.has(9));
});

test("unrelated coordinates do not activate the Kolkata tour", () => {
  const target = [48.85785, 2.295];
  const city = dataset(target);
  locateKolkata(city, target, grid);
  assert.equal(presetAt(target), undefined);
  assert.ok(!city.bowbazar && !city.focus && !city.preset);
});

test("a rotated foundation keeps the entrance clear and preserves the surrounding slope", () => {
  const terrain = (x, z) => 10 + x / 4 + z / 10;
  const adjusted = foundation(terrain, {
    x: 0,
    z: 0,
    angle: Math.PI / 2,
    width: 76,
    depth: 34,
  });
  assert.equal(adjusted(16, -28), 10);
  assert.equal(adjusted(29, 0), 10 + 29 / 8);
  assert.equal(adjusted(40, 0), terrain(40, 0));
  assert.equal(adjusted(0, 80), terrain(0, 80));
});
