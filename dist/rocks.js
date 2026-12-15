// Small-body inspector. The science data are bundled per object and fetched
// by the ES module loader only when the corresponding surface is requested.
import { modelAsset } from "./model-loading.js";
import { viewVector } from "./orbit-camera.js";
import { spectra } from "./belt-spectra.js";
import { beltFits } from "./belt-fits.js";
import { damitCatalog } from "./damit-catalog.js";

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
const damitBase = "https://damit.cuni.cz/projects/damit/";
function solution(key, obj) {
  return (
    !Object.hasOwn(models, key) &&
    damitCatalog[records.get(key)?.[0] || obj?.number]
  );
}
export function rockNote(obj) {
  const key = keyOf(obj);
  if (request(key, obj)?.state === "unavailable")
    return "The published mesh could not load. The object's measurements are available below.";
  if (key === "phobos" || key === "deimos")
    return "Shape and relative reflectance from Ernst et al. (JHU APL), resampled for display. Color and fine texture are illustrative.";
  if (Object.hasOwn(models, key))
    return "Simplified spacecraft shape model from NASA PDS. Color and fine surface detail are illustrative.";
  if (obj.diameterOnly && beltFits[obj.number]?.study)
    return "Diameter reference · The sphere shows the JPL effective diameter. Its round outline is a scale convention.";
  if (beltFits[obj.number]) return beltFits[obj.number].note;
  const fit = solution(key, obj);
  if (fit) {
    const alternatives = fit[3]?.length ? " Other pole solutions exist." : "";
    const spin = obj.rotation && Math.abs(fit[1] / obj.rotation - 1) > .01
      ? " Model spin " + fit[1] + " h differs from the JPL catalog period." : "";
    return "DAMIT shape reconstructed from observations. Shading and viewing angle are illustrative." +
      alternatives + spin;
  }
  if (Object.hasOwn(studies, key))
    return (
      "Ellipsoid using the published dimensions of " +
      studies[key][6].join(" × ") +
      " km. Surface detail is unresolved."
    );
  return "Size reference using the JPL effective diameter. Shape is unresolved. Shading is illustrative.";
}
export function rockSources(obj) {
  const key = keyOf(obj);
  if (beltFits[obj.number]) return beltFits[obj.number].sources;
  const model = solution(key, obj);
  if (model)
    return [
      [
        "DAMIT · Model " + model[0],
        damitBase + "asteroid_models/view/" + model[0],
      ],
      ...model[2].map(([id, label]) => [
        label,
        damitBase + "references/view/" + id,
      ]),
      ...(model[3] || []).map(id => [
        "Alternative " + id, damitBase + "asteroid_models/view/" + id,
      ]),
      ["Ďurech et al. (2010)", "https://doi.org/10.1051/0004-6361/200912693"],
      ["DAMIT · CC BY 4.0", damitBase + "pages/about_damit"],
    ];
  return [
    records.get(key)?.slice(1, 3) || [
      "JPL · Small-Body Database",
      "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" +
        (numbered(obj) ? "#/?sstr=" + obj.number : ""),
    ],
  ];
}

export function unpackShape({ vertices, data }) {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const vertexBytes = vertices * 6;
  if (
    !Number.isInteger(vertices) ||
    vertices < 4 ||
    vertices > 65535 ||
    bytes.length < vertexBytes + 24 ||
    (bytes.length - vertexBytes) % 6
  )
    throw Error("Invalid shape length");
  const view = new DataView(bytes.buffer);
  const p = Float32Array.from(
    { length: vertices * 3 },
    (_, i) => view.getInt16(i * 2, true) / 32767,
  );
  const faces = Uint16Array.from(
    { length: (bytes.length - vertexBytes) / 2 },
    (_, i) => view.getUint16(vertexBytes + i * 2, true),
  );
  if (faces.some((i) => i >= vertices)) throw Error("Invalid mesh triangle");
  let volume = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    volume +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) +
      p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  if (volume < 0)
    for (let i = 0; i < faces.length; i += 3)
      [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]];
  return { p, faces, count: vertices };
}

// Only catalogued positive integers or bundled spacecraft slugs reach import().
const assets = new Map();
function request(key, obj) {
  const spacecraft = Object.hasOwn(models, key);
  const number = records.get(key)?.[0] || obj?.number;
  const alternate = beltFits[number]?.mesh;
  if (!spacecraft && !alternate && !solution(key, obj)) return;
  const name = spacecraft ? key : number === 92 ? "survey-92" :
    (alternate ? "sphere-" : "damit-") + number;
  if (!assets.has(name)) {
    const url = "./assets/rocks/" + name + ".js?v=1";
    assets.set(
      name,
      modelAsset(url, async (path) => {
        const { default: record } = await import(path);
        if (record.vertices) return unpackShape(record);
        const { n, stride, data } = record;
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        if (bytes.length !== 6 * (n + 1) ** 2 * stride)
          throw Error("Truncated shape");
        return { n, stride, bytes };
      }),
    );
  }
  return assets.get(name);
}

function rotationHours(key, obj) {
  return beltFits[obj.number]?.hours || solution(key, obj)?.[1] ||
    obj.rotation || records.get(key)?.[5];
}

export class Rocks {
  constructor(makeCanvas = () => document.createElement("canvas")) {
    this.makeCanvas = makeCanvas;
  }
  status(obj) {
    return request(keyOf(obj), obj)?.state ?? "ready";
  }
  async prepare(obj) {
    const asset = request(keyOf(obj), obj);
    if (!asset) return "ready";
    await asset.ready;
    return asset.state;
  }
  async retry(obj) {
    const asset = request(keyOf(obj), obj);
    if (!asset) return "ready";
    await asset.retry();
    return asset.state;
  }
  draw(ctx, obj, x, y, r, pose, clock = 0) {
    if (!isRock(obj) || !(r > 0) || this.status(obj) !== "ready") return false;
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
    const id = key + "/" + obj.number + "/" + !!obj.diameterOnly;
    let output = cache.get(id);
    if (output) cache.delete(id);
    else {
      if (cache.size >= (large ? 6 : 12))
        cache.delete(cache.keys().next().value);
      const canvas = this.makeCanvas();
      output = { canvas, ctx: canvas.getContext("2d") };
    }
    cache.set(id, output);
    const period = rotationHours(key, obj);
    const stamp = [
      size,
      !!request(key, obj)?.value,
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
    if (this.status(obj) !== "ready") return null;
    const key = keyOf(obj);
    const grid = request(key, obj)?.value;
    const step = size < 96 ? 16 : size < 300 ? 32 : grid ? 64 : 48;
    const id = [key, obj.number, !!grid, step, !!obj.diameterOnly].join("/");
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
    const period = rotationHours(key, obj);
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

// Effective diameter is a scalar. For unknown shapes soft shading provides a
// body-fixed orientation cue without manufacturing ridges or craters.
function referenceSurface(axes, grid, p, tone) {
  const radius = Math.max(...axes);
  for (let i = 0; i < grid.count; i++) {
    const j = 3 * i,
      x = grid.axes[j],
      y = grid.axes[j + 1],
      z = grid.axes[j + 2];
    const scale = 1 / (radius * Math.hypot(x, y, z));
    p[j] = x * axes[0] * scale;
    p[j + 1] = y * axes[1] * scale;
    p[j + 2] = z * axes[2] * scale;
    // A gentle orientation cue on unresolved surfaces. Grid coordinates
    // grow with tessellation, so use directions to keep it stable on zoom.
    const unit = radius * scale;
    tone[i] = 1 + 0.075 * Math.sin((4*x + 3*y - z) * unit) +
      0.045 * Math.cos((5*y + 3*z + x) * unit);
  }
}
// For a synchronous pair, a single rotation about the spin axis moves
// both ellipsoids and keeps their long axes on the line of centers.
function binarySurface({ components, separation }, n) {
  const unit = topology(Math.min(32, n));
  const count = unit.count * 2;
  const p = new Float32Array(count * 3);
  const faces = new Uint16Array(unit.faces.length * 2);
  // Equal bulk density. Distribute the orbit radii by component volume.
  const [v1, v2] = components.map(([a,b,c]) => a * b * c);
  const centers = [-separation * v2 / (v1 + v2), separation * v1 / (v1 + v2)];
  const radius = Math.max(...centers.map((x,k) => Math.abs(x) + components[k][0]));
  for (let k = 0; k < 2; k++) {
    const offset = k * unit.count;
    const [a,b,c] = components[k];
    for (let i = 0; i < unit.count; i++) {
      const j = 3*i, t = 3*(i + offset);
      const x = unit.axes[j], y = unit.axes[j+1], z = unit.axes[j+2];
      const scale = 1 / Math.hypot(x,y,z);
      p[t] = (centers[k] + a*x*scale) / radius;
      p[t+1] = b*y*scale / radius;
      p[t+2] = c*z*scale / radius;
    }
    for (let i = 0; i < unit.faces.length; i++)
      faces[k*unit.faces.length+i] = unit.faces[i] + offset;
  }
  return { p, count, faces };
}

// Relative color under a neutral illuminant. This five-band approximation
// is for comparison. Absolute brightness is compressed for the viewer.
export function spectralTint([,blue,cyan,green,orange,red], brightness) {
  const channels = [.65 * orange + .35 * red, .4 * cyan + .6 * green, blue];
  const peak = Math.max(...channels);
  return channels.map(c => brightness * Math.pow(c / peak, 1 / 2.2));
}

function mesh(obj, key, source, n) {
  const fit = obj.diameterOnly ? null : beltFits[obj.number];
  if (fit?.components) source = binarySurface(fit, n);
  const grid = source?.p ? source : topology(n);
  const { count, faces } = grid;
  const p = source?.p || new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const tone = new Float32Array(count).fill(1);
  if (source?.bytes) readGrid(source, n, grid, p, tone);
  else if (!source) referenceSurface(fit?.axes || studies[key]?.[6] || [1,1,1], grid, p, tone);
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
  const bands = spectra[obj.number || rec?.[0]];
  const color = bands ? spectralTint(bands, value) : rec?.[3] || [value,value,value];
  return {
    count,
    p,
    normal,
    faces,
    tone,
    uv,
    color,
    rough: source?.bytes ? rec?.[4] || 1 : 0,
    grid: !source,
    view: new Float32Array(count * 6),
    boulders: key === "bennu",
  };
}

// Seamless procedural micro-relief. Store local height slopes instead of
// baked highlights so the crater walls relight when the camera moves.
function rng(seed) {
  let state = seed >>> 0;
  return () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}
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
  const {
    p,
    normal,
    count,
    view,
    uv,
    tone,
    faces,
    color,
    rough,
    boulders,
  } = model;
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
  const tile = rough ? detail(boulders) : null;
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
        let bump = 0,
          shading = 1;
        const ndl =
          alpha * view[a + 3] + beta * view[b + 3] + gamma * view[c + 3];
        if (tile) {
          const ix = Math.floor(u),
            iy = Math.floor(v),
            fx = u - ix,
            fy = v - iy;
          const i0 = 3 * ((iy & 511) * 512),
            i1 = 3 * (((iy + 1) & 511) * 512);
          const j0 = 3 * (ix & 511),
            j1 = 3 * ((ix + 1) & 511);
          const sample = (k) =>
            (1 - fy) * ((1 - fx) * tile[i0 + j0 + k] + fx * tile[i0 + j1 + k]) +
            fy * ((1 - fx) * tile[i1 + j0 + k] + fx * tile[i1 + j1 + k]);
          bump =
            sample(0) *
              (alpha * view[a + 4] + beta * view[b + 4] + gamma * view[c + 4]) +
            sample(1) *
              (alpha * view[a + 5] + beta * view[b + 5] + gamma * view[c + 5]);
          shading = 1 + textureContrast * (sample(2) - 1);
        }
        const reflectance =
          shading * (alpha * tone[ai] + beta * tone[bi] + gamma * tone[ci]);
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
