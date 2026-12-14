import { atmosphereOf } from "./atmospheres.js";
import { basis, ellipsoid, unpackMimas } from "./moon-geometry.js";
import { MeshPass } from "./moon-shader.js";
import { loadModelImage, modelAsset, textureStatus } from "./model-loading.js";

const images = new Map(),
  meshes = new Map(),
  projections = new Map();
const pixels = new WeakMap();
let gpu, mimas;
export function loadSurface(key, img = new Image()) {
  return loadModelImage("./assets/models/" + key + ".webp", img);
}
function imageAsset(key) {
  if (!images.has(key)) {
    images.set(key, loadSurface(key));
    const detailed = [...images.keys()].filter((k) => !k.endsWith("-small"));
    if (detailed.length > 6) images.delete(detailed[0]);
  }
  return images.get(key);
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
export function moonStatus(id, large = false) {
  const { preview, detail } = assetsForMoon(id, large);
  if (id === "mimas" && mimas.state === "unavailable") return "unavailable";
  if (
    preview.state === "unavailable" &&
    (!detail || detail.state === "unavailable")
  )
    return "unavailable";
  if (!(preview.image || detail?.image) || (id === "mimas" && !mimas.value))
    return "loading";
  return "ready";
}
export async function prepareMoon(id, large = false) {
  const { preview, detail } = assetsForMoon(id, large);
  await Promise.all([
    preview.ready,
    detail?.ready,
    id === "mimas" ? mimas.ready : null,
  ]);
  return moonStatus(id, large);
}
export function moonDetailStatus(id) {
  return textureStatus([
    images.get(id),
    id === "mimas" ? images.get("mimas-normal") : null,
  ]);
}
export function retryMoon(id, detailOnly = false) {
  const { preview, detail } = assetsForMoon(id, true);
  if (!detailOnly) preview.retry();
  detail.retry();
  if (id === "mimas") {
    if (!detailOnly) mimas.retry();
    imageAsset("mimas-normal").retry();
  }
}

function samples(img) {
  if (!pixels.has(img)) {
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    const width = (canvas.width = Math.min(img.naturalWidth, 1536)),
      height = (canvas.height = (width * img.naturalHeight) / img.naturalWidth);
    ctx.drawImage(img, 0, 0, width, height);
    pixels.set(img, ctx.getImageData(0, 0, width, height));
  }
  return pixels.get(img);
}
// Textured, depth-tested triangle projection. Used for map markers and in
// browsers that cannot create a WebGL context. Orthographic interpolation
// of both UV coordinates and vertex radiance is linear in screen space.
export function rasterMoon(mesh, m, tex, id, size, out, gain = 1) {
  const { vertex: v, index: ix } = mesh;
  const p = new Float32Array(v.length / 2),
    depth = new Float32Array(size * size);
  depth.fill(-Infinity);
  const extent = 0.491 * size,
    mid = (size - 1) / 2;
  for (let i = 0; i < v.length; i += 8) {
    const j = i / 2,
      x = v[i],
      y = v[i + 1],
      z = v[i + 2],
      nx = v[i + 3],
      ny = v[i + 4],
      nz = v[i + 5];
    p[j] = mid + extent * (x * m[0] + y * m[1] + z * m[2]);
    p[j + 1] = mid - extent * (x * m[3] + y * m[4] + z * m[5]);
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
      bottom = Math.min(size - 1, Math.floor(Math.max(y, p[b + 1], p[c + 1])));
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
        const src =
          4 *
          (Math.min(h - 1, Math.max(0, Math.floor(fv * h))) * w +
            Math.min(w - 1, Math.max(0, Math.floor(fu * w))));
        const factor = A * p[a + 3] + B * p[b + 3] + C * p[c + 3];
        if (
          id === "miranda" &&
          (fv < 0.495 || (fv < 0.62 && Math.abs(data[src] - 104) < 2))
        ) {
          const line =
            Math.abs(fu * 24 - Math.round(fu * 24)) < 0.022 ||
            Math.abs(fv * 12 - Math.round(fv * 12)) < 0.022;
          out[dst * 4] = (line ? 66 : 33) * factor;
          out[dst * 4 + 1] = (line ? 86 : 43) * factor;
          out[dst * 4 + 2] = (line ? 110 : 55) * factor;
        } else
          for (let j = 0; j < 3; j++) out[dst * 4 + j] = data[src + j] * factor;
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
  const full = large && imageAsset(id).image,
    albedo = full || imageAsset(id + "-small").image;
  const useMesh = id === "mimas" && mimas.value;
  const lod = large ? 144 : r > 27 ? 48 : 24;
  const key = id + "/" + lod;
  if (!useMesh && !meshes.has(key)) meshes.set(key, ellipsoid(id, lod));
  const mesh = useMesh || meshes.get(key);
  const b = basis(pose),
    gain = id === "miranda" ? 1.48 : id === "titan" ? 1 : 1.15;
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
  const draw = (canvas) =>
    ctx.drawImage(canvas, x - radius, y - radius, 2 * radius, 2 * radius);
  const pixelSize = Math.ceil(r * 2.1 * Math.min(2, ctx.getTransform().a || 1));
  if (albedo && large) {
    const size = Math.min(1600, Math.max(256, Math.ceil(pixelSize / 64) * 64));
    const pipeline = pass();
    if (
      pipeline?.draw(
        id,
        mesh,
        b,
        albedo,
        useMesh && imageAsset("mimas-normal").image,
        gain,
        size,
      )
    ) {
      draw(pipeline.canvas);
      return true;
    }
  }
  const size = Math.min(700, Math.max(24, Math.ceil(pixelSize / 8) * 8));
  const k = Math.max(20, size * 0.77),
    stamp = [
      size,
      !!albedo,
      !!full,
      !!useMesh,
      Math.round(k * pose.yaw),
      Math.round(k * pose.lat),
      Math.round(k * pose.roll),
    ].join("/");
  let cache = projections.get(id);
  if (cache?.stamp !== stamp) {
    const canvas = cache?.canvas || document.createElement("canvas"),
      context = canvas.getContext("2d");
    canvas.width = canvas.height = size;
    const output = context.createImageData(size, size);
    rasterMoon(mesh, b, samples(albedo), id, size, output.data, gain);
    context.putImageData(output, 0, 0);
    projections.set(id, (cache = { stamp, canvas }));
  }
  draw(cache.canvas);
  return true;
}
