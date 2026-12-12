import { homePose } from "./orientation.js";
import { satellites } from "./small-bodies.js";

const TAU = 2 * Math.PI,
  DEG = Math.PI / 180,
  DAY = 86400000;
const start = Date.UTC(2026, 11, 12);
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
export function systemCamera(system, pose, { x, y, r }) {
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
    return ((0.158 + 0.842 * normalized) * r) / axis;
  };
  const sizes = new Map(axes.map((axis) => [axis, scale(axis)]));
  return (point, axisAU) => {
    const p = project(point),
      k = sizes.get(axisAU) ?? scale(axisAU);
    return { x: x + p.x * k, y: y + p.y * k, depth: p.depth * k };
  };
}

// JPL Horizons, JD 2461386.5 TDB, planet-centered, BODY EQUATOR.
// [e, inclination, ascending node, argument of periapsis, mean anomaly].
// Shape and phase at one epoch, propagated using the mean sidereal period.
// The horizontal zero of the inspection view is arbitrary. No perturbations,
// precession or light-time correction. These are not positional ephemerides.
// https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=301&CENTER=500@399&EPHEM_TYPE=ELEMENTS&REF_PLANE=B&TLIST=2461386.5
const elements = {
  moon: [0.0545547, 27.6146086, 263.1328829, 111.1735877, 187.6342808],
  phobos: [0.0147266, 0.5519444, 345.0008989, 4.6099917, 152.5031491],
  deimos: [0.000333, 1.8495796, 266.7447234, 181.7540169, 31.1567834],
  io: [0.0048526, 0.0269797, 33.1038832, 298.7295303, 4.6984022],
  europa: [0.0088908, 0.4565466, 223.9551654, 287.6584227, 182.2558988],
  ganymede: [0.002672, 0.137447, 1.2647941, 338.4310505, 82.793105],
  callisto: [0.007743, 0.2663785, 167.1308213, 202.9075258, 322.6298199],
  mimas: [0.018178, 1.577426, 56.6476456, 225.8232793, 114.4238451],
  enceladus: [0.0051443, 0.0099686, 179.1841248, 95.5902325, 63.0952193],
  dione: [0.0015781, 0.0296137, 191.3024737, 135.9695404, 150.7000637],
  rhea: [0.0013892, 0.3048499, 81.6986011, 139.0193409, 21.0559545],
  titan: [0.028686, 0.404728, 250.5651995, 327.4442556, 220.8748741],
  iapetus: [0.0279676, 15.8086827, 253.0825399, 349.7506071, 227.3134502],
  miranda: [0.0011707, 175.5745075, 84.4549649, 349.5259137, 102.0894357],
  triton: [0.0001093, 156.823457, 191.9832852, 100.670216, 195.3716595],
};
const orbits = new Map();
const limits = {
  earth: [1.54, 1.54],
  mars: [1.39, 1.95],
  jupiter: [1.89, 2.65],
  saturn: [2.4, 3.25],
  uranus: [2.52, 2.52],
  neptune: [3.05, 3.05],
};
const moon = {
  id: "moon",
  parent: "earth",
  sizeKm: 3475,
  axis: 384400,
  period: 27.32166,
};
for (const item of [moon, ...satellites]) {
  const { id, parent, period, axis, sizeKm } = item;
  const [e, inc, node, peri, mean] = elements[id];
  const [inner, outer] = limits[parent],
    family = satellites.filter((s) => s.parent === parent);
  const distances = family.map((s) => s.axis);
  const extent =
    inner === outer
      ? inner
      : inner +
        ((outer - inner) * Math.log(axis / Math.min(...distances))) /
          Math.log(Math.max(...distances) / Math.min(...distances));
  const i = inc * DEG,
    w = peri * DEG;
  // Orient the opening shot to put the Moon beside Earth even when the
  // two would be in conjunction from the default camera direction.
  const phase = (days) => mean * DEG + TAU * ((days / period) % 1);
  function anomaly(t) {
    let m = phase(t),
      a = m;
    for (let k = 0; k < 4; k++) a = m + e * sin(a);
    return a;
  }
  const a = anomaly(Math.floor((Date.now() - start) / DAY) + 0.5);
  const ascending =
    id === "moon"
      ? 0.72 - w - a
      : (node +
          ({ saturn: 52, jupiter: 90, mars: 25, uranus: 36, neptune: 68 }[
            parent
          ] || 0)) *
        DEG;
  function point(angle) {
    const px = extent * (cos(angle) - e),
      py = extent * Math.sqrt(1 - e * e) * sin(angle);
    const dx = px * cos(w) - py * sin(w),
      dy = py * cos(w) + px * sin(w);
    return {
      x: cos(ascending) * dx - sin(ascending) * cos(i) * dy,
      y: sin(ascending) * dx + cos(ascending) * cos(i) * dy,
      z: sin(i) * dy,
    };
  }
  if (!orbits.has(parent)) orbits.set(parent, []);
  orbits.get(parent).push({
    id,
    position: (t) => point(anomaly(t)),
    size: id === "moon" ? 0.13 : 0.071 + 0.12 * Math.sqrt(sizeKm / 5300),
    path: Array.from({ length: 97 }, (_, i) => point((i * TAU) / 96)),
  });
}
export function satelliteTracks(hostId, pose, { x, y, r }, epochMs) {
  const group = orbits.get(hostId);
  if (!group) return [];
  const project = camera(pose);
  function screen(v) {
    const p = project(v);
    return { x: x + p.x * r, y: y + p.y * r, depth: p.depth * r };
  }
  return group.map((orbit) => ({
    id: orbit.id,
    ...screen(orbit.position((epochMs - start) / DAY)),
    radius: Math.max(5.5, r * orbit.size),
    path: orbit.path.map(screen),
  }));
}
