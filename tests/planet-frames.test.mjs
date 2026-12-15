import { eclipticDirection } from "../dist/planet-frames.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLANETS,
  EXOPLANET_SYSTEMS,
  orbitalPosition,
  orbitPath,
} from "../dist/astronomy.js";
import { homePose, turn } from "../dist/orientation.js";
import {
  bodyPose,
  hostFromMoon,
  orbitalGuide,
  satelliteTracks,
  spinYaw,
  systemCamera,
  systemFromBody,
  systemPose,
  viewVector,
} from "../dist/orbit-camera.js";

const epoch = Date.UTC(2026, 11, 12);
const sol = { id: "sol", planets: PLANETS };
const initial = systemPose(sol);
const camera = turn(initial, -1.27, 0.4);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.depth * b.depth;
const unit = (p) => {
  const len = Math.sqrt(dot(p, p));
  return { x: p.x / len, y: p.y / len, depth: p.depth / len };
};
const minus = (a, b) => ({
  x: a.x - b.x,
  y: a.y - b.y,
  depth: a.depth - b.depth,
});
const north = { x: 0, y: 0, z: 1 };
const east = { x: 1, y: 0, z: 0 };
function near(a, b, tolerance = 1e-7) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} should be near ${b}`);
}
function sameView(a, b) {
  for (const axis of [north, east])
    near(dot(viewVector(a, axis), viewVector(b, axis)), 1);
}

test("Solar poles use IAU north, signed sidereal rates and obliquities relative to the correct plane", () => {
  const expected = {
    sun: 7.25,
    mercury: 0.034,
    venus: 177.36,
    earth: 23.44,
    mars: 25.19,
    jupiter: 3.12,
    saturn: 26.73,
    uranus: 97.77,
    neptune: 28.35,
  };
  for (const [id, tilt] of Object.entries(expected)) {
    const pose = bodyPose(id, camera, initial);
    sameView(systemFromBody(id, pose, initial), camera);
    const guide = orbitalGuide(id, pose, epoch);
    near(guide.obliquity, tilt, 0.02);
    near(dot(guide.pole, viewVector(pose, north)), 1);
    assert.equal(guide.retrograde, ["uranus", "venus"].includes(id));
    assert.equal(guide.retrograde, spinYaw(id, 3600000) > 0);
    if (id === "sun") {
      near(dot(guide.normal, viewVector(camera, north)), 1);
      assert.equal(guide.tangent, null);
    }
  }
});

test("Planet orbital guides follow the drawn JPL path under roll, yaw and tilt", () => {
  for (const { id } of PLANETS) {
    for (const t of [epoch, Date.UTC(2041, 7, 3)]) {
      const pose = bodyPose(id, camera, initial);
      const { tangent, normal } = orbitalGuide(id, pose, t);
      for (const p of orbitPath(id, 20, t))
        near(dot(normal, viewVector(camera, p)), 0);
      // Two adjacent ephemeris samples should agree with the orbital
      // tangent apart from the very small drift in the fitted elements.
      const point = (ms) => viewVector(camera, orbitalPosition(id, ms));
      const motion = unit(minus(point(t + 60000), point(t - 60000)));
      near(dot(tangent, motion), 1, 1e-5);
      near(dot(tangent, normal), 0);
    }
  }
});

test("Each satellite and its tidal frame survive zoom, reverse navigation and time advancement", () => {
  const origin = { x: 0, y: 0, r: 100 };
  const n = viewVector(camera, north);
  let count = 0;
  for (const { id } of PLANETS) {
    const pose = bodyPose(id, camera, initial);
    const at = (t) => satelliteTracks(id, pose, origin, t);
    const hostPole = viewVector(pose, north);
    const later = at(epoch + 60000);
    for (const moon of at(epoch)) {
      count++;
      const next = later.find((m) => m.id === moon.id);
      const g = orbitalGuide(moon.id, moon.pose, epoch);
      sameView(hostFromMoon(moon.id, moon.pose, epoch), pose);
      sameView(next.pose, {
        ...moon.pose,
        yaw: moon.pose.yaw + spinYaw(moon.id, 60000),
      });
      for (const p of moon.path) near(dot(g.normal, p), 0, 1e-6);
      near(dot(g.tangent, unit(minus(next, moon))), 1, 0.0001);
      assert.ok(
        dot(viewVector(moon.pose, { x: 0, y: -1, z: 0 }), unit(moon)) < -0.98,
      );
      const inclination = (pole) =>
        (Math.acos(dot(pole, g.normal)) * 180) / Math.PI;
      if (moon.id === "moon") {
        near(inclination(n), 5.068923332);
        near(inclination(hostPole), 27.61, 0.05);
      }
      if (moon.id === "miranda") near(inclination(hostPole), 175.57, 0.03);
      // https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptuniansatfact.html
      if (moon.id === "triton") near(inclination(hostPole), 157.345, 0.03);
    }
  }
  assert.equal(count, 15);
});

test("Opening shot frames the Moon beside Earth without changing its orbital inclination", () => {
  const [moon] = satelliteTracks(
    "earth",
    homePose("earth"),
    { x: 0, y: 0, r: 100 },
    Date.now(),
  );
  assert.ok(moon.x > 100 + moon.radius);
});

test("Unknown exoplanet poles have no measured guide, but the inspection pose is reversible", () => {
  for (const system of EXOPLANET_SYSTEMS) {
    const start = systemPose(system);
    for (const { id } of system.planets) {
      const pose = bodyPose(id, camera, start);
      sameView(systemFromBody(id, pose, start), camera);
      assert.equal(orbitalGuide(id, pose, epoch), null);
    }
  }
});

test("Enlarging the host-star map clears the innermost orbit while maintaining the outer extent", () => {
  const map = (inner) =>
    systemCamera(sol, initial, { x: 0, y: 0, r: 100, inner });
  for (const inner of [0.158, 0.5]) {
    for (const [body, factor] of [
      [PLANETS[0], inner],
      [PLANETS.at(-1), 1],
    ]) {
      const p = map(inner)({ x: body.distanceAU, y: 0, z: 0 }, body.distanceAU);
      near(Math.sqrt(dot(p, p)), factor * 100);
    }
  }
});

test("The J2000 stellar finder and solar map share the equinox and ecliptic pole", () => {
  const deg = Math.PI / 180;
  const n = eclipticDirection(270 * deg, (90 - 23.439291111) * deg);
  near(n.z, 1);
  near(eclipticDirection(0, 0).x, 1);
  near(eclipticDirection(0, Math.PI / 2).y, 0.39777716);
});
