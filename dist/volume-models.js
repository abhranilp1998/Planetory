import { diskPoint, ringOrientation, southernWindRadius, tracedDisks, tracedRidges } from "./galaxy-morphology.js";
import { redshiftFields, redshiftPositions } from "./redshift-field.js";
// Distances within these illustrative volumes are compressed. Shapes follow
// the individual NASA, ESO, ESA and Webb references in galaxy-guide.js,
// fields.js and cosmic-objects.js. Particles represent stellar populations
// and gas, not individually cataloged stars or measured line-of-sight depths.
const { cos, sin, log, PI } = Math;
const tau = 2 * PI;
const gold = [1, 0.61, 0.27],
  cream = [1, 0.81, 0.6],
  ice = [0.26, 0.51, 1],
  blue = [0.15, 0.42, 1],
  pink = [1, 0.17, 0.3],
  lilac = [0.72, 0.57, 1],
  red = [1, 0.1, 0.044],
  aqua = [0.13, 0.88, 1],
  white = [0.86, 0.88, 1],
  ember = [1, 0.25, 0.072],
  old = [0.93, 0.58, 0.38],
  grey = [0.52, 0.6, 0.86];
export const volumeIds = new Set([
  "andromeda",
  "milky-way",
  "triangulum",
  "whirlpool",
  "bodes",
  "sculptor",
  "cigar",
  "pinwheel",
  "ngc-1300",
  "lmc",
  "sombrero",
  "centaurus-a",
  "m87",
  "cartwheel",
  "stephans-quintet",
  "ngc-206",
  "ngc-604",
  "tarantula",
  "galactic-center",
  "veil",
  "jades",
  "hudf",
  "smacs-0723",
]);

// A disk is built in its own physical frame, then oriented once in the
// starting view. During a drag, the camera operates on ALL frames together.
function frame(size, tilt, roll, origin = [0, 0, 0]) {
  const a = cos((tilt * PI) / 180),
    b = sin((tilt * PI) / 180),
    c = cos(roll),
    d = sin(roll);
  return (x, y, z) => {
    const v = y * a + z * b;
    return [
      origin[0] + size * (x * c - v * d),
      origin[1] + size * (x * d + v * c),
      origin[2] + size * (z * a - y * b),
    ];
  };
}
// A density divisor of 14 gives the chart miniatures roughly 1/14 of the
// full model's particle count. Large landmarks use independent random seeds.
export function makeVolume(id, density = 1) {
  if (!volumeIds.has(id)) return null;
  if (!Number.isFinite(density) || density < 1)
    throw new RangeError("Invalid density divisor");
  let s = 818;
  for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const seed = s;
  const layout = (j) => {
    s = (seed ^ Math.imul(j + 1, 0x85ebca6b)) >>> 0;
  };
  const r = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  const g = () => (r() + r() + r() + r() - 2) * 1.73;
  let i = 0,
    data = new Float32Array(7 * Math.ceil(201000 / density));
  const anchors = new Map();
  function emit(xyz, rgb, power, sparkle = 0.035) {
    if (i + 7 > data.length) {
      const next = new Float32Array(data.length + 7 * 32768);
      next.set(data);
      data = next;
    }
    const t = r();
    data[i++] = xyz[0];
    data[i++] = xyz[1];
    data[i++] = xyz[2];
    data[i++] = rgb[0] * power;
    data[i++] = rgb[1] * power;
    data[i++] = rgb[2] * power;
    data[i++] = power > 0 && t < sparkle ? 0.4 + r() ** 4 * 4.8 : 0;
  }
  const center = [0, 0, 0];
  function ball(f, xyz, radii, n, color, light, cusp = 0, sparkle = 0.02) {
    for (let j = 0; j < n / density; j++) {
      const k = cusp ? 0.025 + 0.975 * r() ** cusp : 1;
      emit(
        f(
          xyz[0] + g() * k * radii[0],
          xyz[1] + g() * k * radii[1],
          xyz[2] + g() * k * radii[2],
        ),
        color,
        light * (0.32 + r() * 1.36),
        sparkle,
      );
    }
  }
  // A bright core grades into old bulge stars and a faint extended halo.
  function bulge(f, radius, level = 1, color = gold) {
    ball(
      f,
      center,
      [radius, radius * 0.84, radius * 0.73],
      16500,
      color,
      level,
      0.75,
    );
    ball(
      f,
      center,
      [radius * 0.25, radius * 0.23, radius * 0.2],
      2900,
      cream,
      level,
      1.4,
      0.008,
    );
  }
  function disk(f, n, light, color = grey, height = 0.026, extent = 1) {
    for (let j = 0; j < n / density; j++) {
      const u = r() * tau,
        t = (r() + r()) * 0.5,
        a = extent * t;
      emit(
        f(a * cos(u), a * sin(u), g() * (height + 0.012 * a)),
        r() < 0.22 ? cream : color,
        light * (1.12 - t) * (0.25 + r() * 1.5),
      );
    }
  }
  function nursery(f, x, y, z, radius, n, color = pink, power = 1) {
    ball(
      f,
      [x, y, z],
      [radius, radius, radius * 0.63],
      n,
      color,
      power,
      0.73,
      0.19,
    );
  }
  function jet(f, length, spread, color, light = 1, both = true) {
    for (let strand = 0; strand < 72; strand++) {
      const angle = r() * tau,
        w = 0.32 + r() * 0.66,
        phase = r() * tau;
      const dir = both && strand % 2 ? -1 : 1;
      const stop = length * (0.49 + r() * 0.55);
      for (let j = 0; j < 408 / density; j++) {
        const h = r(),
          h2 = h * stop;
        const rad =
          (0.13 + h2 * 0.75) *
          spread *
          (w + g() * 0.043 + 0.038 * sin(13 * h2 + phase));
        const u = angle + 0.77 * h2 + 0.05 * sin(h2 * 5 + phase);
        const l = 0.51 + 0.49 * sin(h2 * 28 + phase * 0.32);
        emit(
          f(rad * cos(u) + h2 * 0.023 * sin(8 * h2), rad * sin(u), dir * h2),
          color,
          light * (0.46 + l) * (1 - h * 0.89),
          0.007,
        );
      }
    }
  }
  function companion(f, light, color, n = 8700) {
    ball(f, center, [0.54, 0.34, 0.36], n, color, light, 0.85);
    ball(f, center, [0.13, 0.11, 0.1], n * 0.14, cream, light, 1.5);
  }
  // Only the Milky Way uses an illustrative logarithmic centerline.
  function milkyWayArms(f) {
    const start = 0.30, count = 4, spread = 0.044, power = 1.12;
    function path(j, t) {
      const a = start + (1 - start) * t;
      const phase = t * 4 + j * 2.1;
      const wave =
        sin(phase * 3) * 0.042 +
        sin(phase * 5) * 0.018 +
        sin(t * 71 + j) * 0.007;
      const theta =
        (j * tau) / count + 3.56 * log(a / start) + wave;
      return [a * (1 + 0.052 * sin(phase)), theta];
    }
    for (let j = 0; j < count; j++) {
      // Spitzer's two major stellar arms are separated by weaker gas
      // segments. Keep both bright arms attached to the ends of the bar.
      const minor = j % 2;
      for (let k = 0; k < 58000 / count / density; k++) {
        const t = r(),
          [a, phi] = path(j, t),
          dust = k % 4 === 0;
        const u = phi + g() * spread * 0.35;
        const rad =
          a + (dust ? -0.05 : 0) + g() * spread * (dust ? 0.46 : 1) * (0.5 + a);
        const scatter = 0.3 + 1.15 * r() + 0.29 * cos(t * 72 + j * 3);
        const col = r() < 0.25 ? white : ice;
        const falloff =
          Math.min(1, (1.02 - t) * 5);
        emit(
          f(rad * cos(u), rad * sin(u), g() * (dust ? 0.011 : 0.02)),
          col,
          (dust ? -1.68 : power * scatter) * falloff * (minor ? 0.22 : 1),
        );
      }
      for (let k = 0; k < 360 / count; k++) {
        layout(k * 8 + j);
        const t = r() * 0.96,
          [a, phi] = path(j, t);
        const rad = a + g() * spread,
          size = 0.006 + 0.032 * r() ** 3;
        nursery(
          f,
          rad * cos(phi),
          rad * sin(phi),
          g() * 0.02,
          size,
          18 + r() * 90,
          k % 5 === 0 ? pink : ice,
          power * (minor ? 0.34 : 0.71),
        );
      }
    }
  }
  function spiralTraces(f, spec) {
    const paths = tracedRidges(spec);
    const bodes = id === "bodes", m51 = id === "whirlpool";
    const vista = id === "sculptor", uv = id === "triangulum";
    const stars = vista ? old : uv ? blue : bodes ? grey : ice;
    const width = m51 ? 0.042 : bodes ? 0.05 : 0.045;
    for (const [j, path] of paths.entries()) {
      const strength = vista ? 0.45 : uv ? (j < 7 ? 1.64 : 0.96)
        : bodes ? 0.51 : j > 2 ? 0.69 : 1.38;
      for (let k = 0; k < 59000 / paths.length / density; k++) {
        const t = r(), [x, y] = path[Math.floor(t * path.length)];
        const dust = k % (uv ? 8 : 3) === 0;
        const band = dust ? width * 0.35 : uv ? 0.066 : width;
        const curl = 0.01 * sin(t * 82 + j) + 0.006 * sin(t * 177);
        const radial = 1 + (curl - (dust ? width : 0)) / Math.hypot(x, y);
        const fade = Math.min(1, (1 - t) * 6);
        // In M51 a thin dark lane continues over NGC 5195. Do not
        // construct a luminous tube tying the two nuclei together.
        const bridge = m51 && j === 1 && t > 0.82;
        const emission = strength * (0.36 + r() + 0.23 * sin(84 * t));
        emit(
          f(x * radial + g() * band, y * radial + g() * band, g() * (dust ? 0.009 : 0.018)),
          r() < 0.23 ? white : stars,
          dust ? (bridge ? -3.5 : vista ? -1.28 : -1.91) : emission * fade * (bridge ? 0.17 : 1),
        );
      }
      // Use the same seeds for the cluster pattern in previews and close-ups.
      for (let k = 0; k < 305 / paths.length; k++) {
        layout(j + 8 * k);
        const t = r(), [x, y] = path[Math.floor(t * path.length)];
        if (m51 && j === 1 && t > 0.82) continue;
        nursery(f, x + g() * width, y + g() * width, g() * 0.017,
          0.006 + 0.022 * r() ** 2, 25 + r() * 75,
          k % 5 === 0 ? (vista ? ember : pink) : stars, strength * 0.61);
      }
    }
    for (const pixel of spec.knots) {
      const [x, y] = diskPoint(spec, pixel);
      nursery(f, x, y, 0, 0.026, 445, vista ? cream : m51 ? pink : ice, vista ? 0.46 : 1.35);
    }
  }
  // Andromeda's inclination and the approximate 5, 10 and 15 kpc rings.
  // https://academic.oup.com/mnras/article/480/3/3052/5060786
  // https://science.nasa.gov/svs/andromeda-galaxy-in-visible-and-infrared/
  if (id === "andromeda") {
    const f = frame(0.488, 77, -0.57);
    disk(f, 40500, 1.11, old, 0.036, 1.04);
    bulge(f, 0.174, 1.19);
    ball(f, center, [0.31, 0.31, 0.25], 9500, old, 0.32);
    // Interrupted, slightly off-center rings, with the outer disk warped.
    for (const [j, base] of [0.29, 0.56, 0.82].entries()) {
      const ring = (u, dr = 0) => {
        const a =
          base +
          dr +
          0.037 * sin(2 * u + j) +
          0.014 * cos(5 * u) +
          0.008 * sin(21 * u + 0.5 * j);
        return [
          a * cos(u) + 0.034,
          a * sin(u) - 0.025,
          a * a * a * 0.075 * sin(u + 0.27),
        ];
      };
      for (let k = 0; k < 24400 / density; k++) {
        const u = r() * tau,
          dust = k % 3 === 0;
        const p = ring(u, (dust ? -0.048 : 0) + g() * (dust ? 0.016 : 0.034));
        p[2] += g() * (dust ? 0.009 : 0.017);
        const knot = 0.95 + 0.23 * cos(u * 13 + j) + 0.26 * sin(u * 7);
        const l = [0.39, 1.09, 0.66][j] * knot;
        emit(f(...p), r() < 0.33 ? white : ice, dust ? -2.25 : l);
      }
      for (let k = 0; k < 103; k++) {
        layout(k * 8 + j);
        const point = ring(r() * tau, g() * 0.032);
        nursery(
          f,
          ...point,
          0.007 + r() * 0.015,
          26 + r() * 72,
          k % 7 === 0 ? pink : blue,
          j === 1 ? 1.4 : 0.81,
        );
      }
      if (j === 1) {
        const p = ring(-0.84);
        anchors.set("ngc-206", f(...p));
        nursery(f, ...p, 0.027, 990, ice, 1.6);
      }
    }
    // Simplified knots from Chemin et al. (2009), §5.1. The neutral
    // hydrogen extends past the optical rings and bends into a different plane.
    const hydrogen = [
      [19, 74.3, 37.7],
      [27, 74, 38],
      [32.5, 61, 29],
      [34, 77, 37.7],
      [38, 80, 37.7],
    ];
    for (let j = 1; j < hydrogen.length; j++) {
      const a = hydrogen[j - 1],
        b = hydrogen[j];
      for (let k = 0; k < 5300 / density; k++) {
        const t = r(),
          angle = r() * tau;
        const [radius, tilt, pa] = a.map((v, i) => v + (b[i] - v) * t);
        // Compress the radius beyond the optical disk to keep both visible.
        const scale = 0.44 + (radius - 19) * 0.0034;
        const f = frame(scale, tilt, -0.57 + ((pa - 37.7) * PI) / 180);
        emit(
          f(cos(angle), sin(angle), g() * 0.016),
          aqua,
          0.18 + 0.19 * (1 - t),
          0.002,
        );
      }
    }
    companion(frame(0.067, 19, -0.79, [0.17, 0.187, 0.092]), 0.54, cream);
    companion(frame(0.034, 11, 0.27, [-0.137, -0.044, -0.12]), 0.34, old, 3800);
  } else if (id === "centaurus-a") {
    const host = frame(0.46, 73, 0.57);
    ball(host, center, [0.36, 0.36, 0.31], 86000, cream, 1.33, 0.49);
    bulge(host, 0.123, 0.61);
    // Quillen et al. table 1 gives the major-axis angle counterclockwise
    // from north. Our +x is right and +y is up. At i > 90° the northern
    // edge is nearer. Use only the fitted range; the halo stays independent.
    for (let j = 0; j < 480; j++) {
      const radius = 9 + 141 * (j + 0.5) / 480;
      const [tilt, pa] = ringOrientation(radius);
      const ring = frame(0.32 * radius / 150, tilt, (pa - 90) * PI / 180);
      for (let k = 0; k < 132 / density; k++) {
        const u = r() * tau, a = 1 + g() * 0.014;
        const dust = k % 5 !== 0;
        const power = 0.64 + 0.35 * cos(11 * u + radius * 0.11) + 0.33 * r();
        emit(
          ring(a * cos(u), a * sin(u), g() * 0.046),
          j % 6 ? ice : pink, power * (dust ? -5.3 : 0.93),
        );
      }
    }
    jet(host, 1.09, 0.092, ice, 0.19);
  } else if (id === "sombrero") {
    const f = frame(0.46, 84, -0.1);
    ball(f, center, [0.255, 0.255, 0.232], 59000, cream, 1.65, 0.47);
    bulge(f, 0.13, 0.55);
    disk(f, 31000, 0.87, old, 0.017);
    for (let j = 0; j < 56000 / density; j++) {
      const u = r() * tau, a = 0.79 + g() * 0.084;
      emit(f(a * cos(u), a * sin(u), g() * 0.018), old, j % 4 ? -3.1 : 0.72);
    }
  } else if (id === "m87") {
    const f = frame(0.46, 39, -1.173);
    ball(f, center, [0.37, 0.36, 0.34], 89000, old, 1.42, 0.64);
    bulge(f, 0.16, 0.41, cream);
    jet(f, 1.14, 0.065, aqua, 0.54, false);
    anchors.set("m87-star", center);
  } else if (id === "cartwheel") {
    const f = frame(0.325, 42, 0.96, [0.092, -0.014, 0]);
    disk(f, 20200, 0.63, lilac, 0.046);
    bulge(f, 0.131, 0.43);
    for (let j = 0; j < 39200 / density; j++) {
      const u = r() * tau,
        a = (j % 5 === 0 ? 0.225 : 1) + g() * 0.036 + 0.018 * sin(u * 7);
      emit(
        f(a * cos(u), a * sin(u), g() * 0.028),
        j % 5 === 0 ? gold : r() < 0.4 ? red : blue,
        1.18,
      );
    }
    for (let j = 0; j < 28; j++) {
      layout(j);
      const angle = (j * tau) / 28 + g() * 0.105;
      const bend = 0.2 + g() * 0.17;
      const reach = 0.46 + 0.33 * r();
      for (let k = 0; k < 798 / density; k++) {
        const a = 0.99 - r() * reach,
          u = angle + bend * (1 - a) + g() * 0.033;
        emit(f(a * cos(u), a * sin(u), g() * 0.026), red, 0.87);
      }
      nursery(
        f,
        cos(angle),
        sin(angle),
        0,
        0.025 + 0.046 * r(),
        110 + r() * 650,
        j % 3 ? ice : ember,
        1.63,
      );
    }
    companion(frame(0.11, 10, 1.2, [-0.274, 0.196, -0.176]), 0.93, cream);
    companion(frame(0.085, 7, -0.4, [-0.34, 0.057, 0.109]), 0.71, ice);
  } else if (id === "stephans-quintet") {
    // NGC 7320 (the bluer foreground disk) is well in front of the others.
    const members = [
      [-0.15, 0.054, 0.291, 0.128, 52, -0.38, ice],
      [0.087, 0.203, -0.21, 0.153, 49, -0.87, gold],
      [0.052, -0.018, -0.057, 0.09, 39, 0.72, cream],
      [0.075, -0.067, -0.165, 0.092, 39, -1.1, old],
    ];
    for (const [x, y, z, size, tilt, roll, color] of members) {
      const f = frame(size, tilt, roll, [x, y, z]);
      disk(f, 12000, 1.56, color, 0.082);
      companion(f, 0.88, color, 5800);
      for (let j = 0; j < 58; j++) {
        const a = r() * 0.87,
          u = 5 * a + (j % 2) * PI;
        nursery(
          f,
          a * cos(u),
          a * sin(u),
          0,
          0.072,
          36,
          color === ice ? ice : gold,
          0.78,
        );
      }
    }
    // NGC 7317 is an elliptical, without a spiral disk.
    companion(frame(0.076, 38, -0.63, [-0.015, -0.301, -0.11]), 1.73, cream, 13700);
    for (let j = 0; j < 32000 / density; j++) {
      const a = r(),
        tail = j % 3 === 0;
      emit(
        tail
          ? [
              0.066 - 0.316 * a,
              0.22 + 0.125 * a * a - 0.07 * sin(4 * a) + g() * 0.019,
              -0.21 + 0.178 * a + g() * 0.01,
            ]
          : [
              0.128 + 0.065 * sin(a * 4.4) + g() * 0.018,
              -0.13 + 0.289 * a,
              -0.108 + g() * 0.025,
            ],
        tail ? grey : r() < 0.6 ? red : gold,
        (tail ? 0.38 : 0.43) * (1 - a * a),
      );
    }
  } else if (id === "lmc") {
    const f = frame(0.417, 32, 0.19);
    ball(f, center, [0.393, 0.305, 0.115], 51000, grey, 1.17);
    ball(f, [-0.061, -0.102, 0], [0.396, 0.085, 0.067], 21000, cream, 1.22);
    for (let j = 0; j < 169; j++) {
      layout(j);
      const u = r() * tau,
        a = 0.46 + g() * 0.22;
      nursery(
        f,
        a * cos(u),
        a * sin(u),
        g() * 0.114,
        0.016 + r() * 0.073,
        110 + r() * 415,
        j % 4 ? ice : pink,
        1.23,
      );
    }
    const point = [-0.486, 0.32, 0.092];
    nursery(f, ...point, 0.104, 12000, pink, 1.2);
    nursery(f, ...point, 0.043, 1900, ice, 1.1);
    anchors.set("tarantula", f(...point));
  } else if (id === "cigar") {
    const f = frame(0.459, 79, 0.463);
    disk(f, 42900, 2.15, ice, 0.092);
    ball(f, center, [0.24, 0.24, 0.052], 26300, cream, 1.68);
    disk(f, 31000, -3, old, 0.062, 0.75);
    // Broken foreground lanes across the starburst core.
    for (let j = 0; j < 76; j++) {
      layout(j + 300);
      const x = g() * 0.31, y = -0.16 + g() * 0.22, phase = r() * tau;
      for (let k = 0; k < 124 / density; k++) {
        const t = 2 * r() - 1;
        const z = 0.047 * sin(phase + t * 2) + 0.015 * sin(phase + t * 7);
        emit(f(x + t * 0.16, y + g() * 0.04, z + g() * 0.014), old, -4.2 * (1 - t * t));
      }
    }
    // M82's starburst wind. Short rippled arcs occupy patches of a
    // hollow shell rather than radiating from a point like a nuclear jet.
    // Only the southern shell uses the Shopbell & Bland-Hawthorn profile.
    // Magnify the lobes relative to the disk to make the filaments visible.
    for (let j = 0; j < 238; j++) {
      layout(j);
      const south = j % 2 === 0;
      const mid = 0.09 + r() * 0.84, az = r() * tau, phase = r() * tau;
      const width = 0.19 + 0.84 * r(), slope = g() * 0.117;
      const shell = 1 + g() * 0.134, light = 0.25 + 1.72 * r() ** 2;
      for (let k = 0; k < 133 / density; k++) {
        const t = r() * 2 - 1;
        const h = mid + slope * t + 0.039 * sin(5 * t + phase) + g() * 0.016;
        if (h < 0 || h > 1) continue;
        const a = az + t * width + 0.058 * sin(9 * t + phase);
        const radius = south ? southernWindRadius(h * 800) / 800 : 0.18 + h * 0.26;
        const edge = radius * (shell + 0.068 * sin(4 * a + phase) + g() * 0.037);
        const fade = Math.min(1, (1 - h) * 3.2) * (0.84 + 0.32 * sin(3 * a + 5 * h));
        const x = edge * cos(a) - (south ? 0.083 : 0.022) * h;
        emit(
          f(x * 0.80, edge * sin(a) * 0.80, h * (south ? -0.80 : 0.84)),
          south ? pink : red,
          light * (1 - t * t) * fade * (south ? 1.28 : 0.97),
          0.001,
        );
      }
    }
  } else if (redshiftFields[id]) {
    // The point centers are measured in angle and redshift. Surrounding
    // particles only soften the display marker, they describe no galaxy
    // structure. A warm gold band identifies the foreground SMACS cluster.
    for (const [j, p] of redshiftPositions(id).entries()) {
      layout(j);
      const color =
        id === "smacs-0723" && Math.abs(p.z - 0.39) < 0.013
          ? gold
          : p.z < 1
            ? aqua
            : p.z < 2
              ? ice
              : p.z < 4
                ? lilac
                : cream;
      const at = [p.x, p.y, p.depth];
      emit(at, color, 2.6, 1);
      ball(
        (...coords) => coords,
        at,
        [0.004, 0.004, 0.002],
        47,
        color,
        0.52,
        0.92,
        0,
      );
    }
  } else if (id === "ngc-206") {
    const f = frame(0.453, 16, -0.46);
    // The NGC 206 association: multiple groups of hot stars embedded in
    // Andromeda's older, redder disk population.
    ball(f, center, [0.382, 0.174, 0.125], 43600, ice, 1.23, 0.13, 0.23);
    ball(f, center, [0.521, 0.345, 0.26], 48600, old, 1.55, 0, 0.18);
    for (let j = 0; j < 49; j++) {
      layout(j);
      const x = g() * 0.39,
        y = g() * 0.129;
      nursery(
        f,
        x,
        y,
        g() * 0.12,
        0.025 + r() * 0.047,
        480 + r() * 850,
        j % 4 === 0 ? cream : ice,
        1.22,
      );
    }
    for (let k = 0; k < 20200 / density; k++) {
      const t = 2 * r() - 1;
      emit(
        f(t, 0.25 + 0.067 * sin(7 * t) + g() * 0.042, g() * 0.041),
        old,
        -1.12,
      );
    }
  } else if (id === "galactic-center") {
    const f = frame(0.411, 23, 0.29);
    ball(f, center, [0.56, 0.36, 0.32], 61000, old, 1.24, 0, 0.29);
    ball(f, center, [0.187, 0.174, 0.12], 19400, gold, 0.97, 0.53);
    anchors.set("sgr-a", center);
    for (let j = 0; j < 21; j++) {
      layout(j);
      const u = r() * tau,
        w = 0.17 + r() * 0.23,
        extent = j % 3 ? 0.17 : 1;
      for (let k = 0; k < 2890 / density; k++) {
        const t = r() * 2 - 1,
          a = u + t * 1.9,
          rad =
            extent *
            (0.073 * sin(t * 5 + u) + 0.03 * sin(t * 17) + w + g() * 0.022);
        const p =
          extent < 1
            ? [0.042 + rad * cos(a), 0.016 + rad * sin(a), g() * 0.047]
            : [t, 0.61 * sin(u) + rad * 0.21, g() * 0.037 + 0.13 * cos(u)];
        emit(
          f(...p),
          extent < 1 ? gold : old,
          (extent < 1 ? 0.44 : -1.8) * (1 - t * t),
        );
      }
    }
    nursery(f, -0.374, -0.427, 0.14, 0.053, 5900, gold, 1.46);
  } else if (id === "veil" || id === "ngc-604" || id === "tarantula") {
    const veil = id === "veil",
      tar = id === "tarantula";
    const f = frame(0.463, veil ? 19 : 24, veil ? 0.562 : 0.13);
    // Filaments trace a corrugated, partially transparent sheet, folding
    // along the line of sight in the Veil and around wind-blown cavities in
    // the stellar nurseries. Red and blue follow the reference composites.
    const bands = veil ? 87 : 106;
    for (let j = 0; j < bands; j++) {
      layout(j);
      const phase = r() * tau,
        ang = r() * tau,
        side = j % 2 ? 1 : -1;
      const width = 0.007 + r() ** 2 * 0.043,
        radius = 0.353 + g() * 0.158;
      const x = g() * 0.144,
        y = g() * 0.112,
        z = g() * 0.174;
      const color = veil
        ? j % 4 === 0
          ? ember
          : j % 3
            ? ice
            : pink
        : tar
          ? j % 3
            ? cream
            : ember
          : j % 3
            ? red
            : lilac;
      for (let k = 0; k < 1155 / density; k++) {
        const t = r() * 2 - 1,
          v = t * (0.29 + radius * 0.62) + ang;
        const rough =
          0.024 * sin(18 * t + phase) +
          0.009 * sin(47 * t + ang) +
          0.004 * sin(86 * t) +
          g() * width;
        let p;
        if (veil) {
          const edge = side * (0.134 + 0.051 * sin(t * 3) + 0.021 * sin(t * 9));
          const h =
            edge * (j % 4 === 1 ? 1 : 0.3) +
            y * (0.7 + 0.27 * cos(t * 4)) +
            0.032 * sin(7 * t + ang) +
            rough;
          p = [t, h, z + 0.109 * sin(5 * t + phase) + rough];
        } else {
          const a =
            radius + 0.087 * sin(3 * v + phase) + 0.037 * cos(v * 12) + rough;
          p = [
            x + a * cos(v),
            y + a * sin(v),
            z + 0.135 * sin(5 * t + phase) + rough,
          ];
        }
        emit(
          f(...p),
          color,
          (j % 8 === 0 ? -0.89 : veil ? 0.96 : 1.14) * (1 - t * t),
          0.007,
        );
      }
    }
    if (!veil) {
      const cluster = tar ? [0.187, -0.053, 0.016] : [0.01, -0.126, -0.005];
      if (tar) anchors.set("r136", f(...cluster));
      ball(f, cluster, [0.138, 0.133, 0.078], 13000, ice, 1.27, 0.52, 0.23);
      ball(
        f,
        center,
        [0.48, 0.42, 0.34],
        24000,
        tar ? old : lilac,
        0.62,
        0.15,
        0.16,
      );
    }
  } else {
    const trace = tracedDisks[id];
    const loose = id === "triangulum" || id === "pinwheel";
    const f = trace
      ? frame(trace.scale, trace.tilt, trace.roll, trace.origin)
      : frame(0.45, 33, 0.32);
    const bar = trace ? (trace.bar || 0) : 0.3;
    disk(f, 36100, 1.01, id === "sculptor" ? old : grey);
    bulge(
      f,
      id === "bodes" ? 0.28 : loose ? 0.074 : 0.16,
      loose ? 0.43 : 1.14,
    );
    if (bar) {
      ball(f, center, [bar * 0.65, 0.054, 0.053], 13000, cream, 1.38);
      for (let j = 0; j < 7200 / density; j++)
        emit(
          f(
            (r() * 2 - 1) * bar,
            (j % 2 === 0 ? 0.057 : -0.057) + g() * 0.014,
            g() * 0.015,
          ),
          old,
          -1.12,
        );
    }
    if (trace) {
      spiralTraces(f, trace);
      if (id === "whirlpool")
        companion(frame(0.125, 35, -0.49, [0.354, 0.094, -0.128]), 1.68, cream);
    } else {
      milkyWayArms(f);
      // A partial local spur through the navigation marker. Its width
      // and placement are schematic, as are the four larger arm paths.
      for (let k = 0; k < 3600 / density; k++) {
        const a = r() - 0.5;
        emit(f(0.46 + 0.135 * a - 0.12 * a * a + 0.018 * g(),
          -0.17 + 0.26 * a + 0.018 * g(), 0.015 * g()),
          ice, 0.55 * (1 - 4 * a * a));
      }
      anchors.set("solar-neighborhood", f(0.46, -0.17, 0));
      anchors.set("galactic-center", center);
      anchors.set("stars", f(0.36, 0.193, 0.028));
      anchors.set("veil", f(0.532, 0.024, 0.052));
    }
    if (id === "triangulum") {
      const p = [...diskPoint(trace, trace.ngc604), 0];
      anchors.set("ngc-604", f(...p));
      nursery(f, ...p, 0.046, 1520, pink, 1.89);
    }
  }
  return { data: data.subarray(0, i), anchors, density };
}
