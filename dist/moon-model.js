import { polarSurface } from "./polar-surface.js";
import { atmosphereOf } from "./atmospheres.js";
import { basis, ellipsoid, unpackMimas } from "./moon-geometry.js";
import { MeshPass } from "./moon-shader.js";
import { rasterWindow } from "./raster-window.js";
import { loadModelImage, modelAsset, textureStatus } from "./model-loading.js";

const images = new Map(),
  meshes = new Map(),
  projections = new Map();
const pixels = new WeakMap();
let gpu, mimas;
export function loadSurface(key, img = new Image()) {
  return loadModelImage("./assets/models/" + key + ".webp", img);
}
// Keep six settled maps or the visible gallery, whichever is larger.
// Pending decodes have their own 15 s
// deadline, so leaving and returning can share the same in-flight image.
const recovered = new WeakSet();
let recentDetail;
const visible = new Set();
let gallery = false;
// Only a magnified chapter draws more than six large maps at once. Collect
// the maps actually requested by this frame, including Mimas's second map.
// A model settling after a navigation uses the latest visibility set.
export function beginMoonGallery() {
  visible.clear();
  gallery = true;
}
export function finishMoonGallery(keep = true) {
  gallery = false;
  if (!keep) visible.clear();
  trimDetails();
}
function trimDetails() {
  let settled = 0;
  const candidates = [];
  for (const [key, asset] of images) {
    if (key.endsWith("-small") || asset.state === "loading") continue;
    settled++;
    if (!visible.has(key)) candidates.push(key);
  }
  // Map iteration is oldest first. Returning to thumbnails or leaving
  // the collection restores the six-map budget without another download.
  for (let i = 0; i < candidates.length && settled > 6; i++, settled--)
    images.delete(candidates[i]);
}
function imageAsset(key) {
  const detail = !key.endsWith("-small");
  if (gallery && detail) visible.add(key);
  let asset = images.get(key);
  if (!asset) {
    asset = loadSurface(key);
    images.set(key, asset);
    if (detail) asset.ready.then(trimDetails);
  } else if (detail && key !== recentDetail) {
    images.delete(key);
    images.set(key, asset);
  }
  if (detail) recentDetail = key;
  return asset;
}
function assetsForMoon(id, large) {
  const preview = imageAsset(id + "-small");
  const detail = large ? imageAsset(id) : null;
  if (id === "mimas") {
    mimas ??= modelAsset("./mimas-mesh.js", async (path) =>
      unpackMimas(await import(path)),
    );
    if (large) imageAsset("mimas-normal");
  }
  return { preview, detail };
}
// Only a dual loss gets an automatic second attempt. Keep a working
// preview during an HD outage and never double an already expired deadline.
function recoverPair(preview, detail) {
  if (preview.state !== "unavailable" || detail?.state !== "unavailable" ||
      preview.timedOut || detail.timedOut || recovered.has(preview) ||
      globalThis.navigator?.onLine === false) return;
  recovered.add(preview);
  preview.retry();
  detail.retry().then(trimDetails);
}
function status(id, { preview, detail }) {
  if (id === "mimas" && mimas.state === "unavailable") return "unavailable";
  // A small marker may use a detail image already in memory. Never fetch
  // the large file just for a marker.
  const map = detail || images.get(id);
  if (preview.state === "unavailable" && (!map || map.state === "unavailable"))
    return "unavailable";
  if (!(preview.image || map?.image) || (id === "mimas" && !mimas.value))
    return "loading";
  return "ready";
}
export function moonStatus(id, large = false) {
  const maps = assetsForMoon(id, large);
  if (large) recoverPair(maps.preview, maps.detail);
  return status(id, maps);
}
export async function prepareMoon(id, large = false) {
  const maps = assetsForMoon(id, large);
  const { preview, detail } = maps;
  await Promise.all([
    preview.ready,
    detail?.ready,
    id === "mimas" ? mimas.ready : null,
    id === "mimas" && large ? imageAsset("mimas-normal").ready : null,
  ]);
  if (large && images.get(id) === detail) {
    recoverPair(preview, detail);
    if (preview.retrying || detail.retrying) await Promise.all([preview.ready, detail.ready]);
  }
  // Inspect the captured assets. A late completion must not re-request
  // an evicted map or promote a stale visit ahead of the current one.
  return status(id, maps);
}
export function moonDetailStatus(id) {
  return textureStatus([
    images.get(id),
    id === "mimas" ? images.get("mimas-normal") : null,
  ]);
}
export function retryMoon(id, detailOnly = false) {
  const { preview, detail } = assetsForMoon(id, true);
  if (!detailOnly) {
    recovered.add(preview);
    preview.retry();
  }
  detail.retry().then(trimDetails);
  if (id === "mimas") {
    if (!detailOnly) mimas.retry();
    imageAsset("mimas-normal").retry().then(trimDetails);
  }
}

function samples(img, diameter) {
  // The projected width of one turn near the equator is π × diameter.
  // A smaller mip avoids picking isolated bright craters between pixels.
  // Build levels lazily. Evict them with the associated decoded image.
  const sourceWidth = img.naturalWidth || img.width;
  const cap = 2 ** Math.round(Math.log2(Math.max(64, diameter * Math.PI)));
  const width = Math.min(sourceWidth, cap, 2048);
  if (!pixels.has(img)) pixels.set(img, new Map());
  const levels = pixels.get(img);
  if (!levels.has(width)) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.max(1, Math.round(width * (img.naturalHeight || img.height) / sourceWidth));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, canvas.height);
    levels.set(width, ctx.getImageData(0, 0, width, canvas.height));
    canvas.width = 0;
  }
  return levels.get(width);
}
// Same key light, terminator and limb response as moon-shader.js.
// Tabulate the two powers once so the inner loop needs no exponentiation.
const inverseLength = 1 / Math.hypot(.61, .49, .68);
const days = Float32Array.from({ length: 4097 }, (_, i) => (i / 4096) ** .59);
const edges = Float32Array.from({ length: 4097 }, (_, i) => (1 - i / 4096) ** 2.9);

function sample(tex, u, v, result) {
  const { data, width: w, height: h } = tex;
  const tx = (u - Math.floor(u)) * w - .5;
  const ty = Math.max(0, Math.min(h - 1, v * h - .5));
  const col = Math.floor(tx), row = Math.floor(ty);
  const fx = tx - col, fy = ty - row;
  const left = 4 * (row * w + (col < 0 ? w - 1 : col));
  const right = 4 * (row * w + (col + 1 === w ? 0 : col + 1));
  const step = row === h - 1 ? 0 : 4 * w;
  for (let j = 0; j < 3; j++) {
    const l = left + j, r = right + j;
    result[j] = (data[l] * (1 - fx) + data[r] * fx) * (1 - fy)
      + (data[l + step] * (1 - fx) + data[r + step] * fx) * fy;
  }
}

// Orthographic triangle projection, including the original Mimas normals.
// The albedo and normal map may have different resolutions.
export function rasterMoon(mesh, m, tex, id, size, out, gain = 1, area = {}, relief) {
  const { vertex: v, index: ix } = mesh;
  const { height = size, u = -1, v: topEdge = 1, du = 2, dv = 2 } = area;
  const p = new Float32Array(v.length / 2),
    n = new Float32Array(p.length),
    rgb = new Float32Array(3),
    depth = new Float32Array(size * height);
  depth.fill(-Infinity);
  const extentX = 0.982 * size / du, extentY = 0.982 * height / dv;
  const midX = -u * size / du - 0.5, midY = topEdge * height / dv - 0.5;
  for (let i = 0; i < v.length; i += 8) {
    const j = i / 2,
      x = v[i],
      y = v[i + 1],
      z = v[i + 2],
      nx = v[i + 3],
      ny = v[i + 4],
      nz = v[i + 5];
    p[j] = midX + extentX * (x * m[0] + y * m[1] + z * m[2]);
    p[j + 1] = midY - extentY * (x * m[3] + y * m[4] + z * m[5]);
    p[j + 2] = x * m[6] + y * m[7] + z * m[8];
    n[j] = nx * m[0] + ny * m[1] + nz * m[2];
    n[j+1] = nx * m[3] + ny * m[4] + nz * m[5];
    n[j+2] = nx * m[6] + ny * m[7] + nz * m[8];
  }
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 4,
      b = ix[i + 1] * 4,
      c = ix[i + 2] * 4,
      x = p[a],
      y = p[a + 1],
      u = p[b] - x,
      r = p[b + 1] - y,
      s = p[c] - x,
      t = p[c + 1] - y;
    const d = u * t - r * s;
    if (Math.abs(d) < 1e-7) continue;
    const left = Math.max(0, Math.ceil(Math.min(x, p[b], p[c]))),
      right = Math.min(size - 1, Math.floor(Math.max(x, p[b], p[c])));
    const top = Math.max(0, Math.ceil(Math.min(y, p[b + 1], p[c + 1]))),
      bottom = Math.min(height - 1, Math.floor(Math.max(y, p[b + 1], p[c + 1])));
    if (left > right || top > bottom) continue;
    let ux, uy, uz, vx, vy, vz;
    if (relief) {
      // Cofactors of the screen-space UV derivatives. The common scale
      // cancels when normalized. Canvas Y runs opposite to WebGL Y.
      const sign = d < 0 ? 1 : -1;
      const ub = sign * (v[b*2+6] - v[a*2+6]), uc = sign * (v[c*2+6] - v[a*2+6]);
      const vb = sign * (v[b*2+7] - v[a*2+7]), vc = sign * (v[c*2+7] - v[a*2+7]);
      ux = (ub * s - uc * u) / extentX;
      uy = (uc * r - ub * t) / extentY;
      uz = ub * (p[c+2] - p[a+2]) - uc * (p[b+2] - p[a+2]);
      vx = (vb * s - vc * u) / extentX;
      vy = (vc * r - vb * t) / extentY;
      vz = vb * (p[c+2] - p[a+2]) - vc * (p[b+2] - p[a+2]);
    }
    for (let py = top; py <= bottom; py++)
      for (let px = left; px <= right; px++) {
        const B = ((px - x) * t - (py - y) * s) / d,
          C = ((py - y) * u - (px - x) * r) / d,
          A = 1 - B - C;
        if (A < -0.00001 || B < -0.00001 || C < -0.00001) continue;
        const dst = py * size + px,
          z = A * p[a + 2] + B * p[b + 2] + C * p[c + 2];
        if (z <= depth[dst]) continue;
        depth[dst] = z;
        const fu = A * v[a * 2 + 6] + B * v[b * 2 + 6] + C * v[c * 2 + 6],
          fv = A * v[a * 2 + 7] + B * v[b * 2 + 7] + C * v[c * 2 + 7];
        let nx = A*n[a] + B*n[b] + C*n[c],
          ny = A*n[a+1] + B*n[b+1] + C*n[c+1],
          nz = A*n[a+2] + B*n[b+2] + C*n[c+2];
        if (relief) {
          sample(relief, fu, fv, rgb);
          const tx = uy*nz - uz*ny, ty = uz*nx - ux*nz, tz = ux*ny - uy*nx;
          const bx = vy*nz - vz*ny, by = vz*nx - vx*nz, bz = vx*ny - vy*nx;
          const k = .82 * Math.sqrt((nx*nx + ny*ny + nz*nz) /
            Math.max(tx*tx + ty*ty + tz*tz, bx*bx + by*by + bz*bz, 1e-30));
          const rx = (rgb[0] - 127.5)*k, ry = (rgb[1] - 127.5)*k, rz = rgb[2] - 127.5;
          nx = nx*rz + tx*rx + bx*ry;
          ny = ny*rz + ty*rx + by*ry;
          nz = nz*rz + tz*rx + bz*ry;
        }
        const unit = 1 / Math.sqrt(nx*nx + ny*ny + nz*nz || 1);
        const diffuse = (-.61*nx + .49*ny + .68*nz) * unit * inverseLength;
        const day = days[Math.round(4096 * Math.max(0, diffuse))];
        const edge = edges[Math.round(4096 * Math.max(0, nz*unit))];
        const rim = edge * (.055 + .09 * day) * 255;
        const sun = Math.min(1, Math.max(0, (diffuse + .4) / .95));
        const haze = id === "titan" ? edge * (.2 + .8 * sun*sun*(3 - 2*sun)) * 255 : 0;
        const factor = (.093 + 1.08 * day) * gain;
        sample(tex, fu, fv, rgb);
        out[dst * 4] = factor*rgb[0] + .25*rim + .29*haze;
        out[dst * 4 + 1] = factor*rgb[1] + .38*rim + .39*haze;
        out[dst * 4 + 2] = factor*rgb[2] + .53*rim + .5*haze;
        out[dst * 4 + 3] = 255;
      }
  }
  return out;
}
function pass() {
  if (gpu === undefined) {
    const canvas = document.createElement("canvas");
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      gpu = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      gpu = undefined;
    });
    try {
      gpu = new MeshPass(canvas);
    } catch (err) {
      console.warn("Moon projection switched to software", err.message);
      gpu = null;
    }
  }
  return gpu;
}
export function drawMoon(ctx, id, x, y, r, pose, detail = false, inMotion = false) {
  if (r < 0.5) return;
  const large = detail || r > 74;
  if (moonStatus(id, large) !== "ready") return false;
  const preview = images.get(id + "-small").image,
    full = (large || !preview) && images.get(id)?.image,
    albedo = polarSurface(id, full || preview);
  const useMesh = id === "mimas" && mimas.value;
  const relief = useMesh && large && imageAsset("mimas-normal").image;
  const lod = large ? 144 : r > 27 ? 48 : 24;
  const key = id + "/" + lod;
  if (!useMesh && !meshes.has(key)) meshes.set(key, ellipsoid(id, lod));
  const mesh = useMesh || meshes.get(key);
  // Display exposure, shared by both renderers. The generic gain clipped
  // large patches of the bright southern ice in the Voyager mosaic.
  const b = basis(pose);
  const gain = id === "triton" ? 0.96 : id === "miranda" ? 1.48 : id === "titan" ? 1 : 1.15;
  const air = atmosphereOf(id);
  if (air?.strength) {
    const edge = ctx.createRadialGradient(x,y,r*.97,x,y,r*1.10);
    const rgb = air.rgb.join(",");
    edge.addColorStop(0, "rgba("+rgb+","+air.strength+")");
    edge.addColorStop(.45, "rgba("+rgb+","+air.strength*.34+")");
    edge.addColorStop(1, "rgba("+rgb+",0)");
    ctx.save();
    ctx.fillStyle = edge;
    ctx.fillRect(x-1.1*r,y-1.1*r,2.2*r,2.2*r);
    ctx.restore();
  }
  const radius = r / 0.982;
  const pixelSize = Math.ceil(r * 2.1 * Math.min(2, ctx.getTransform().a || 1));
  const close = large && pixelSize > 700;
  const draw = (canvas, area) =>
    ctx.drawImage(canvas, area?.left ?? x - radius, area?.top ?? y - radius,
      area?.w ?? 2 * radius, area?.h ?? 2 * radius);
  if (albedo && large) {
    const pipeline = pass();
    const area = pipeline?.gl && close
      ? rasterWindow(ctx, x, y, radius, radius, 2560000)
      : null;
    if (pipeline?.gl && close && !area) return true;
    const size = Math.max(256, Math.ceil(pixelSize / 64) * 64);
    if (
      pipeline?.draw(
        id,
        mesh,
        b,
        albedo,
        relief,
        gain,
        size,
        area,
      )
    ) {
      draw(pipeline.canvas, area);
      return true;
    }
  }
  // Use one shared close-up buffer. Keep the per-moon caches for small
  // orbit markers that appear together, never twelve full-screen rasters.
  const cacheId = detail ? "focus" : id;
  let cache = projections.get(cacheId);
  let area = null;
  if (close) {
    const now = performance.now(), last = cache?.view;
    const moving = last && last.id === id && (
      Math.abs(x - last.x) + Math.abs(y - last.y) + Math.abs(r - last.r) +
      r * (Math.abs(pose.lat - last.lat) + Math.abs(pose.yaw - last.yaw) +
        Math.abs(pose.roll - last.roll)) > 1
    );
    const until = moving ? now + 155 : last?.until;
    area = rasterWindow(ctx, x, y, radius, radius, inMotion ? 86000 : now < until ? 230000 : 1000000);
    if (!area) return true;
    cache ??= {};
    cache.view = { id, x, y, r, yaw: pose.yaw, lat: pose.lat, roll: pose.roll, until };
  }
  const size = area?.width ?? Math.max(24, Math.ceil(Math.min(pixelSize, inMotion ? 256 : Infinity) / 8) * 8);
  const height = area?.height ?? size;
  const k = Math.max(20, size * 0.77, close ? r * 1.5 : 0),
    stamp = [
      id,
      size,
      height,
      area && [area.u, area.v, area.du, area.dv].map((v) => Math.round(v * k)),
      !!albedo,
      !!full,
      !!useMesh,
      !!relief,
      Math.round(k * pose.yaw),
      Math.round(k * pose.lat),
      Math.round(k * pose.roll),
    ].join("/");
  if (cache?.stamp !== stamp) {
    const canvas = cache?.canvas || document.createElement("canvas"),
      context = canvas.getContext("2d");
    if (canvas.width !== size) canvas.width = size;
    if (canvas.height !== height) canvas.height = height;
    const output = context.createImageData(size, height);
    rasterMoon(mesh, b, samples(albedo, pixelSize), id, size, output.data, gain, area ?? {},
      relief && samples(relief, pixelSize));
    context.putImageData(output, 0, 0);
    projections.set(cacheId, (cache = { stamp, canvas, view: cache?.view }));
  }
  draw(cache.canvas, area);
  return true;
}
