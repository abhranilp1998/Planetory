// Illustrative, non-spinning metric. The spin, gas distribution and magnetic
// fields in the two real sources are not reconstructed by this model.
// https://science.nasa.gov/universe/black-holes/anatomy/
// https://science.nasa.gov/svs/black-hole-accretion-disk-visualization/
// M87 jet viewing angle https://www.eso.org/public/archives/releases/sciencepapers/eso2305/eso2305a.pdf
const { PI, sin, cos, atan2, sqrt, max, min, abs } = Math;
const tau = PI * 2,
  steps = 384,
  samples = 2048,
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

const patterns = new Map();
export function gasPattern(m87) {
  if (patterns.has(m87)) return patterns.get(m87);
  // Logarithmic shear and correlated turbulence in the disk's own plane.
  const values = new Float32Array(512 * 256);
  for (let j = 0; j < 256; j++) {
    const s = j / 256;
    for (let i = 0; i < 512; i++) {
      const a = (i * tau) / 512;
      const w =
        s * (m87 ? 44 : 31) +
        1.6 * sin(3 * a - 10 * s) +
        0.55 * cos(8 * a + 9 * s);
      const spiral = a + 0.123 * w + 0.45 * sin(w * 0.7 - 3 * a);
      const gas =
        sin(w + spiral) +
        0.69 * cos(w * 2.37 - spiral * 4) +
        0.37 * sin(w * 5 + spiral * 11) +
        0.23 * cos(w * 10 + 17 * spiral);
      const eddies = m87
        ? 0.28 * cos(2 * a + 8 * s)
        : 0.52 * sin(3 * a - 8 * s) + 0.21 * cos(7 * a + 17 * s);
      const body = max(0.04, 0.9 + 0.31 * gas + eddies);
      const envelope = (1 - s) ** (m87 ? 3.6 : 3.2) * min(1, 0.022 * j + 0.53);
      values[j * 512 + i] = body ** 2 * envelope;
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
  const east = rotate(a, b, 0),
    north = rotate(-c * b, c * a, d);
  return { normal, east, north };
}
function lensGeometry(id, m, n, cache, area) {
  const { height = n, u = -1, v = 1, du = 2, dv = 2 } = area;
  const pixels = n * height;
  const m87 = id === "m87-star",
    pitch = ((m87 ? 17 : 49) * PI) / 180;
  const {
    normal: [nx, ny, nz],
    east,
    north,
  } = orientation(m, m87 ? 1.31 : -0.24, pitch);
  const close = m87 ? 2.92 : 2.68;
  const angleWidth = (11 * du) / n;
  // Cache the two intersections and beaming factors for one camera angle.
  // Swirling emissivity then animates without re-integrating or re-projecting.
  const map = cache.map || (cache.map = new Float32Array(pixels * 6));
  map.fill(0);
  cache.ring.fill(0);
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
      const norm = 1 / sqrt(opening * opening + lateral * lateral);
      const ex = (vx * east[0] + vy * east[1]) * opening - lateral * east[2],
        ey = (vx * north[0] + vy * north[1]) * opening - lateral * north[2];
      const angle = (atan2(ey, ex) * 512) / tau;
      const approach = (nx * vy - ny * vx) * opening * norm;
      for (let k = 0; k < 2; k++) {
        const u = inverseRadius(impact, a + k * PI);
        if (u <= 1 / 10.4 || u >= 1 / close) continue;
        const r = 1 / u;
        const offset = index + k * 3;
        const row = ((r - close) * 255) / (10.4 - close);
        const boost = 1 / (1 - approach * sqrt(u * 0.84) * (k ? -1 : 1));
        map[offset] = angle + 256 * k;
        map[offset + 1] = row;
        // The same ray changes between first and second crossings when the
        // sightline passes through the disk. Blend their weights at the edge-on view.
        map[offset + 2] = (2.085 + (k ? -1 : 1) * 0.745 * side) * boost ** 4;
      }
      const edge = impact - 2.598076211;
      const ring = 0.032 / (0.004 + edge * edge * 23);
      const halo = 0.017 / (0.21 + edge * edge);
      // The critical curve is circular in a Schwarzschild spacetime.
      cache.ring[index / 6] = ring + halo;
      cache.shadow[index / 6] = min(1, max(0, 0.5 - edge / angleWidth));
    }
  }
}
function texture(gas, x, row) {
  const i = (row | 0) * 512;
  const phase = (x | 0) & 511,
    dx = x - (x | 0);
  const left = i + phase,
    right = i + ((phase + 1) & 511),
    dy = row - (row | 0);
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
    (texture(gas, angle + a * rate, row) * w +
      texture(gas, angle + b * rate, row) * (1 - w))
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
    cache.ring = new Float32Array(pixels);
    cache.shadow = new Float32Array(pixels);
    cache.key = null;
  }
  const key = [...m, n, area.u, area.v, area.du, area.dv].join(",");
  if (key !== cache.key) {
    lensGeometry(id, m, n, cache, area);
    cache.key = key;
  }
  const { map, gas, ring, shadow } = cache;
  // Two overlapping flow cycles bound the shear at large elapsed times.
  const phase = (clock * (m87 ? 32 : 57)) % 512;
  const a = phase - 256,
    b = ((phase + 256) % 512) - 256,
    w = 0.5 - 0.5 * cos((phase * tau) / 512);
  for (let i = 0; i < pixels; i++) {
    const dot = i * 6,
      p = i * 4;
    const flux =
      light(map, dot, gas, a, b, w) +
      light(map, dot + 3, gas, a, b, w) +
      ring[i];
    const red = flux / (0.29 + flux),
      green = flux / ((m87 ? 1.25 : 1.02) + flux),
      blue = flux / ((m87 ? 4.97 : 2.94) + flux);
    const alpha = max(red, shadow[i]);
    const power = 255 / (alpha + 0.00001);
    out[p] = power * red;
    out[p + 1] = power * green;
    out[p + 2] = power * blue;
    out[p + 3] = alpha * 255;
  }
  return out;
}
