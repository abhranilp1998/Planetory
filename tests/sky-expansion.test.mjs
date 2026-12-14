import test from "node:test";
import assert from "node:assert/strict";
import { borders, figures, labels } from "../dist/constellation-data.js";
import { skyArc, clipSkyEdge } from "../dist/constellations.js";
import {
  clusterHits,
  loadCluster,
  projectCluster,
} from "../dist/cluster-view.js";
import { objects, pathTo } from "../dist/cosmic-objects.js";
import { clusterIds } from "../dist/cluster-catalog.js";
import { chartFor, projectChart } from "../dist/sky-layout.js";
import { observe } from "../dist/observer.js";
import { turn } from "../dist/orientation.js";

test("Universe keeps every chapter visible and distinct in portrait and landscape", () => {
  const ids = chartFor("universe").map(([id]) => id);
  assert.ok(ids.includes("clusters"));
  for (const [w, h] of [
    [320, 568], [390, 844], [430, 932], [812, 390],
    [829, 953], [1024, 768], [1440, 900],
  ]) {
    const points = projectChart("universe", w, h);
    assert.deepEqual(points.map(({ id }) => id), ids);
    assert.equal(new Set(points.map(({ x, y }) => x + "/" + y)).size, ids.length);
    for (const { id, x, y, width, depth } of points) {
      assert.ok(x > 0 && x < w && y > 0 && y < h && width > 0 && depth > 0,
        `${id} at ${w}×${h}`);
    }
  }
});

test("The published constellations cover the sky with shared boundaries and distinct Serpens labels", () => {
  assert.equal(new Set(labels.map(([id]) => id)).size, 88);
  assert.equal(labels.filter(([id]) => id === "Ser").length, 2);
  assert.equal(new Set(figures.map(([id]) => id)).size, 86);
  assert.ok(figures.filter(([id]) => id === "Ori").length > 8);
  assert.ok(
    borders.every(
      (path) =>
        path.length >= 4 &&
        path.length % 2 === 0 &&
        path.every(Number.isFinite),
    ),
  );
  assert.equal(
    new Set(borders.map((path) => JSON.stringify(path))).size,
    borders.length,
  );
});

test("Great-circle lines cross RA zero by the short route and cut at an equator or horizon", () => {
  const curve = skyArc(356, -6, 4, 8);
  assert.ok(curve.every(([x]) => x > 0.97));
  const z = (p) => p[2];
  const edge = clipSkyEdge(curve[0], curve.at(-1), z);
  assert.ok(Math.abs(z(edge)) < 0.00004);
  const sky = observe(new Date("2026-12-13T16:00:00Z"), 22.57, 88.36);
  const { ra, dec } = objects.get("rigel").coordinates;
  const point = skyArc(ra * 15, dec, ra * 15, dec)[0];
  const horizontal = sky.horizontal(point);
  const rigel = sky.targets.find(({ id }) => id === "rigel");
  assert.ok(rigel);
  assert.ok(Math.abs(horizontal.altitude - rigel.altitude) < 1e-10);
  assert.ok(Math.abs(horizontal.azimuth - rigel.azimuth) < 1e-10);
});

test("The four clusters are reachable from both sky maps and preserve their sky projection when the camera faces Earth", async () => {
  const coords = { yaw: 0, lat: 0, roll: 0 };
  for (const id of clusterIds) {
    const node = objects.get(id),
      asset = loadCluster(id);
    const data = await asset.ready;
    assert.ok(data.points.length > 400, id);
    assert.ok(
      data.points.every(({ point }) => point.every(Number.isFinite)),
      id,
    );
    assert.ok(
      data.points.every(({ distance }) =>
        id === "m13" || id === "r136" ? distance === null : distance > 0,
      ),
    );
    assert.equal(pathTo(id).at(-1), node);
    const earth = projectCluster(coords, data, 0, 0, 2 * data.radius);
    for (const p of earth) {
      assert.ok(Math.abs(p.x - p.star.point[0]) < 1e-10, id);
      assert.ok(Math.abs(p.y + p.star.point[1]) < 1e-10, id);
    }
    const moved = projectCluster(
      turn(coords, 0.7, 0.46),
      data,
      0,
      0,
      2 * data.radius,
    );
    assert.notDeepEqual(
      moved.map((p) => [p.star.id, p.x, p.y]),
      earth.map((p) => [p.star.id, p.x, p.y]),
    );
    const first = moved[0];
    assert.equal(clusterHits(moved, first.x, first.y)[0], first.star);
    for (const map of ["star-chart", "night-sky"])
      assert.ok(objects.get(map).children.includes(id));
  }
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [915, 412],
    [1440, 900],
  ])
    assert.deepEqual(
      new Set(projectChart("clusters", w, h).map((p) => p.id)),
      new Set(clusterIds),
    );
});
