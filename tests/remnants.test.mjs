import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { objects, pathTo } from "../dist/cosmic-objects.js";
import { searchAtlas } from "../dist/atlas-search.js";
import { chartFor, projectChart } from "../dist/sky-layout.js";
import { supernovae } from "../dist/supernovae.js";
import { unpackRemnant, remnantAsset } from "../dist/remnant-view.js";
import { volumeCamera, volumePixels } from "../dist/volume-raster.js";
import { turn, homePose } from "../dist/orientation.js";
import { hasVolume, volumeNote } from "../dist/volumes.js";
test("Every remnant is accessible from the atlas and has a source, observation and usable 3D view", async () => {
  const list = objects.get("supernovae").children;
  assert.deepEqual(
    list,
    chartFor("supernovae").map((row) => row[0]),
  );
  assert.equal(list.length, 5);
  assert.equal(searchAtlas("", "Supernovae").length, 5);
  for (const query of ["SN 1572", "M1", "Cas A", "1987A"])
    assert.ok(searchAtlas(query, "Supernovae").length, query);
  for (const id of list) assert.ok(hasVolume(objects.get(id)));
  for (const n of supernovae) {
    assert.deepEqual(
      pathTo(n.id).map((n) => n.id),
      ["universe", "fields", "supernovae", n.id],
    );
    assert.match(n.source, /science.nasa.gov\/3d-resources/);
    assert.match(n.imageSource, /chandra.harvard.edu/);
    assert.match(volumeNote(n), /modeled/);
    for (const src of [n.thumb, n.image])
      assert.equal(
        readFileSync(new URL("../dist/" + src, import.meta.url)).toString(
          "ascii",
          8,
          12,
        ),
        "WEBP",
      );
    for (const preview of [false, true]) {
      const asset = remnantAsset(n.id, preview);
      const model = await asset.ready;
      assert.equal(asset.state, "ready", n.id);
      assert.equal(
        model.data.length,
        (7 * (["tycho", "cassiopeia-a"].includes(n.id) ? 262144 : 196608)) /
          (preview ? 16 : 1),
      );
      assert.ok(model.data.every(Number.isFinite));
      const projection = (angle) =>
        volumePixels(
          model,
          volumeCamera(n.id, turn(homePose(n.id), angle, angle * 0.4)),
          164,
          new Uint8ClampedArray(164 ** 2 * 4),
        );
      const a = projection(0);
      for (const angle of [0, 0.87, 1.7]) {
        const b = projection(angle);
        let lit = 0,
          changed = 0;
        for (let i = 3; i < b.length; i += 4) {
          if (b[i] > 66) lit++;
          if (Math.abs(a[i] - b[i]) > 40) changed++;
        }
        assert.ok(lit > 480, n.id + " underexposed " + lit);
        if (angle) assert.ok(changed > 300, n.id + " frozen " + changed);
      }
    }
  }
  assert.throws(() => unpackRemnant("tycho", ["AAAA"]));
  assert.throws(() => remnantAsset("../test"));
});
test("Telescope and Supernovae targets have separate centers across mobile orientations", () => {
  for (const [w, h] of [
    [320, 640],
    [390, 844],
    [844, 390],
    [1024, 768],
    [1440, 900],
  ]) {
    for (const map of ["fields", "supernovae"]) {
      const points = projectChart(map, w, h);
      for (const p of points) {
        assert.ok(p.x > 25 && p.x < w - 25 && p.y > 80 && p.y < h - 90);
        for (const q of points)
          if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 48);
      }
    }
  }
});

import { phaseAt, sideViews } from "../dist/blast.js";
import { orientation } from "../dist/volume-lensing.js";
import { zoomLimit } from "../dist/close-view.js";

test("The playback separates Type Ia and collapse and names the actual structure at each endpoint", () => {
  const ends = new Set();
  for (const id of objects.get("supernovae").children) {
    assert.deepEqual(
      [0, 0.25, 0.48, 0.7, 1].map((t) => phaseAt(id, t)[0]),
      [1, 2, 3, 4, 5],
    );
    assert.match(
      phaseAt(id, 0.25)[1],
      id === "tycho" ? /Thermonuclear/ : /Core collapse/,
    );
    ends.add(phaseAt(id, 1)[2]);
    if (id !== "veil") assert.equal(zoomLimit(objects.get(id)), 8);
  }
  assert.equal(ends.size, 5);
});
test("Disk presets look across the disk plane, six degrees above it", () => {
  for (const [id, pose] of Object.entries(sideViews)) {
    const m87 = id === "m87-star";
    const { normal } = orientation(
      volumeCamera(id, pose),
      m87 ? 1.31 : -0.24,
      ((m87 ? 17 : 49) * Math.PI) / 180,
    );
    assert.ok(Math.abs((Math.asin(normal[2]) * 180) / Math.PI - 6) < 0.1);
  }
});
