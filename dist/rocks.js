// Small-body inspector. The science data are bundled per object and fetched
// by the ES module loader only when the corresponding surface is requested.
import { modelAsset } from "./model-loading.js";
import { rasterWindow } from "./raster-window.js";
import { viewVector } from "./orbit-camera.js";
import { spectra } from "./belt-spectra.js";
import { beltFits } from "./belt-fits.js";
import { damitQuality } from "./damit-quality.js";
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
  // Start with a sunlit facet under the zoom center. In their original
  // inspection views the central crop was almost entirely in shadow.
  aegina: -.35,
  paulina: .7,
  roxane: .7,
  badenia: -.35,
  bruchsalia: -.35,
};
const keyOf = (obj) =>
  byNumber.get(obj?.number) || String(obj?.id || obj?.name || "").toLowerCase();
const numbered = (obj) => Number.isSafeInteger(obj?.number) && obj.number > 0;
export function isRock(obj) {
  return numbered(obj) || records.has(keyOf(obj));
}
const damitBase = "https://damit.cuni.cz/projects/damit/";
const openFits = new Set([6048, 6085]); // Prymno and Modestia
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
  const hours = Math.abs(rotationHours(key, obj));
  // Compare magnitudes. A negative Gaia period encodes retrograde rotation.
  const comparison = obj.rotation > 0 && Math.abs(hours / obj.rotation - 1) > .01
    ? " Model period " + hours + " h differs from JPL’s " + obj.rotation + " h." : "";
  if (beltFits[obj.number]) return beltFits[obj.number].note + comparison;
  const fit = solution(key, obj);
  if (fit) {
    const alternatives = fit[3]?.length ? " Other pole solutions exist." : "";
    const flag = damitQuality[fit[0]];
    const quality = flag == null ? "" : " Archive quality flag " + flag + "/5.";
    const attribution = fit[2].length ? "" : " No study linked in the DAMIT record.";
    const companion = key === "ida"
      ? " Galileo’s image shows Dactyl. The 3D model depicts Ida alone." : "";
    const boundary = openFits.has(fit[0])
      ? " The archive mesh contains open edges. Subpixel seams are softened for display." : "";
    return "DAMIT reconstruction. The viewing angle and fine surface detail are illustrative." +
      companion + boundary + quality + alternatives + comparison + attribution;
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
      ...(key === "ida" ? [["NASA · Ida and Dactyl",
        "https://science.nasa.gov/photojournal/ida-and-dactyl-in-enhanced-color/"]] : []),
      ...(damitQuality[model[0]] == null ? [] : [["Quality flags", damitBase + "pages/documentation"]]),
      ["DAMIT database · Ďurech et al. (2010)", "https://doi.org/10.1051/0004-6361/200912693"],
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

// Keep slow rotators inspectable without changing the catalog clock.
// A negative period, when present, still controls direction in spinAt.
export function previewSpin(body) {
  const hours = Math.abs(rotationHours(keyOf(body), body));
  const seconds = Math.max(12, Math.min(45, Math.round(hours * 2)));
  return {seconds, rate: hours * 3600 / seconds};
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
  draw(ctx, obj, x, y, r, pose, clock = 0, moving = false) {
    if (!isRock(obj) || !(r > 0) || this.status(obj) !== "ready") return false;
    const scale = ctx.getTransform?.();
    const d = r * 2 * (scale ? Math.hypot(scale.a, scale.b) : 1);
    const key = keyOf(obj);
    // Keep the thumbnail collection warm without retaining a gallery of
    // full-screen bitmaps. Large previews have their own bounded cache.
    let size = Math.min(
      900,
      Math.max(48, Math.ceil((d + Math.min(50, d * 0.65)) / 32) * 32),
    );
    // At close range a 900 px whole-body buffer throws away most samples
    // outside the screen. Spend the same pixel budget on the visible area.
    let area, crop;
    if ((d > 900 || moving) && ctx.canvas && !scale?.b && !scale?.c) {
      area = rasterWindow(ctx, x, y, r, r, moving ? 140000 : 900 * 900);
      if (!area) return true;
      const { width, height, w, h } = area;
      size = Math.round(2 * r * (w > h ? width / w : height / h));
      crop = { width, height, left:(1+area.u)*size/2, top:(1-area.v)*size/2 };
    }
    const width = crop?.width ?? size, height = crop?.height ?? size;
    const large = size > 384;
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
      width, height, crop?.left, crop?.top,
      !!request(key, obj)?.value,
      pose.yaw,
      pose.lat,
      pose.roll,
      obj.sunAngle,
      obj.plain,
      spinAt(period, clock, size),
    ].join("/");
    if (output.stamp !== stamp) {
      const surface = this.render(obj, pose, clock, size, crop);
      if (output.canvas.width !== width || output.canvas.height !== height) {
        output.canvas.width = width;
        output.canvas.height = height;
      }
      // putImageData copies synchronously. Share one staging buffer instead
      // of retaining a second copy of every cached bitmap.
      const image = surface.bitmap ??= output.ctx.createImageData(width, height);
      image.data.set(surface.pixels);
      output.ctx.putImageData(image, 0, 0);
      output.stamp = stamp;
    }
    if (area) ctx.drawImage(output.canvas, area.left, area.top, area.w, area.h);
    else ctx.drawImage(output.canvas, x - r, y - r, 2 * r, 2 * r);
    return true;
  }
  // Kept independent of the DOM so drawing and depth can be tested directly.
  render(obj, pose, clock = 0, size = 384, crop) {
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
    const { width = size, height = size, left = 0, top = 0 } = crop || {};
    if (this.frame?.width !== width || this.frame.height !== height)
      this.frame = {
        width, height,
        pixels: new Uint8ClampedArray(width * height * 4),
        z: new Float32Array(width * height),
      };
    this.frame.size = size;
    const period = rotationHours(key, obj);
    const spin = spinAt(period, clock, size);
    const rotation = {
      yaw: pose.yaw + (firstMeridian[key] || 0) - spin,
      lat: pose.lat,
      roll: pose.roll,
    };
    const stamp = [id, size, left, top, rotation.yaw, rotation.lat, rotation.roll, obj.sunAngle, obj.plain].join("/");
    this.frame.changed = this.frame.stamp !== stamp;
    if (this.frame.changed) {
      raster(this.frame, shape, rotation, obj, left, top);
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

// The four small-body cards that also appear in belt-data.js omit the
// catalog's geometric albedo. Keep the same JPL values on both routes
// without importing the entire orbit table at startup. Covered by parity tests.
const cardAlbedo = { 4: .4228, 243: .262, 253: .0436, 951: .246 };

// A set bit identifies the vertex opposite an unmatched directed edge.
// Never weld, relocate or add vertices to a published shape.
function boundaryMasks(faces) {
  const unmatched = new Map();
  const masks = new Uint8Array(faces.length / 3);
  for (let i = 0; i < faces.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = faces[i + (j + 1) % 3], b = faces[i + (j + 2) % 3];
      if (!unmatched.delete(b * 65536 + a)) unmatched.set(a * 65536 + b, i + j);
    }
  }
  for (const j of unmatched.values()) masks[Math.floor(j / 3)] |= 1 << (j % 3);
  return masks;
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
  // A very short edge between long triangles can produce a bright line
  // when its endpoints collect light from different faces. Share normals
  // along DAMIT edges spanning at most one pixel at 512 px diameter. This
  // model-space threshold stays fixed during zoom. Preserve fine edges in
  // spacecraft and other meshes, joining only exact coincidences there.
  const archive = source?.p && solution(key, obj);
  const boundary = openFits.has(archive?.[0]) ? boundaryMasks(faces) : null;
  const limitSquared = archive ? (1 / 256) ** 2 : 0;
  const collapsed = new Map();
  function join(a,b) {
    const left = collapsed.get(a), right = collapsed.get(b);
    if (left && left === right) return;
    const group = left || new Set([a]);
    collapsed.set(a,group);
    for (const point of right || [b]) {
      group.add(point);
      collapsed.set(point,group);
    }
  }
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
    if (ux*ux + uy*uy + uz*uz <= limitSquared) join(a,b);
    if (vx*vx + vy*vy + vz*vz <= limitSquared) join(a,c);
    if ((ux-vx)**2 + (uy-vy)**2 + (uz-vz)**2 <= limitSquared) join(b,c);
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
  for (const group of new Set(collapsed.values())) {
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (const vertex of group) sum += normal[vertex+axis];
      for (const vertex of group) normal[vertex+axis] = sum;
    }
  }
  const seed = obj.number || records.get(key)?.[0] || (key === "phobos" ? 401 : 402);
  for (let i = 0; i < normal.length; i += 3) {
    let length = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    // One unmatched fan in Prymno winds inward. Both open solutions are
    // convex, so orient their lighting away from the interior origin.
    if (boundary && normal[i]*p[i]+normal[i+1]*p[i+1]+normal[i+2]*p[i+2] < 0)
      length = -length;
    normal[i] /= length;
    normal[i + 1] /= length;
    normal[i + 2] /= length;
  }
  const rec = records.get(key);
  const diameter = obj.diameter ?? (cardAlbedo[seed] != null ? obj.sizeKm : undefined);
  const value = 144 + Math.min(88, 175 * Math.sqrt(obj.albedo ?? cardAlbedo[seed] ?? 0.1));
  const bands = spectra[obj.number || rec?.[0]];
  const color = bands ? spectralTint(bands, value) : rec?.[3] || [value,value,value];
  return {
    count,
    p,
    normal,
    faces,
    boundary,
    tone,
    seed,
    color,
    rough: source?.bytes ? rec?.[4] || 1 : 0,
    grid: !source,
    view: new Float32Array(count * 6),
    // Vary the illustrative grain mix by scale. These are display
    // materials and never perturb the source vertices or depth map.
    terrain: key === "bennu" ? 3 : diameter < 45 ? 2 :
      diameter < 110 || key === "eros" ? 1 : 0,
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
function detail(terrain) {
  if (textures.has(terrain)) return textures.get(terrain);
  const next = rng([8573, 4339, 3793, 136][terrain]),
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
  for (let i = 0; i < [1050, 1750, 3200, 4600][terrain]; i++) {
    const boulders = next() < [0.07, .48, .88, 1][terrain];
    const x = next() * 512,
      y = next() * 512;
    const radius = 1 + Math.pow(next(), 8) * (boulders ? 6 : [14,9,7,6][terrain]);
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
  textures.set(terrain, detail);
  return detail;
}

// A tile contains two height derivatives and relative reflectance. The
// dot product uses the local tangent light, so small features relight too.
function grain(tile, u, v, a, b, light) {
  const x = Math.floor(u), y = Math.floor(v), fx = u-x, fy = v-y;
  const i = (y & 511)*1536, j = ((y+1) & 511)*1536;
  const l = 3*(x & 511), r = 3*((x+1) & 511);
  const ll = i+l, lr = i+r, ul = j+l, ur = j+r;
  const f = (1-fx)*(1-fy), g = fx*(1-fy), h = (1-fx)*fy, k = fx*fy;
  const du = f*tile[ll]+g*tile[lr]+h*tile[ul]+k*tile[ur];
  const dv = f*tile[ll+1]+g*tile[lr+1]+h*tile[ul+1]+k*tile[ur+1];
  const albedo = f*tile[ll+2]+g*tile[lr+2]+h*tile[ul+2]+k*tile[ur+2];
  return 1.65*(du*a+dv*b) + light*(albedo-1)*1.8;
}

function grainSlope(tile,u,v,w,tx,ty,tz,wx,wy,wz,light) {
  return (wx > .002 ? wx * grain(tile,v,w,ty,tz,light) : 0) +
    (wy > .002 ? wy * grain(tile,w,u,tz,tx,light) : 0) +
    (wz > .002 ? wz * grain(tile,u,v,tx,ty,light) : 0);
}

function sunlightDepth(frame, view, faces, size) {
  if (frame.sun?.length !== size * size) frame.sun = new Float32Array(size * size);
  const map = frame.sun;
  map.fill(-Infinity);
  for (let i=0; i<faces.length; i+=3) {
    const a = 6*faces[i]+3, b = 6*faces[i+1]+3, c = 6*faces[i+2]+3;
    const x = view[a], y = view[a+1];
    const u = view[b]-x, v = view[b+1]-y;
    const s = view[c]-x, t = view[c+1]-y;
    const det = u*t-v*s;
    if (det >= -1e-9) continue;
    const left = Math.ceil(x+Math.min(0,u,s)), right = Math.floor(x+Math.max(0,u,s));
    const top = Math.ceil(y+Math.min(0,v,t)), bottom = Math.floor(y+Math.max(0,v,t));
    for (let row=top; row<=bottom; row++) {
      let beta = ((left-x)*t-(row-y)*s)/det;
      let gamma = ((row-y)*u-(left-x)*v)/det;
      for (let col=left; col<=right; col++,beta+=t/det,gamma-=v/det) {
        if (beta<0 || gamma<0 || beta+gamma>1) continue;
        const z = (1-beta-gamma)*view[a+2]+beta*view[b+2]+gamma*view[c+2];
        const offset = row*size+col;
        if (z>map[offset]) map[offset]=z;
      }
    }
  }
  return map;
}

function visibility(map,size,u,v,depth,ndl) {
  const x=Math.floor(u), y=Math.floor(v), i=y*size+x;
  // Slope-scaled bias keeps a tilted surface from shadowing itself.
  const z=depth+(1+2.8/Math.max(.12,ndl))/size;
  const a=u-x, b=v-y;
  return (1-b)*((1-a)*(map[i]<=z)+a*(map[i+1]<=z)) +
    b*((1-a)*(map[i+size]<=z)+a*(map[i+size+1]<=z));
}

// Nearest point along an edge, or -1 if the pixel is outside the allowed
// subpixel footprint. Check both endpoints even on grazing projections.
function edgeWeight(x, y, dx, dy, pad) {
  const t = Math.max(0, Math.min(1, (x*dx + y*dy) / (dx*dx + dy*dy)));
  const u = x - t*dx, v = y - t*dy;
  return u*u + v*v <= pad*pad ? t : -1;
}

// Orthographic software rasterization keeps the exact same 3D geometry,
// shading and visibility on devices where WebGL is unavailable.
function raster(frame, model, pose, obj, offsetX, offsetY) {
  const { size, width, height, pixels, z } = frame;
  const {
    p,
    normal,
    count,
    view,
    seed,
    tone,
    faces,
    color,
    rough,
    terrain,
  } = model;
  const X = viewVector(pose, { x: 1, y: 0, z: 0 });
  const Y = viewVector(pose, { x: 0, y: 1, z: 0 });
  const Z = viewVector(pose, { x: 0, y: 0, z: 1 });
  const azimuth = (obj.sunAngle ?? -57) * Math.PI / 180;
  const sa = Math.sin(azimuth), ca = Math.cos(azimuth);
  const rise = .36, horizontal = Math.sqrt(1 - rise * rise);
  const light = axis => (sa * axis.x + ca * axis.depth) * horizontal - rise * axis.y;
  const lx = light(X), ly = light(Y), lz = light(Z);
  const half = (size - 1) * 0.5;
  const decorated = !obj.plain && !obj.diameterOnly;
  const material = decorated && size >= 96 ? detail(terrain) : null;
  const relief = (rough ? rough * .64 : .79 + (seed * .4512 % .22)) * Math.min(1, size / 265);
  const grainScale = 116 + (seed * 73 % 115);
  const spacing = half / grainScale;
  const ox = seed * 193 % 512, oy = seed * 379 % 512, oz = seed * 211 % 512;
  const sunSize = Math.min(size,384);
  const sunHalf = (sunSize - 3) * .5;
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
    const east = view[k] / half - 1, south = view[k+1] / half - 1;
    const forward = sa * east + ca * view[k+2];
    view[k+3] = 1 + sunHalf * (1 + ca * east - sa * view[k+2]);
    view[k+4] = 1 + sunHalf * (1 + rise * forward + horizontal * south);
    view[k+5] = forward * horizontal - rise * south;
  }
  // Convex catalog solutions cannot shadow themselves. Reserve the second
  // depth pass for concave reconstructions, flyby shapes and the binary.
  const shadows = size >= 128 && (rough || obj.number === 90 ||
    (beltFits[obj.number]?.mesh && obj.number !== 92));
  const map = shadows ? sunlightDepth(frame, view, faces, sunSize) : null;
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
    // Offset only the camera pass. Offscreen geometry may cast a shadow
    // within the crop and must stay in the full sunlight depth map.
    const x0 = view[a] - offsetX,
      y0 = view[a + 1] - offsetY,
      x1 = view[b] - offsetX,
      y1 = view[b + 1] - offsetY,
      x2 = view[c] - offsetX,
      y2 = view[c + 1] - offsetY;
    const du = x1 - x0,
      dv = y1 - y0,
      eu = x2 - x0,
      ev = y2 - y0;
    const den = du * ev - dv * eu;
    if (den >= -1e-9) continue; // Screen y is down.
    // Independently quantized edges at a T-junction can straddle a pixel
    // center. Allow two packed coordinate steps, never over 1/8 px.
    const mask = model.boundary?.[i / 3];
    const pad = mask ? Math.min(.125, 2 * half / 32767) : 0;
    const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - pad)),
      right = Math.min(width - 1, Math.floor(Math.max(x0, x1, x2) + pad));
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - pad)),
      bottom = Math.min(height - 1, Math.floor(Math.max(y0, y1, y2) + pad));
    if (top > bottom || left > right) continue;
    const ia = ai * 3, ib = bi * 3, ic = ci * 3;
    const d1 = ev / den,
      d2 = -dv / den;
    for (let y = top; y <= bottom; y++) {
      let v = ((left - x0) * ev - (y - y0) * eu) / den;
      let w = ((y - y0) * du - (left - x0) * dv) / den;
      let index = y * width + left;
      for (let x = left; x <= right; x++, v += d1, w += d2, index++) {
        let alpha = 1 - v - w, beta = v, gamma = w;
        if (alpha < -1e-6 || beta < -1e-6 || gamma < -1e-6) {
          if (!mask) continue;
          // Sample on the segment to avoid extrapolating depth or light.
          let t;
          if ((mask & 1) && (t = edgeWeight(x-x1,y-y1,x2-x1,y2-y1,pad)) >= 0) {
            alpha = 0; beta = 1-t; gamma = t;
          } else if ((mask & 2) && (t = edgeWeight(x-x0,y-y0,eu,ev,pad)) >= 0) {
            alpha = 1-t; beta = 0; gamma = t;
          } else if ((mask & 4) && (t = edgeWeight(x-x0,y-y0,du,dv,pad)) >= 0) {
            alpha = 1-t; beta = t; gamma = 0;
          } else continue;
        }
        const depth =
          alpha * view[a + 2] + beta * view[b + 2] + gamma * view[c + 2];
        if (depth <= z[index]) continue;
        z[index] = depth;
        // Interpolate and renormalize the normal at the pixel. Interpolating
        // lit vertex colors would flatten highlights on sparse survey meshes.
        let nx = alpha*normal[ia]+beta*normal[ib]+gamma*normal[ic];
        let ny = alpha*normal[ia+1]+beta*normal[ib+1]+gamma*normal[ic+1];
        let nz = alpha*normal[ia+2]+beta*normal[ib+2]+gamma*normal[ic+2];
        const inv = 1 / Math.sqrt(nx*nx+ny*ny+nz*nz+1e-12);
        nx *= inv; ny *= inv; nz *= inv;
        const ndl = nx*lx + ny*ly + nz*lz;
        const facing = Math.max(0,nx*X.depth + ny*Y.depth + nz*Z.depth);
        const shade = !decorated && model.grid ? 1 : alpha*tone[ai]+beta*tone[bi]+gamma*tone[ci];
        let illumination = ndl;
        if (material && ndl > -.24) {
          // Blend three local projections. Coordinates stay attached to the
          // rotating body and work at the poles and on disconnected meshes.
          const u = ox+grainScale*(alpha*p[ia]+beta*p[ib]+gamma*p[ic]);
          const v = oy+grainScale*(alpha*p[ia+1]+beta*p[ib+1]+gamma*p[ic+1]);
          const w = oz+grainScale*(alpha*p[ia+2]+beta*p[ib+2]+gamma*p[ic+2]);
          const tx = lx-ndl*nx, ty = ly-ndl*ny, tz = lz-ndl*nz;
          const wx = nx*nx*nx*nx, wy = ny*ny*ny*ny, wz = nz*nz*nz*nz;
          const total = wx+wy+wz;
          let slope = grainSlope(material,u,v,w,tx,ty,tz,wx,wy,wz,ndl);
          // A second, finer band of the illustrative material becomes
          // visible only where the projected grain spans several pixels.
          // It perturbs the lighting alone, never the archived positions,
          // measured reflectance, depth, silhouette or Geometry only view.
          const footprint = spacing * facing;
          if (footprint > 3) {
            const weight = .52 * Math.min(1,(footprint-3)/3);
            slope += weight * grainSlope(material,u*4.17,v*4.17,w*4.17,tx,ty,tz,wx,wy,wz,0);
          }
          illumination += relief * Math.min(1, Math.max(0,(ndl+.24)*3.3)) * slope / total;
        }
        const direct = Math.max(0,illumination);
        const shadow = map && direct > 0 ? visibility(map,sunSize,
          alpha*view[a+3]+beta*view[b+3]+gamma*view[c+3],
          alpha*view[a+4]+beta*view[b+4]+gamma*view[c+4],
          alpha*view[a+5]+beta*view[b+5]+gamma*view[c+5],ndl) : 1;
        // Approximate dusty scattering with a Lommel-Seeliger and diffuse
        // mixture. A small inspection fill keeps the night limb readable.
        const diffuse = .66*direct + .6*direct/(direct+facing+.18);
        const radiance = shade * (.042 + .054*(1-facing) +
          shadow * (.53*diffuse + .44*Math.sqrt(diffuse)));
        // Roll off highlights instead of clipping the sunward slope.
        const intensity = radiance / (1 + .125 * radiance * radiance);
        const at = index * 4;
        pixels[at] = red * intensity;
        pixels[at + 1] = green * intensity + 2;
        pixels[at + 2] = blue * intensity + 6;
        pixels[at + 3] = 255;
      }
    }
  }
}
