import { homePose } from "./orientation.js";
import {
  bodyFrame,
  orbitalFrame,
  dot,
  moonOrbits,
  spinYaw,
} from "./planet-frames.js";
export { spinYaw };

const TAU = 2 * Math.PI;
const { cos, sin, atan2, hypot } = Math;

// The shader uses a camera basis consisting of the equator, the projected
// meridian and the pole. Use that same basis for paths, markers and picking.
// World coordinates are right-handed. Screen y increases toward the bottom.
function camera({ yaw, lat, roll }) {
  const a = cos(yaw),
    b = sin(yaw),
    c = cos(lat),
    d = sin(lat),
    u = cos(roll),
    v = sin(roll);
  return ({ x, y, z }) => {
    const east = x * a + y * b,
      toward = x * b - y * a,
      north = z * c - toward * d;
    return {
      x: east * u - north * v,
      y: -east * v - north * u,
      depth: toward * c + z * d,
    };
  };
}
export function viewVector(pose, point) {
  return camera(pose)(point);
}

// Compose a planet's inspection angle with a camera change in the system.
// No time-dependent axial spin belongs in this matrix.
export function planetPose(id, pose, initial) {
  return reorient(homePose(id), pose, initial);
}
export function reorient(reference, pose, initial) {
  const project = camera(pose),
    base = camera(initial),
    obj = camera(reference);
  const xAxis = base({ x: 1, y: 0, z: 0 }),
    yAxis = base({ x: 0, y: 1, z: 0 }),
    zAxis = base({ x: 0, y: 0, z: 1 });
  function rotate(v) {
    const f = (p) => v.x * p.x + v.y * p.y + v.depth * p.depth;
    return project({ x: f(xAxis), y: f(yAxis), z: f(zAxis) });
  }
  const pole = rotate(obj({ x: 0, y: 0, z: 1 })),
    east = rotate(obj({ x: 1, y: 0, z: 0 }));
  return poseFromAxes(pole, east);
}

function poseFromAxes(pole, east) {
  const lat = atan2(pole.depth, hypot(pole.x, pole.y)),
    roll = atan2(-pole.x, -pole.y);
  return {
    lat,
    roll,
    yaw: atan2(
      sin(lat) * (sin(roll) * east.x + cos(roll) * east.y) +
        cos(lat) * east.depth,
      cos(roll) * east.x - sin(roll) * east.y,
    ),
  };
}

// The columns of a body's orthonormal basis are its local axes expressed
// in ecliptic coordinates. Its transpose converts ecliptic vectors to local.
function local(frame, v) {
  return { x: dot(frame.x, v), y: dot(frame.y, v), z: dot(frame.z, v) };
}
const north = { x: 0, y: 0, z: 1 };
const east = { x: 1, y: 0, z: 0 };

// The same physical pole projects onto both the system and close-up view.
// Unknown spin axes retain the catalogue's illustrative inspection angles.
export function bodyPose(id, pose, initial, epochMs = Date.now()) {
  const frame = bodyFrame(id, epochMs);
  if (!frame) return planetPose(id, pose, initial);
  const project = camera(pose);
  return poseFromAxes(project(frame.z), project(frame.x));
}
export function systemFromBody(id, pose, initial, epochMs = Date.now()) {
  const frame = bodyFrame(id, epochMs);
  if (!frame) return reorient(initial, pose, homePose(id));
  const project = camera(pose);
  return poseFromAxes(
    project(local(frame, north)),
    project(local(frame, east)),
  );
}
export function hostFromMoon(id, pose, epochMs = Date.now()) {
  const moon = moonOrbits.get(id);
  if (!moon) return null;
  const system = systemFromBody(id, pose, null, epochMs);
  return bodyPose(moon.parent, system, null, epochMs);
}

// All three directions are unit vectors before screen foreshortening.
// pole is cartographic north. Obliquity compares the physical spin vector
// to the orbit normal. For the Sun the reference is Earth's ecliptic.
export function orbitalGuide(id, pose, epochMs = Date.now()) {
  const frame = bodyFrame(id, epochMs);
  if (!frame) return null;
  const { normal, tangent } = orbitalFrame(id, epochMs);
  const project = camera(pose);
  const retrograde = spinYaw(id, 1) > 0;
  const cosine = dot(frame.z, normal) * (retrograde ? -1 : 1);
  return {
    pole: project(north),
    normal: project(local(frame, normal)),
    tangent: tangent && project(local(frame, tangent)),
    obliquity: (Math.acos(Math.min(1, Math.max(-1, cosine))) * 360) / TAU,
    retrograde,
  };
}

// Default inspection views, not measured orientations of distant systems.
// Open up the densest families to make the inner planets easier to separate.
export function systemPose(system) {
  if (system.id === "sol") return { yaw: 0.42, lat: 0.61, roll: 0.09 };
  const p = system.planets,
    inner = p[0],
    outer = p[p.length - 1];
  const range = Math.log(outer.distanceAU / inner.distanceAU);
  return {
    yaw: (Math.log(inner.periodDays) * 1.35) % TAU,
    lat: 0.47 + Math.min(0.32, p.length * 0.044),
    roll: 0.26 * Math.sin(range * 3.5),
  };
}
export function systemCamera(system, pose, { x, y, r, inner = 0.158 }) {
  const project = camera(pose);
  const axes = system.planets.map((p) => p.distanceAU);
  const min = Math.min(...axes),
    max = Math.max(...axes);
  const ratio = Math.log(max / min) || 1;
  const scale = (axis) => {
    const logarithmic = Math.log(axis / min) / ratio;
    const linear = (axis - min) / (max - min || 1);
    const normalized =
      system.id === "sol" ? logarithmic : 0.38 * logarithmic + 0.62 * linear;
    return ((inner + (1 - inner) * normalized) * r) / axis;
  };
  const sizes = new Map(axes.map((axis) => [axis, scale(axis)]));
  return (point, axisAU) => {
    const p = project(point),
      k = sizes.get(axisAU) ?? scale(axisAU);
    return { x: x + p.x * k, y: y + p.y * k, depth: p.depth * k };
  };
}

// Compress each family's distances for inspection. One scale factor for
// all three coordinates preserves each trajectory's shape and orientation.
const limits = {
  earth: [1.54, 1.54],
  mars: [1.39, 1.95],
  jupiter: [1.89, 2.65],
  saturn: [2.4, 3.25],
  uranus: [2.52, 2.52],
  neptune: [3.05, 3.05],
};
const orbits = new Map();
for (const moon of moonOrbits.values()) {
  const { id, parent, axis, sizeKm } = moon;
  const [inner, outer] = limits[parent];
  const distances = [...moonOrbits.values()]
    .filter((s) => s.parent === parent)
    .map((s) => s.axis);
  const extent =
    inner === outer
      ? inner
      : inner +
        ((outer - inner) * Math.log(axis / Math.min(...distances))) /
          Math.log(Math.max(...distances) / Math.min(...distances));
  const frame = bodyFrame(parent);
  const toParent = (v) => {
    const p = local(frame, v);
    return { x: p.x * extent, y: p.y * extent, z: p.z * extent };
  };
  if (!orbits.has(parent)) orbits.set(parent, []);
  orbits.get(parent).push({
    id,
    position: (t) => toParent(moon.position(t)),
    size: id === "moon" ? 0.13 : 0.071 + 0.12 * Math.sqrt(sizeKm / 5300),
    // Retain one sampling tier per moon in the parent frame. Camera
    // rotations and time steps need only reproject the stored vertices.
    path(steps) {
      if (this.samples?.length !== steps + 1)
        this.samples = Array.from({ length: steps + 1 }, (_, j) =>
          toParent(moon.pointAtAnomaly((j * TAU) / steps)));
      return this.samples;
    },
  });
}

export function satelliteTracks(
  hostId,
  pose,
  { x, y, r },
  epochMs = Date.now(),
  steps = 96,
) {
  const group = orbits.get(hostId);
  if (!group) return [];
  const project = camera(pose);
  const system = systemFromBody(hostId, pose, null, epochMs);
  function screen(v) {
    const p = project(v);
    return { x: x + p.x * r, y: y + p.y * r, depth: p.depth * r };
  }
  return group.map((orbit) => ({
    id: orbit.id,
    ...screen(orbit.position(epochMs)),
    pose: bodyPose(orbit.id, system, null, epochMs),
    radius: Math.max(5.5, r * orbit.size),
    path: orbit.path(steps).map(screen),
  }));
}
