// All vectors here are right-handed, in J2000 mean ecliptic axes, as in
// astronomy.js. Poses in orbit-camera use an equator and a north pole.
// IAU north and the angular-velocity vector need not have the same sign.
import { orbitalPosition, orbitPath } from "./astronomy.js";
import { satellites } from "./small-bodies.js";

const { cos, sin, hypot, sqrt, atan2, PI } = Math;
const DEG = PI / 180,
  TAU = 2 * PI,
  DAY = 86400000;
const epoch = Date.UTC(2026, 11, 12);
const epsilon = 23.439291111 * DEG;

// [ICRF pole RA, Dec, linear prime-meridian rate] in degrees, degrees/day.
// JPL NAIF PCK 11, evaluated at JD 2461386.5 TDB. For T Julian centuries
// from J2000, add the POLE polynomial to sum(NUT_PREC_RA * sin(theta))
// or sum(NUT_PREC_DEC * cos(theta)), using each system's NUT_PREC_ANGLES.
// Keep poles fixed at that epoch, matching the satellite elements below.
// https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc
// https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/pck.html
const attitudes = {
  sun: [286.13, 63.87, 14.1844],
  mercury: [281.001462, 61.41418, 6.1385108],
  venus: [272.76, 67.16, -1.4813688],
  earth: [-0.172715, 89.849919, 360.9856235],
  mars: [317.651987, 52.869766, 350.891982443],
  jupiter: [268.057646, 64.49666, 870.536],
  saturn: [40.5793, 83.535922, 810.7939024],
  uranus: [257.311, -15.175, -501.1600928],
  neptune: [299.504897, 42.961046, 541.1397757],
  moon: [272.428724, 67.81732, 13.17635815],
  phobos: [316.997218, 53.881989, 1128.84475928],
  deimos: [314.068154, 54.483976, 285.16188899],
  io: [268.076859, 64.473875, 203.4889538],
  europa: [267.300274, 64.823776, 101.3747235],
  ganymede: [268.06036, 64.361114, 50.3176081],
  callisto: [268.178607, 64.758076, 21.5710715],
  mimas: [52.527792, 82.780767, 381.994555],
  enceladus: [40.6503, 83.518922, 262.7318996],
  dione: [40.6503, 83.518922, 131.5349316],
  rhea: [43.307733, 83.437069, 79.6900478],
  titan: [39.4827, 83.4279, 22.5769768],
  iapetus: [317.095959, 74.722024, 4.5379572],
  miranda: [253.060563, -14.556399, -254.6906892],
  triton: [304.379135, 20.670045, -61.2572637],
};

// JPL Horizons, JD 2461386.5 TDB, planet-centered. EC, IN, OM, W, MA.
// All angles are degrees in the J2000 ecliptic, NOT relative to the planet's
// equator. Change COMMAND and CENTER for each satellite and primary pair.
// https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=301&CENTER=500@399&EPHEM_TYPE=ELEMENTS&REF_PLANE=ECLIPTIC&TLIST=2461386.5
// https://ssd.jpl.nasa.gov/horizons/manual.html
const elements = {
  moon: [0.054558255, 5.068923332, 321.92467034, 142.826555107, 187.633815378],
  phobos: [
    0.014726602, 25.700907901, 83.711199282, 307.679284147, 152.503156777,
  ],
  deimos: [0.000332986, 24.101426519, 81.651143726, 48.443072614, 31.158336327],
  io: [0.004852574, 2.232292562, 338.350671318, 351.712428368, 4.6984037],
  europa: [
    0.008890846, 2.060351462, 326.264817599, 183.570076578, 182.25589795,
  ],
  ganymede: [
    0.002672031, 2.344410664, 339.03606871, 358.889891241, 82.793240686,
  ],
  callisto: [
    0.007743012, 1.952410137, 336.763984153, 31.503019874, 322.629752548,
  ],
  mimas: [
    0.018177961, 29.566570007, 170.441508914, 241.694808373, 114.423859787,
  ],
  enceladus: [
    0.005144247, 28.044751453, 169.538111995, 234.789748631, 63.095293693,
  ],
  dione: [0.001578117, 28.0263186, 169.554497817, 287.272751548, 150.700328457],
  rhea: [0.001389219, 28.28048665, 169.952513203, 180.367727589, 21.05631889],
  titan: [
    0.028686088, 27.704610156, 169.081210251, 178.428890545, 220.874761844,
  ],
  iapetus: [
    0.027967892, 16.971228229, 138.872173115, 231.404046651, 227.312805473,
  ],
  miranda: [
    0.001170706, 97.736168829, 163.180617033, 79.411404233, 102.089435748,
  ],
  triton: [
    0.000109317, 129.122123959, 222.911394149, 108.226617892, 195.371659503,
  ],
};

const east = { x: 1, y: 0, z: 0 };
const north = { x: 0, y: 0, z: 1 };
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const mix = (a, u, b, v) => ({
  x: a.x * u + b.x * v,
  y: a.y * u + b.y * v,
  z: a.z * u + b.z * v,
});
const unit = (p) => {
  const d = hypot(p.x, p.y, p.z);
  return { x: p.x / d, y: p.y / d, z: p.z / d };
};
// Right ascension and declination are in radians, J2000 equatorial.
export function eclipticDirection(ra, dec) {
  const x = cos(ra) * cos(dec),
    y = sin(ra) * cos(dec),
    z = sin(dec);
  return {
    x,
    y: y * cos(epsilon) + z * sin(epsilon),
    z: z * cos(epsilon) - y * sin(epsilon),
  };
}
function aboutPole({ x, y, z }, angle) {
  const a = cos(angle),
    b = sin(angle);
  return { x: mix(x, a, y, b), y: mix(y, a, x, -b), z };
}

export const moonOrbits = new Map();
for (const item of [
  { id: "moon", parent: "earth", sizeKm: 3475, axis: 384400, period: 27.32166 },
  ...satellites,
]) {
  const [e, i, node, w, mean] = elements[item.id];
  const u = { x: cos(node * DEG), y: sin(node * DEG), z: 0 };
  const v = {
    x: -u.y * cos(i * DEG),
    y: u.x * cos(i * DEG),
    z: sin(i * DEG),
  };
  const a = mix(u, cos(w * DEG), v, sin(w * DEG));
  const b = mix(v, cos(w * DEG), u, -sin(w * DEG));
  const minor = sqrt(1 - e * e);
  const point = (E) => mix(a, cos(E) - e, b, minor * sin(E));
  const angle = (t) => {
    const m = mean * DEG + TAU * (((t - epoch) / DAY / item.period) % 1);
    let E = m;
    for (let k = 0; k < 5; k++) E = m + e * sin(E);
    return E;
  };
  moonOrbits.set(item.id, {
    ...item,
    normal: cross(a, b),
    meanDirection: mix(a, cos(mean * DEG), b, sin(mean * DEG)),
    position: (t) => point(angle(t)),
    tangent(t) {
      const E = angle(t);
      return unit(mix(a, -sin(E), b, minor * cos(E)));
    },
    path: Array.from({ length: 97 }, (_, j) => point((j * TAU) / 96)),
  });
}

// The shader's yaw is the observer's longitude. An eastward spin of the
// model reduces that longitude; Venus and Uranus have negative IAU rates.
// Use the same mean periods for synchronous moons as their orbit propagation.
export function spinYaw(id, elapsedMs) {
  const rate = attitudes[id]?.[2];
  if (!rate) return 0;
  const period = moonOrbits.get(id)?.period ?? 360 / Math.abs(rate);
  return -Math.sign(rate) * TAU * ((elapsedMs / DAY / period) % 1);
}

const frames = new Map();
for (const [id, [ra, dec]] of Object.entries(attitudes)) {
  const z = eclipticDirection(ra * DEG, dec * DEG);
  const moon = moonOrbits.get(id);
  let frame;
  if (moon) {
    // The model's reference meridian points along -y, toward the primary
    // on average. True anomaly can differ from mean longitude (libration).
    const x = unit(cross(moon.meanDirection, z));
    frame = { x, y: cross(z, x), z };
  } else {
    const y = unit(cross(z, east));
    frame = { x: cross(y, z), y, z };
  }
  if (id === "earth") {
    // Compose the opening shot once. Rotate the ENTIRE reference basis
    // around Earth's pole, never the Moon's node relative to the ecliptic.
    const p = moonOrbits.get("moon").position(Date.now());
    const heading = atan2(dot(p, frame.y), dot(p, frame.x));
    frame = aboutPole(frame, heading - 0.68);
  }
  frames.set(id, frame);
}

export function bodyFrame(id, t = Date.now()) {
  const frame = frames.get(id);
  return moonOrbits.has(id) ? aboutPole(frame, -spinYaw(id, t - epoch)) : frame;
}

export function orbitalFrame(id, t = Date.now()) {
  if (!frames.has(id)) return null;
  if (id === "sun") return { normal: north, tangent: null };
  const moon = moonOrbits.get(id);
  if (moon) return { normal: moon.normal, tangent: moon.tangent(t) };
  // Use the same JPL fit and date as the drawn ellipse. Four quarter points
  // give its centre and semiaxis vectors. The derivative wrt eccentric
  // anomaly is tangent even on the visibly non-circular orbit of Mercury.
  const [p, q, r, s] = orbitPath(id, 4, t);
  const a = mix(p, 0.5, r, -0.5),
    b = mix(q, 0.5, s, -0.5);
  const v = mix(orbitalPosition(id, t), 1, mix(p, 0.5, r, 0.5), -1);
  return {
    normal: unit(cross(a, b)),
    tangent: unit(mix(a, -dot(v, b) / dot(b, b), b, dot(v, a) / dot(a, a))),
  };
}
