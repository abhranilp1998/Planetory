// Illustrative, non-spinning metric. The spin, gas distribution and magnetic
// fields in the two real sources are not reconstructed by this model.
// https://science.nasa.gov/universe/black-holes/anatomy/
// https://science.nasa.gov/svs/black-hole-accretion-disk-visualization/
// Jet inclination only. https://www.aoc.nrao.edu/~cwalker/M87/Walker_etal_2018_M87_ApJ_855_128.pdf
const { PI, sin, cos, atan2, sqrt, max, min, abs } = Math;
const tau = PI * 2,
  steps = 384,
  // One row at zero impact plus 2,047 samples fit a 2,048 texture limit.
  samples = 2047,
  limit = 12;
const arcSteps = steps * 2 + 1;
let paths;
// Integrate Schwarzschild null rays once. With u = Schwarzschild radius / r,
// u'' + u = 3u²/2. At infinity u = 0 and u' = 1 / impact parameter.
// Stop on capture at the horizon or escape to infinity. Remaining zeros
// represent absent rays. The trajectory table is independent of the camera.
function trace() {
  paths = new Float32Array((samples + 1) * arcSteps);
  const h = PI / steps;
  for (let b = 1; b <= samples; b++) {
    let u = 0,
      du = samples / (b * limit);
    for (let j = 1; j < arcSteps; j++) {
      du += h * (1.5 * u - 1) * u;
      u += du * h;
      if (u >= 1) {
        paths.fill(1, b * arcSteps + j, (b + 1) * arcSteps);
        break;
      }
      if (u <= 0) break;
      paths[b * arcSteps + j] = u;
    }
  }
}
export function rayTable() {
  if (!paths) trace();
  return { data: paths, width: arcSteps, height: samples + 1, limit };
}
export function inverseRadius(impact, angle) {
  if (!paths) trace();
  if (impact < 0 || impact >= limit || angle < 0 || angle >= tau) return 0;
  const a = (angle * steps) / PI,
    b = (impact * samples) / limit;
  const index = (b | 0) * arcSteps + (a | 0),
    dx = b - (b | 0),
    dt = a - (a | 0);
  const next = index + arcSteps;
  return (
    (paths[index] * (1 - dt) + paths[index + 1] * dt) * (1 - dx) +
    (paths[next] * (1 - dt) + paths[next + 1] * dt) * dx
  );
}

// Display parameters, not estimated spins or orbital periods. The jet
// suggests a low viewing angle for M87*. Both disks are schematic. Use
// different time compression for the two masses so both flows can be seen.
// https://arxiv.org/abs/1906.11238 and https://arxiv.org/abs/2311.08680
export const lensProfiles = {
  "m87-star": {
    roll: 1.31, tilt: 17, inner: 1.59, beaming: 0.99, seconds: 46,
    tones: [0.41, 1.81, 6.84],
  },
  "sgr-a": {
    roll: -0.24, tilt: 49, inner: 1.52, beaming: 0.29, seconds: 10,
    tones: [0.28, 1.04, 3.67],
  },
};

// A deterministic, continuous noise field. Sample on a circle so the
// 0/360 degree texture seam stays closed at every spatial frequency.
function noise(x, y) {
  function value(i, j) {
    let h = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    return (h ^ (h >>> 15)) / 2147483648;
  }
  const i = Math.floor(x), j = Math.floor(y);
  const dx = x - i, dy = y - j;
  const u = dx * dx * (3 - 2 * dx), v = dy * dy * (3 - 2 * dy);
  return (
    (value(i, j) * (1 - u) + value(i + 1, j) * u) * (1 - v) +
    (value(i, j + 1) * (1 - u) + value(i + 1, j + 1) * u) * v
  );
}
const patterns = new Map();
export function gasPattern(m87) {
  if (patterns.has(m87)) return patterns.get(m87);
  const values = new Float32Array(512 * 256);
  for (let j = 0; j < 256; j++) {
    const s = j / 255;
    const shear = Math.log1p(5 * s) * (m87 ? 4.1 : 1.35);
    const r = 1.85 + 5 * s;
    // A compact, relatively steady crescent for M87*. Sgr A* has broader
    // patches at multiple radii. No knot is an identified physical feature.
    // Taper the inner edge of the illustrated flow. Some emission is
    // inside the last stable orbit, representing plunging plasma.
    const rise = min(1, j / (m87 ? 8 : 14));
    const envelope = (1 - s) ** (m87 ? 7.4 : 4.9) * rise * rise * (3 - 2 * rise);
    for (let i = 0; i < 512; i++) {
      const a = (i * tau) / 512;
      const swirl = noise(1.8 * cos(a), 1.8 * sin(a) + 6 * s);
      const q = a + shear + (m87 ? 0.10 : 0.21) * swirl;
      const x = r * cos(q), y = r * sin(q);
      const eddies = noise(x, y);
      const cloud = noise(x * 2.7, y * 2.7);
      const wisps = noise(x * 6 + cloud, y * 6) + 0.52 * noise(x * 13, y * 13);
      const arc = sin(102 * s + 2 * a + 2.2 * eddies + cloud);
      const body = m87
        ? 0.95 + 0.43 * eddies + 0.32 * cloud + 0.28 * wisps + 0.14 * arc
        : 0.91 + 0.64 * eddies + 0.51 * cloud + 0.41 * wisps + 0.17 * swirl;
      values[j * 512 + i] = max(0.07, body) ** 2 * envelope;
    }
  }
  patterns.set(m87, values);
  return values;
}
export function orientation(m, roll, inc) {
  function rotate(x, y, z) {
    return [
      m[0] * x + m[1] * y + m[2] * z,
      m[3] * x + m[4] * y + m[5] * z,
      m[6] * x + m[7] * y + m[8] * z,
    ];
  }
  const a = cos(roll),
    b = sin(roll),
    c = cos(inc),
    d = sin(inc);
  const normal = rotate(-b * d, a * d, c);
  // east × north must equal the normal even for a tilted disk.
  const east = rotate(a, b, 0),
    north = rotate(-c * b, c * a, -d);
  return { normal, east, north };
}
function lensGeometry(id, m, n, cache, area) {
  const { height = n, u = -1, v = 1, du = 2, dv = 2 } = area;
  const pixels = n * height;
  const { roll, tilt, inner, beaming } = lensProfiles[id];
  const {
    normal: [nx, ny, nz],
    east,
    north,
  } = orientation(m, roll, tilt * PI / 180);
  const angleWidth = (11 * du) / n;
  // Cache the two intersections and beaming factors for one camera angle.
  // Swirling emissivity then animates without re-integrating or re-projecting.
  const map = cache.map || (cache.map = new Float32Array(pixels * 6));
  map.fill(0);
  cache.shadow.fill(0);
  const direction = nz < 0 ? -1 : 1;
  const opening = max(abs(nz), 0.0025);
  const side = min(1, opening / 0.1);
  for (let y = 0; y < height; y++) {
    const py = 11 * (v - ((y + 0.5) * dv) / height);
    for (let x = 0; x < n; x++) {
      const px = 11 * (u + ((x + 0.5) * du) / n);
      const index = (y * n + x) * 6;
      const impact = sqrt(px * px + py * py);
      if (impact > 11) continue;
      if (impact === 0) {
        cache.shadow[index / 6] = 1;
        continue;
      }
      const vx = px / impact,
        vy = py / impact;
      const lateral = direction * (vx * nx + vy * ny);
      const a = atan2(opening, -lateral);
      const ex = (vx * east[0] + vy * east[1]) * opening - lateral * east[2],
        ey = (vx * north[0] + vy * north[1]) * opening - lateral * north[2];
      const angle = (atan2(ey, ex) * 512) / tau;
      // The signed projected impact is constant along a ray, including
      // its far-side crossing. Use a bounded Doppler approximation.
      const approach = (nx * py - ny * px) * beaming;
      for (let k = 0; k < 2; k++) {
        const u = inverseRadius(impact, a + k * PI);
        if (u <= 1 / 10.4 || u >= 1 / inner) continue;
        const r = 1 / u;
        const offset = index + k * 3;
        const row = ((r - inner) * 255) / (10.4 - inner);
        const boost = 1 / (1 - min(0.62, approach * u * sqrt(u / 2)));
        map[offset] = angle + 256 * k;
        map[offset + 1] = row;
        // The same ray changes between first and second crossings when the
        // sightline passes through the disk. Blend their weights at the edge-on view.
        map[offset + 2] = (1.62 + (k ? -1 : 1) * 0.48 * side) * boost ** 4;
      }
      const edge = impact - 2.598076211;
      // Captured background rays are dark. Only foreground gas can
      // brighten them. No luminous overlay is painted on the shadow.
      cache.shadow[index / 6] = min(1, max(0, 0.5 - edge / angleWidth));
    }
  }
}
function texture(gas, x, row) {
  const i = min(254, row | 0) * 512;
  const phase = (x | 0) & 511,
    dx = x - (x | 0);
  const left = i + phase,
    right = i + ((phase + 1) & 511),
    dy = row - i / 512;
  return (
    (gas[left] * (1 - dx) + gas[right] * dx) * (1 - dy) +
    (gas[left + 512] * (1 - dx) + gas[right + 512] * dx) * dy
  );
}
function light(map, index, gas, a, b, w) {
  const weight = map[index + 2];
  if (!weight) return 0;
  const row = map[index + 1],
    angle = map[index] + 1024;
  const rate = 1 / (1 + row * 0.013);
  return (
    weight *
    (texture(gas, angle - a * rate, row) * w +
      texture(gas, angle - b * rate, row) * (1 - w))
  );
}
export function lensPixels(id, m, n, out, clock = 0, cache = {}, area = {}) {
  const pixels = n * (area.height || n);
  const m87 = id === "m87-star";
  if (cache.size !== pixels || cache.id !== id) {
    cache.size = pixels;
    cache.id = id;
    cache.gas = gasPattern(m87);
    cache.map = null;
    cache.shadow = new Float32Array(pixels);
    cache.key = null;
  }
  const key = [...m, n, area.u, area.v, area.du, area.dv].join(",");
  if (key !== cache.key) {
    lensGeometry(id, m, n, cache, area);
    cache.key = key;
  }
  const { map, gas, shadow } = cache;
  const { seconds, tones } = lensProfiles[id];
  // Two overlapping flow cycles bound the shear at large elapsed times.
  const phase = ((clock / seconds) % 1) * 512;
  const a = phase - 256,
    b = ((phase + 256) % 512) - 256,
    w = 0.5 - 0.5 * cos((phase * tau) / 512);
  for (let i = 0; i < pixels; i++) {
    const dot = i * 6,
      p = i * 4;
    const flux =
      light(map, dot, gas, a, b, w) +
      light(map, dot + 3, gas, a, b, w);
    const red = flux / (tones[0] + flux),
      green = flux / (tones[1] + flux),
      blue = flux / (tones[2] + flux);
    const alpha = max(red, shadow[i]);
    const power = 255 / (alpha + 0.00001);
    out[p] = power * red;
    out[p + 1] = power * green;
    out[p + 2] = power * blue;
    out[p + 3] = alpha * 255;
  }
  return out;
}
