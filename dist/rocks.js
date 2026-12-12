// Small-body inspector. The science data are bundled per object and fetched
// by the ES module loader only when the corresponding surface is requested.
import { viewVector } from "./orbit-camera.js";

const tau = 2 * Math.PI;
const pds = "https://sbn.psi.edu/pds/shape-models/files/";
const apl = "https://sbmt.jhuapl.edu/shared-files/";
const target =
  "https://arcnav.psi.edu/urn%3Anasa%3Apds%3Acontext%3Atarget%3Aasteroid.";
// Name, archive, model page, representative sRGB, roughness, rotation (h).
// The default angles are inspection views, not a claim about current phase.
const models = {
  phobos: [0, "JHU APL · Phobos v4", apl, [213, 187, 164], 0.95, 7.654],
  deimos: [0, "JHU APL · Deimos v2", apl, [218, 192, 178], 0.49, 30.3],
  vesta: [4, "NASA PDS · Dawn", pds + "vesta/", [228, 216, 207], 1, 5.342],
  bennu: [
    101955,
    "NASA PDS · OSIRIS-REx",
    pds + "bennu/",
    [178, 183, 193],
    1.65,
    4.296,
  ],
  eros: [433, "NASA PDS · NEAR", pds + "eros/", [231, 197, 165], 0.95, 5.27],
  ceres: [1, "NASA PDS · Dawn", pds + "ceres/", [211, 204, 198], 0.83, 9.07417],
  lutetia: [
    21,
    "NASA PDS · Rosetta",
    pds + "lutetia/",
    [209, 191, 171],
    0.88,
    8.1655,
  ],
};
// The published dimensions constrain these three reconstructions. Their
// modeled features are intentionally separate from the sampled archive data.
const studies = {
  ida: [
    243,
    "NASA PDS · Ida",
    target + "243_ida",
    [222, 199, 178],
    1.25,
    4.634,
    [59.8, 25.4, 18.6],
  ],
  gaspra: [
    951,
    "NASA PDS · Gaspra",
    target + "951_gaspra",
    [195, 191, 190],
    0.88,
    7.042,
    [18.2, 10.5, 8.9],
  ],
  mathilde: [
    253,
    "NASA PDS · Mathilde",
    target + "253_mathilde",
    [169, 156, 149],
    1.17,
    417.7,
    [66, 48, 46],
  ],
};
const records = new Map(Object.entries({ ...models, ...studies }));
const byNumber = new Map(
  [...records].filter(([, v]) => v[0]).map(([id, v]) => [v[0], id]),
);
// Bring the Eros saddle and each Martian moon's strongly asymmetric
// silhouette into the opening view while preserving the rotation axis.
const firstMeridian = {
  eros: 2.43,
  phobos: -0.65,
  deimos: 2.35,
  ida: 3.1,
  gaspra: 2.38,
};
const keyOf = (obj) =>
  byNumber.get(obj?.number) || String(obj?.id || obj?.name || "").toLowerCase();
const numbered = (obj) => Number.isSafeInteger(obj?.number) && obj.number > 0;
export function isRock(obj) {
  return numbered(obj) || records.has(keyOf(obj));
}
const failed = new Set();
export function rockNote(obj) {
  const key = keyOf(obj);
  if (failed.has(key))
    return "Archive mesh unavailable. Showing an illustrative shape and surface.";
  if (key === "phobos" || key === "deimos")
    return "Shape and relative reflectance from Ernst et al. (JHU APL), resampled for display. Color and fine texture are illustrative.";
  if (Object.hasOwn(models, key))
    return "Simplified spacecraft shape model from NASA PDS. Color and fine surface detail are illustrative.";
  if (Object.hasOwn(studies, key))
    return (
      "Approximate 3D shape based on measured dimensions of " +
      studies[key][6].join(" × ") +
      " km. Surface features are illustrative."
    );
  return "Illustrative 3D shape and terrain. Size, reflectivity and rotation use JPL catalog data where available.";
}
export function rockSource(obj) {
  return (
    records.get(keyOf(obj))?.slice(1, 3) || [
      "JPL · Small-Body Database",
      "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" +
        (numbered(obj) ? "#/?sstr=" + obj.number : ""),
    ]
  );
}

// The model cache retains a few working sets. Imported files contain compact
// radii, never externally supplied code or interpolated request paths.
const assets = new Map();
function request(key) {
  if (!Object.hasOwn(models, key)) return;
  if (!assets.has(key)) {
    const entry = {};
    assets.set(key, entry);
    entry.ready = import("./assets/rocks/" + key + ".js?v=1")
      .then(({ default: { n, stride, data } }) => {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        if (bytes.length !== 6 * (n + 1) ** 2 * stride)
          throw Error("Truncated shape");
        entry.grid = { n, stride, bytes };
      })
      .catch(() => failed.add(key));
  }
  return assets.get(key);
}

export class Rocks {
  constructor(makeCanvas = () => document.createElement("canvas")) {
    this.makeCanvas = makeCanvas;
  }
  // Optional prewarm when entering a destination. draw also starts this
  // request itself and never leaves an empty frame on a slow connection.
  async prepare(obj) {
    await request(keyOf(obj))?.ready;
  }
  draw(ctx, obj, x, y, r, pose, clock = 0) {
    if (!isRock(obj) || !(r > 0)) return;
    const scale = ctx.getTransform?.();
    const d = r * 2 * (scale ? Math.hypot(scale.a, scale.b) : 1);
    // Keep the thumbnail collection warm without retaining a gallery of
    // full-screen bitmaps. Large previews have their own bounded cache.
    const size = Math.min(
      900,
      Math.max(48, Math.ceil((d + Math.min(50, d * 0.65)) / 32) * 32),
    );
    const key = keyOf(obj),
      large = size > 384;
    const cache = large
      ? (this.details ??= new Map())
      : (this.previews ??= new Map());
    const id = key + "/" + obj.number;
    let output = cache.get(id);
    if (output) cache.delete(id);
    else {
      if (cache.size >= (large ? 6 : 12))
        cache.delete(cache.keys().next().value);
      const canvas = this.makeCanvas();
      output = { canvas, ctx: canvas.getContext("2d") };
    }
    cache.set(id, output);
    const period = obj.rotation || records.get(key)?.[5];
    const stamp = [
      size,
      !!request(key)?.grid,
      pose.yaw,
      pose.lat,
      pose.roll,
      spinAt(period, clock, size),
    ].join("/");
    if (output.stamp !== stamp) {
      const surface = this.render(obj, pose, clock, size);
      if (output.canvas.width !== size || !output.image) {
        output.canvas.width = output.canvas.height = size;
        output.image = output.ctx.createImageData(size, size);
      }
      output.image.data.set(surface.pixels);
      output.ctx.putImageData(output.image, 0, 0);
      output.stamp = stamp;
    }
    ctx.drawImage(output.canvas, x - r, y - r, 2 * r, 2 * r);
    return true;
  }
  // Kept independent of the DOM so drawing and depth can be tested directly.
  render(obj, pose, clock = 0, size = 384) {
    const key = keyOf(obj);
    const rec = records.get(key);
    const grid = request(key)?.grid;
    const step = size < 96 ? 16 : size < 300 ? 32 : grid ? 64 : 48;
    const id = [key, obj.number, !!grid, step].join("/");
    this.cache ??= new Map();
    let shape = this.cache.get(id);
    if (shape) this.cache.delete(id);
    else {
      if (this.cache.size >= 12)
        this.cache.delete(this.cache.keys().next().value);
      shape = mesh(obj, key, grid, step);
    }
    this.cache.set(id, shape);
    if (this.frame?.size !== size)
      this.frame = {
        size,
        pixels: new Uint8ClampedArray(size * size * 4),
        z: new Float32Array(size * size),
      };
    const period = obj.rotation || rec?.[5];
    const spin = spinAt(period, clock, size);
    const rotation = {
      yaw: pose.yaw + (firstMeridian[key] || 0) - spin,
      lat: pose.lat,
      roll: pose.roll,
    };
    const stamp = [id, rotation.yaw, rotation.lat, rotation.roll].join("/");
    this.frame.changed = this.frame.stamp !== stamp;
    if (this.frame.changed) {
      raster(this.frame, shape, rotation);
      this.frame.stamp = stamp;
    }
    return this.frame;
  }
}

// Quantize only the slow catalog spin. Pointer input remains continuous.
function spinAt(period, clock, size) {
  return period
    ? Math.round(((clock * tau) / (period * 3600)) * size * 3) / (size * 3)
    : 0;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
}

// Weld the six face boundaries. Identical physical points share one normal
// and one position even when the two adjoining grids have different UVs.
const grids = new Map();
function topology(n) {
  if (grids.has(n)) return grids.get(n);
  const count = 6 * n * n + 2,
    half = n / 2;
  const axes = new Int8Array(count * 3),
    samples = new Uint32Array(count);
  const faces = new Uint16Array(36 * n * n);
  const table = new Uint16Array((n + 1) ** 3);
  const tile = new Uint16Array((n + 1) ** 2);
  const xyz = [0, 0, 0];
  let k = 0,
    face = 0,
    offset = 0;
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      for (let y = 0; y <= n; y++) {
        for (let x = 0; x <= n; x++) {
          xyz[axis] = sign * half;
          xyz[(axis + 1) % 3] = x - half;
          xyz[(axis + 2) % 3] = y - half;
          const key =
            ((xyz[0] + half) * (n + 1) + xyz[1] + half) * (n + 1) +
            xyz[2] +
            half;
          if (!table[key]) {
            axes.set(xyz, 3 * k);
            samples[k] = offset;
            table[key] = ++k;
          }
          offset++;
          const t = y * (n + 1) + x;
          const c = (tile[t] = table[key] - 1);
          if (x && y) {
            const a = tile[t - n - 2],
              b = tile[t - n - 1],
              d = tile[t - 1];
            faces[face++] = a;
            faces[face++] = sign > 0 ? b : d;
            faces[face++] = c;
            faces[face++] = c;
            faces[face++] = sign > 0 ? d : b;
            faces[face++] = a;
          }
        }
      }
    }
  }
  const grid = { count, axes, samples, faces };
  grids.set(n, grid);
  return grid;
}

function readGrid({ bytes, n, stride }, step, grid, p, tone) {
  const side = step + 1,
    tile = side * side;
  const scale = n / step,
    row = n + 1;
  for (let i = 0; i < grid.count; i++) {
    const t = grid.samples[i];
    const index =
      (Math.floor(t / tile) * row * row +
        Math.floor((t % tile) / side) * scale * row +
        (t % side) * scale) *
      stride;
    const distance =
      ((bytes[index] + bytes[index + 1] * 256) * 2) / (65535 * step);
    for (let a = i * 3; a < i * 3 + 3; a++) p[a] = grid.axes[a] * distance;
    tone[i] = stride === 3 ? bytes[index + 2] / 128 : 1;
  }
}

// A seeded displacement field gives every numbered object stable relief
// from all directions. Large bodies are rounder. The JPL diameter is an
// effective diameter, so it cannot constrain elongation or crater positions.
function buildIllustration(obj, key, grid, p, tone) {
  const seed =
    obj.number || records.get(key)?.[0] || (key === "phobos" ? 401 : 402);
  const next = rng(Math.imul(seed, 0x9e3779b1));
  const power = 1 / (1 + Math.pow((obj.diameter || obj.sizeKm || 85) / 270, 2));
  const broad = 1 - (0.06 + next() * 0.36) * power;
  const axes = studies[key]?.[6] || [1, broad, broad * (0.85 - next() * 0.16)];
  const waves = Array.from({ length: 13 }, (_, i) => {
    const f = 2.7 * Math.pow(1.19, i);
    return [
      f * (next() - 0.5) * 2,
      f * (next() - 0.5) * 2,
      f * (next() - 0.5) * 2,
      next() * tau,
      0.059 * Math.pow(0.82, i) * power,
    ];
  });
  const pits = [
    [0.28, -0.96, 0.02, 0.45],
    [-0.84, -0.3, 0.45, 0.43],
    [0.81, 0.58, 0.05, 0.42],
    [0.3, 0.55, -0.78, 0.45],
    [-0.15, 0.43, 0.89, 0.37],
  ];
  for (let i = 0; i < grid.count; i++) {
    const j = i * 3;
    let x = grid.axes[j],
      y = grid.axes[j + 1],
      z = grid.axes[j + 2];
    const h = 1 / Math.hypot(x, y, z);
    x *= h;
    y *= h;
    z *= h;
    let r = 1;
    for (const [a, b, c, offset, amp] of waves)
      r += amp * Math.sin(a * x + b * y + c * z + offset);
    if (key === "mathilde") {
      for (const [a, b, c, w] of pits) {
        const q = ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (w * w);
        if (q < 1.5)
          r +=
            0.037 * Math.exp(-((q - 1) ** 2) * 15) - 0.3 * Math.max(0, 1 - q);
      }
    }
    if (key === "ida") {
      // Elongated body with offset, readily distinguishable ends.
      const waist =
        (1 - 0.31 * Math.exp(-14 * (x + 0.13) ** 2)) * (1 + 0.56 * x * x);
      y = y * waist * r + 0.11 * Math.sin(3.5 * x);
      z = z * waist * r - 0.13 * Math.sin(3.2 * x);
      x *= 1 + (r - 1) * 0.23;
    } else {
      x *= r;
      y *= r;
      z *= r;
    }
    if (key === "gaspra") {
      // A tapering wedge with planar facets.
      y *= 1 - 0.27 * x;
      z = Math.min(0.68 - 0.22 * x, z * (1 - 0.4 * x));
    }
    p[j] = x;
    p[j + 1] = y;
    p[j + 2] = z;
    tone[i] = 1 + (r - 1) * 0.25;
  }
  let max = 0;
  for (let a = 0; a < 3; a++) {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = a; i < p.length; i += 3) {
      lo = Math.min(lo, p[i]);
      hi = Math.max(hi, p[i]);
    }
    for (let i = a; i < p.length; i += 3)
      p[i] = ((p[i] - (hi + lo) / 2) * axes[a]) / (hi - lo);
  }
  for (let i = 0; i < p.length; i += 3)
    max = Math.max(max, Math.hypot(p[i], p[i + 1], p[i + 2]));
  for (let i = 0; i < p.length; i++) p[i] /= max;
}

function mesh(obj, key, source, n) {
  const grid = topology(n);
  const { count, faces } = grid;
  const p = new Float32Array(count * 3),
    normal = new Float32Array(count * 3),
    tone = new Float32Array(count);
  if (source) readGrid(source, n, grid, p, tone);
  else buildIllustration(obj, key, grid, p, tone);
  // Smooth across adjoining plates using the face areas as weights.
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i],
      b = 3 * faces[i + 1],
      c = 3 * faces[i + 2];
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (let q = i; q < i + 3; q++) {
      const j = 3 * faces[q];
      normal[j] += x;
      normal[j + 1] += y;
      normal[j + 2] += z;
    }
  }
  const uv = new Float32Array(count * 2);
  const seed =
    (obj.number || records.get(key)?.[0] || (key === "phobos" ? 401 : 402)) *
    151;
  const axis = [0, 0, 0];
  for (let i = 0; i < p.length; i++)
    axis[i % 3] = Math.max(axis[i % 3], Math.abs(p[i]));
  for (let j = 0; j < count; j++) {
    const i = j * 3;
    const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    normal[i] /= l;
    normal[i + 1] /= l;
    normal[i + 2] /= l;
    // Equirectangular detail is fixed to the body. Wrap at the meridian
    // when interpolating triangles to avoid dragging a seam across it.
    const x = p[i] / axis[0],
      y = p[i + 1] / axis[1],
      z = p[i + 2] / axis[2];
    uv[j * 2] = (Math.atan2(y, x) * 1024) / tau + (seed % 512);
    uv[j * 2 + 1] =
      (Math.atan2(z, Math.hypot(x, y)) * 1024) / tau + ((seed * 7) % 512);
  }
  const rec = records.get(key);
  const value = 144 + Math.min(88, 175 * Math.sqrt(obj.albedo ?? 0.1));
  const warmth = Math.sin(seed) * 0.07 + 0.03;
  const color = rec?.[3] || [value * (1 + warmth), value, value * (1 - warmth)];
  return {
    count,
    p,
    normal,
    faces,
    tone,
    uv,
    color,
    rough: rec?.[4] || 1 + Math.sin(seed) * 0.2,
    view: new Float32Array(count * 6),
    boulders: key === "bennu",
  };
}

// Seamless procedural micro-relief. Store local height slopes instead of
// baked highlights so the crater walls relight when the camera moves.
const textures = new Map();
function detail(boulders) {
  if (textures.has(boulders)) return textures.get(boulders);
  const next = rng(boulders ? 136 : 8573),
    count = 512 * 512;
  const h = new Float32Array(count);
  for (let stride = 64; stride; stride >>= 1) {
    const d = 512 / stride;
    const corners = new Float32Array(d * d);
    for (let i = 0; i < corners.length; i++)
      corners[i] = (next() - 0.5) * 0.36 * stride ** 0.53;
    for (let y = 0; y < 512; y++) {
      const j = Math.floor(y / stride);
      let t = (y % stride) / stride;
      t = t * t * (3 - 2 * t);
      const row = j * d,
        nextRow = ((j + 1) % d) * d;
      for (let i = 0; i < d; i++) {
        const k = (i + 1) % d;
        const a = corners[row + i] * (1 - t) + corners[nextRow + i] * t;
        const b = corners[row + k] * (1 - t) + corners[nextRow + k] * t;
        let offset = y * 512 + i * stride;
        for (let x = 0; x < stride; x++) {
          const u = x / stride;
          h[offset++] += a + (b - a) * u * u * (3 - 2 * u);
        }
      }
    }
  }
  for (let i = 0; i < (boulders ? 4600 : 1500); i++) {
    const x = next() * 512,
      y = next() * 512;
    const radius = 1 + Math.pow(next(), 8) * (boulders ? 6 : 13);
    const extent = 1.34 * radius;
    const depth = radius * (0.13 + 0.21 * next());
    const tilt = next() - 0.5;
    for (let v = Math.floor(y - extent); v < y + extent; v++) {
      for (let u = Math.floor(x - extent); u < x + extent; u++) {
        const a = (u - x) / radius,
          b = (v - y) / radius,
          q = a * a + b * b;
        if (q > 1.75) continue;
        const pressure = boulders
          ? Math.max(
              0,
              1 -
                Math.max(
                  Math.abs(a + b * tilt),
                  Math.abs(b),
                  Math.abs(a - b) * 0.66,
                ),
            )
          : 0.2 * Math.exp(-13 * (q - 1) * (q - 1)) - Math.max(0, 1 - q) * 0.8;
        h[(v & 511) * 512 + (u & 511)] += depth * pressure;
      }
    }
  }
  const detail = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = i & 511,
      row = i - x;
    detail[3 * i] =
      (h[row + ((x + 511) & 511)] - h[row + ((x + 1) & 511)]) * 0.5;
    detail[3 * i + 1] =
      (h[(i - 512) & (count - 1)] - h[(i + 512) & (count - 1)]) * 0.5;
    detail[3 * i + 2] = 1 + Math.max(-0.35, Math.min(0.28, h[i] * 0.062));
  }
  textures.set(boulders, detail);
  return detail;
}

// Orthographic software rasterization keeps the exact same 3D geometry,
// shading and visibility on devices where WebGL is unavailable.
function raster({ size, pixels, z }, model, pose) {
  const { p, normal, count, view, uv, tone, faces, color, rough, boulders } =
    model;
  const X = viewVector(pose, { x: 1, y: 0, z: 0 });
  const Y = viewVector(pose, { x: 0, y: 1, z: 0 });
  const Z = viewVector(pose, { x: 0, y: 0, z: 1 });
  const light = (axis) => -0.55 * axis.x - 0.49 * axis.y + 0.676 * axis.depth;
  const lx = light(X),
    ly = light(Y),
    lz = light(Z);
  const half = (size - 1) * 0.5;
  const relief = rough * Math.min(1, size / 390);
  const textureContrast = Math.min(1, rough);
  const tile = detail(boulders);
  pixels.fill(0);
  z.fill(-Infinity);
  for (let t = 0; t < count; t++) {
    const i = t * 3,
      k = t * 6;
    const a = p[i],
      b = p[i + 1],
      c = p[i + 2];
    view[k] = half * (1 + X.x * a + Y.x * b + Z.x * c);
    view[k + 1] = half * (1 + X.y * a + Y.y * b + Z.y * c);
    view[k + 2] = X.depth * a + Y.depth * b + Z.depth * c;
    const nx = normal[i],
      ny = normal[i + 1],
      nz = normal[i + 2];
    const lambert = nx * lx + ny * ly + nz * lz;
    const slope = relief * Math.max(0.04, Math.min(1, (lambert + 0.26) * 2));
    const inv = slope / Math.sqrt(nx * nx + ny * ny + 0.001);
    view[k + 3] = lambert;
    view[k + 4] = (ly * nx - lx * ny) * inv;
    view[k + 5] = (lz * (nx * nx + ny * ny) - nz * (lx * nx + ly * ny)) * inv;
  }
  const red = color[0],
    green = color[1],
    blue = color[2];
  for (let i = 0; i < faces.length; i += 3) {
    const ai = faces[i],
      bi = faces[i + 1],
      ci = faces[i + 2];
    const a = ai * 6,
      b = bi * 6,
      c = ci * 6;
    const x0 = view[a],
      y0 = view[a + 1],
      x1 = view[b],
      y1 = view[b + 1],
      x2 = view[c],
      y2 = view[c + 1];
    const du = x1 - x0,
      dv = y1 - y0,
      eu = x2 - x0,
      ev = y2 - y0;
    const den = du * ev - dv * eu;
    if (den >= -1e-9) continue; // Screen y is down.
    const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
      right = Math.min(size - 1, Math.floor(Math.max(x0, x1, x2)));
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
      bottom = Math.min(size - 1, Math.floor(Math.max(y0, y1, y2)));
    if (top > bottom || left > right) continue;
    const u0 = uv[ai * 2];
    let u1 = uv[bi * 2],
      u2 = uv[ci * 2];
    if (u1 - u0 > 512) u1 -= 1024;
    else if (u1 - u0 < -512) u1 += 1024;
    if (u2 - u0 > 512) u2 -= 1024;
    else if (u2 - u0 < -512) u2 += 1024;
    const v0 = uv[ai * 2 + 1],
      v1 = uv[bi * 2 + 1],
      v2 = uv[ci * 2 + 1];
    const d1 = ev / den,
      d2 = -dv / den;
    for (let y = top; y <= bottom; y++) {
      let beta = ((left - x0) * ev - (y - y0) * eu) / den;
      let gamma = ((y - y0) * du - (left - x0) * dv) / den;
      let index = y * size + left;
      for (let x = left; x <= right; x++, beta += d1, gamma += d2, index++) {
        const alpha = 1 - beta - gamma;
        if (alpha < -1e-6 || beta < -1e-6 || gamma < -1e-6) continue;
        const depth =
          alpha * view[a + 2] + beta * view[b + 2] + gamma * view[c + 2];
        if (depth <= z[index]) continue;
        z[index] = depth;
        const u = alpha * u0 + beta * u1 + gamma * u2,
          v = alpha * v0 + beta * v1 + gamma * v2;
        // Filter the moving texture in body coordinates. A nearest-texel
        // lookup makes boulders shimmer under a slow drag, especially at
        // high zoom where one sample may cover several display pixels.
        const ix = Math.floor(u),
          iy = Math.floor(v),
          fx = u - ix,
          fy = v - iy;
        const row = (iy & 511) * 512,
          next = ((iy + 1) & 511) * 512;
        const col = ix & 511,
          rightCol = (ix + 1) & 511;
        const q = (row + col) * 3,
          qx = (row + rightCol) * 3;
        const qy = (next + col) * 3,
          qxy = (next + rightCol) * 3;
        const w = (1 - fx) * (1 - fy),
          wx = fx * (1 - fy),
          wy = (1 - fx) * fy,
          wxy = fx * fy;
        const gx =
          w * tile[q] + wx * tile[qx] + wy * tile[qy] + wxy * tile[qxy];
        const gy =
          w * tile[q + 1] +
          wx * tile[qx + 1] +
          wy * tile[qy + 1] +
          wxy * tile[qxy + 1];
        const local =
          w * tile[q + 2] +
          wx * tile[qx + 2] +
          wy * tile[qy + 2] +
          wxy * tile[qxy + 2];
        const ndl =
          alpha * view[a + 3] + beta * view[b + 3] + gamma * view[c + 3];
        const bump =
          gx *
            (alpha * view[a + 4] + beta * view[b + 4] + gamma * view[c + 4]) +
          gy * (alpha * view[a + 5] + beta * view[b + 5] + gamma * view[c + 5]);
        const reflectance =
          (1 + textureContrast * (local - 1)) *
          (alpha * tone[ai] + beta * tone[bi] + gamma * tone[ci]);
        const diffuse = Math.max(0, ndl + bump);
        const intensity =
          reflectance * (0.052 + 0.68 * Math.sqrt(diffuse) + 0.26 * diffuse);
        const at = index * 4;
        pixels[at] = red * intensity;
        pixels[at + 1] = green * intensity + 2;
        pixels[at + 2] = blue * intensity + 6;
        pixels[at + 3] = 255;
      }
    }
  }
}
