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
// Keep six settled detail maps. Pending decodes have their own 15 s
// deadline, so leaving and returning can share the same in-flight image.
const recovered = new WeakSet();
let recentDetail;
function trimDetails() {
  let settled = 0;
  for (const [key, asset] of [...images].reverse()) {
    if (key.endsWith("-small") || asset.state === "loading") continue;
    if (++settled > 6) images.delete(key);
  }
}
function imageAsset(key) {
  const detail = !key.endsWith("-small");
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

function samples(img) {
  if (!pixels.has(img)) {
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    const width = (canvas.width = Math.min(img.naturalWidth || img.width, 2048)),
      height = (canvas.height = (width * (img.naturalHeight || img.height)) / (img.naturalWidth || img.width));
    ctx.drawImage(img, 0, 0, width, height);
    pixels.set(img, ctx.getImageData(0, 0, width, height));
    canvas.width = 0;
  }
  return pixels.get(img);
}
// Textured, depth-tested triangle projection. Used for map markers and in
// browsers that cannot create a WebGL context. Orthographic interpolation
// of both UV coordinates and vertex radiance is linear in screen space.
export function rasterMoon(mesh, m, tex, id, size, out, gain = 1, area = {}) {
  const { vertex: v, index: ix } = mesh;
  const { height = size, u = -1, v: topEdge = 1, du = 2, dv = 2 } = area;
  const p = new Float32Array(v.length / 2),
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
    const light =
      -0.59 * (nx * m[0] + ny * m[1] + nz * m[2]) +
      0.48 * (nx * m[3] + ny * m[4] + nz * m[5]) +
      0.65 * (nx * m[6] + ny * m[7] + nz * m[8]);
    p[j + 3] = (0.095 + 1.08 * Math.pow(Math.max(0, light), 0.59)) * gain;
  }
  const { data, width: w, height: h } = tex;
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
        // Match LINEAR filtering at texel centres, wrapping longitude but
        // clamping latitude. Interpolation adds no unobserved surface detail.
        const tx = (fu - Math.floor(fu)) * w - 0.5;
        const ty = Math.max(0, Math.min(h - 1, fv * h - 0.5));
        const col = Math.floor(tx), row = Math.floor(ty);
        const fx = tx - col, fy = ty - row;
        const leftPixel = 4 * (row * w + (col < 0 ? w - 1 : col));
        const rightPixel = 4 * (row * w + (col + 1 === w ? 0 : col + 1));
        const step = row === h - 1 ? 0 : 4 * w;
        const factor = A * p[a + 3] + B * p[b + 3] + C * p[c + 3];
        for (let j = 0; j < 3; j++) {
          const l = leftPixel + j, r = rightPixel + j;
          out[dst * 4 + j] = factor * (
            (data[l] * (1 - fx) + data[r] * fx) * (1 - fy) +
            (data[l + step] * (1 - fx) + data[r + step] * fx) * fy
          );
        }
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
export function drawMoon(ctx, id, x, y, r, pose, detail = false) {
  if (r < 0.5) return;
  const large = detail || r > 74;
  if (moonStatus(id, large) !== "ready") return false;
  const preview = images.get(id + "-small").image,
    full = (large || !preview) && images.get(id)?.image,
    albedo = polarSurface(id, full || preview);
  const useMesh = id === "mimas" && mimas.value;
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
        useMesh && imageAsset("mimas-normal").image,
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
    area = rasterWindow(ctx, x, y, radius, radius, now < until ? 230000 : 1000000);
    if (!area) return true;
    cache ??= {};
    cache.view = { id, x, y, r, yaw: pose.yaw, lat: pose.lat, roll: pose.roll, until };
  }
  const size = area?.width ?? Math.max(24, Math.ceil(pixelSize / 8) * 8);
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
    rasterMoon(mesh, b, samples(albedo), id, size, output.data, gain, area ?? {});
    context.putImageData(output, 0, 0);
    projections.set(cacheId, (cache = { stamp, canvas, view: cache?.view }));
  }
  draw(cache.canvas, area);
  return true;
}
