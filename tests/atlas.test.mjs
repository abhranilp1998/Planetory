import test from "node:test";
import assert from "node:assert/strict";
import { figure, homePose, intersections, turn } from "../dist/orientation.js";
import { chartFor, pageCount, projectChart } from "../dist/sky-layout.js";
import { objects } from "../dist/cosmic-objects.js";
import { groups, notesFor, referencesFor } from "../dist/object-details.js";
import { EXOPLANET_SYSTEMS, exoplanetPosition } from "../dist/astronomy.js";
const close = (a, b) =>
  assert.ok(Math.abs(a - b) < 1e-8, a + " should equal " + b);

test("A drag changes the ring plane and a reverse drag restores the meridian, even past a pole", () => {
  for (const id of ["saturn", "neptune", "jupiter", "uranus"]) {
    const pose = homePose(id),
      pitch = turn(pose, 0.4, 1.49);
    assert.ok(Math.abs(pitch.roll - pose.roll) > 0.01);
    assert.ok(Math.abs(pitch.lat - pose.lat) > 0.01);
    const reverse = turn(turn(pitch, -0.4, 0), 0, -1.49);
    for (const k of ["yaw", "lat", "roll"]) {
      close(Math.sin(reverse[k]), Math.sin(pose[k]));
      close(Math.cos(reverse[k]), Math.cos(pose[k]));
    }
    assert.ok(figure(id).q > 0 && figure(id).outer > figure(id).inner);
    assert.match(notesFor(objects.get(id)), /equator/);
  }
});
test("Saturn obscures the far arc, and the foreground arc crosses the disk on the correct side", () => {
  const lat = 0.36,
    y = 1.7 * Math.sin(lat);
  const sample = (tilt, py) => intersections("saturn", tilt, 0, 0, py);
  assert.equal(sample(lat, -y).visible, true);
  assert.equal(sample(lat, y).visible, false);
  assert.equal(sample(-lat, -y).visible, false);
  assert.equal(sample(-lat, y).visible, true);
  assert.equal(sample(0, 1.7).visible, false);
  assert.equal(sample(Math.PI / 2, 1.7).visible, true);
  assert.equal(intersections("saturn", 0, Math.PI / 2, 0, 1.7).visible, true);
  assert.equal(intersections("saturn", 0, 0, 0, 0.94).surface, -Infinity);
  assert.equal(intersections("earth", 0, 0, 0, 0.94).surface > 0, true);
});
test("All map pages offer distinct, reachable targets at mobile and desktop sizes", () => {
  for (const [id, group] of [
    ["stars", "Stars"],
    ["worlds", "Planets"],
    ["moons", "Moons"],
    ["asteroids", "Asteroids"],
    ["black-holes", "Black holes"],
    ["galaxies", "Galaxies"],
    ["solar-neighborhood", "Systems"],
  ]) {
    assert.equal(chartFor(id).length, groups[group].length);
    for (const [w, h] of [
      [360, 667],
      [390, 844],
      [430, 932],
      [768, 1024],
      [1440, 900],
    ]) {
      const seen = new Set();
      for (let i = 0; i < pageCount(id); i++) {
        const page = projectChart(id, w, h, i);
        assert.ok(page.length && page.length <= 15);
        for (const p of page) {
          assert.ok(
            p.width > 0 &&
              p.x >= 20 &&
              p.x <= w - 20 &&
              p.y > 92 &&
              p.y < h - 120,
            p.id,
          );
          for (const b of page)
            if (b !== p)
              assert.ok(
                Math.hypot(p.x - b.x, p.y - b.y) > 42,
                p.id + " / " + b.id,
              );
          seen.add(p.id);
        }
      }
      assert.deepEqual(seen, new Set(groups[group]));
    }
  }
});
test("Transit reconstructions use positive measured parameters and preserve each orbital radius", () => {
  for (const s of EXOPLANET_SYSTEMS) {
    let prev = 0;
    for (const p of s.planets) {
      assert.ok(
        p.periodDays > prev &&
          p.radiusEarth > 0 &&
          p.transitJD > 2400000 &&
          p.distanceAU > 0,
        p.id,
      );
      prev = p.periodDays;
      assert.equal(objects.get(p.id).parent, s.id);
      for (const day of [0, 1, 365]) {
        const { x, y } = exoplanetPosition(
          p,
          Date.UTC(2026, 0, 1) + day * 86400000,
        );
        close(Math.hypot(x, y), p.distanceAU);
      }
    }
  }
});
test("Radio observations and HYG entries include attribution and measurement references", () => {
  for (const id of groups["Black holes"]) {
    const hole = objects.get(id);
    assert.ok(objects.get(hole.parent).children.includes(id));
    assert.ok(
      referencesFor(hole).some(([, url]) =>
        url.startsWith("https://arxiv.org/abs/"),
      ),
    );
    assert.match(notesFor(hole), /EHT Collaboration/);
  }
  const hip = groups.Stars.map((id) => objects.get(id)).filter((n) => n.hip);
  assert.equal(new Set(hip.map((n) => n.hip)).size, hip.length);
  for (const n of hip)
    assert.ok(referencesFor(n).some(([, url]) => url.includes("by-sa/4.0/")));
});

import { disks, projectStar } from "../dist/polar-sky.js";
test("The star chart projects catalog directions around each pole and fits both hemispheres", () => {
  const pair = disks(390, 844);
  const north = projectStar({ ra: 0, dec: 90, mag: 2 }, pair);
  close(north.x, pair[0].x);
  close(north.y, pair[0].y);
  const equator = projectStar({ ra: 6, dec: 0, mag: 4 }, pair);
  close(equator.x, pair[0].x + pair[0].radius);
  const all = projectChart("star-chart", 390, 844);
  assert.equal(all.length, 105);
  for (const id of ["pleiades", "hyades", "m13", "r136"])
    assert.ok(all.some((point) => point.id === id));
  for (const p of all) {
    const { ra, dec } = objects.get(p.id).coordinates;
    assert.ok(ra >= 0 && ra < 24 && Math.abs(dec) <= 90);
    const disk = pair[dec >= 0 ? 0 : 1];
    close(
      Math.hypot(p.x - disk.x, p.y - disk.y) / disk.radius,
      1 - Math.abs(dec) / 90,
    );
    assert.ok(p.separation > 0 && p.y > 120 && p.y < 650);
  }
});

test("landscape maps reserve their control column and keep at least 44px between targets", () => {
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [740, 360],
    [844, 390],
    [915, 412],
  ]) {
    for (const id of [
      "universe",
      "moons",
      "asteroids",
      "stars",
      "worlds",
      "galaxies",
      "solar-neighborhood",
      "fields",
      "local-group",
      "black-holes",
    ]) {
      for (let page = 0; page < pageCount(id); page++) {
        const points = projectChart(id, width, height, page);
        for (const p of points) {
          assert.ok(
            p.x > width * 0.35 + 21 &&
              p.x < width - 21 &&
              p.y > (width <= 730 ? 100 : 84) &&
              p.y < height - 72,
            p.id,
          );
          for (const other of points)
            if (p !== other)
              assert.ok(
                Math.hypot(p.x - other.x, p.y - other.y) > 44,
                p.id + " / " + other.id,
              );
        }
      }
    }
  }
});
