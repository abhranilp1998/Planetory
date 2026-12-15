// Perspective CPU path for browsers where WebGL context creation fails.
// Use the same camera, imagery, target and layer heights as the shader.
import { flight, flightPose } from "./atmosphere-data.js?v=39";
import { viewExtent } from "./flight-map.js?v=39";
const cache = new WeakMap();
const clamp = (v) => Math.min(1, Math.max(0, v));
const tau = 2 * Math.PI;
function readable(image) {
  if (!image) return null;
  if (!cache.has(image)) {
    const c = document.createElement("canvas");
    const w = (c.width = image.width),
      h = (c.height = image.height);
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0, 0);
    cache.set(image, ctx.getImageData(0, 0, w, h));
  }
  return cache.get(image);
}
const offset = (img, u, v) =>
  4 *
  (Math.min(img.width - 1, Math.floor(clamp(u) * img.width)) +
    img.width * Math.min(img.height - 1, Math.floor(clamp(v) * img.height)));
const mercator = (phi) => Math.asinh(Math.tan(phi)) / tau;
export function flightSoftware(canvas, assets) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let frame;
  return function draw({
    latitude,
    longitude,
    altitude,
    index,
    shells,
    ions,
    orbit,
    maps,
    blend,
    target,
  }) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(1.5, Math.sqrt(180000 / (rect.width * rect.height)));
    const w = Math.round(rect.width * ratio),
      h = Math.round(rect.height * ratio);
    if (!frame || canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      frame = ctx.createImageData(w, h);
    }
    const data = frame.data;
    const earth = readable(assets[0].image),
      clouds = readable(assets[1].image);
    const tiles = maps.map((m, i) => (blend[i] > 0 ? readable(m.image) : null));
    const overview = clamp(Math.log(altitude / 45) / 4.5);
    const {
      origin: o,
      east,
      up,
      look,
      sun,
    } = flightPose(
      latitude,
      longitude + orbit,
      altitude,
      shells ? 0 : overview,
      !shells,
    );
    const [fx, fy] = shells
      ? [0.66 * Math.max(1, w / h), 0.66 * Math.max(1, h / w)]
      : viewExtent(w / h, altitude);
    const focusY = mercator((target[0] * tau) / 360);
    const dist2 = o[0] ** 2 + o[1] ** 2 + o[2] ** 2;
    const sky = Math.exp(-altitude / 12);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = 4 * (i + w * j);
        const u = fx * ((2 * (i + 0.5)) / w - 1),
          v = fy * (1 - (2 * (j + 0.5)) / h);
        const x = look[0] + east[0] * u + up[0] * v,
          y = look[1] + east[1] * u + up[1] * v,
          z = look[2] + east[2] * u + up[2] * v;
        const a = 1 + u * u + v * v,
          b = -(x * o[0] + y * o[1] + z * o[2]);
        const det = b * b - a * (dist2 - 1);
        data[k + 3] = 255;
        if (det <= 0 || b <= 0 || !earth) {
          const glow = Math.exp(-Math.abs(det / a) * 150);
          const star =
            (Math.imul(i + 157 * j, 2654435761) >>> 0) % 1501 === 1 ? 100 : 0;
          data[k] = 2 + sky * 90 + glow * 31 + star;
          data[k + 1] = 5 + sky * 145 + glow * 77 + star;
          data[k + 2] = 13 + sky * 197 + glow * 142 + star;
          continue;
        }
        const t = (b - Math.sqrt(det)) / a;
        const X = o[0] + t * x,
          Y = o[1] + t * y,
          Z = o[2] + t * z;
        const lon = Math.atan2(X, Z) / tau,
          lat = Math.asin(Math.max(-1, Math.min(1, Y)));
        const s = offset(earth, 0.5 + lon, 0.5 - lat / Math.PI);
        const cloud = clouds
          ? clamp(
              (clouds.data[offset(clouds, 0.5 + lon, 0.5 - lat / Math.PI)] -
                48) /
                181,
            ) * 0.74
          : 0;
        const light =
          0.12 +
          0.95 * clamp((sun[0] * X + sun[1] * Y + sun[2] * Z + 0.16) / 0.98);
        const haze = Math.pow(1 - Math.sqrt(det / a), 3) * 0.52;
        for (let c = 0; c < 3; c++)
          data[k + c] =
            light *
              (earth.data[s + c] * (1 - cloud) + 245 * cloud) *
              (1 - haze) +
            haze * (74 + 85 * c);
        for (let m = 0; m < tiles.length; m++) {
          const img = tiles[m];
          if (!img) continue;
          const [cx, cy, sx, sy] = maps[m].transform;
          const delta = lon - target[1] / 360;
          const px = cx + sx * (delta - Math.round(delta)),
            py = cy + sy * (focusY - mercator(lat));
          if (px < 0 || px > 1 || py < 0 || py > 1) continue;
          const q = offset(img, px, py);
          for (let c = 0; c < 3; c++)
            data[k + c] += blend[m] * (img.data[q + c] - data[k + c]);
        }
      }
    ctx.putImageData(frame, 0, 0);
    if (shells) {
      const shell = (r, color, active) => {
        ctx.beginPath();
        ctx.arc(
          w / 2,
          h / 2,
          (r * w) / (2 * fx * Math.sqrt(dist2 - r * r)),
          0,
          tau,
        );
        ctx.lineWidth = active ? 2 : 1;
        ctx.strokeStyle = color + (active ? "dc" : "68");
        ctx.stroke();
      };
      [1.98, 1.65, 1.36, 1.23, 1.1].forEach((r, i) =>
        shell(r, flight[i].color, i === index),
      );
      if (ions) {
        ctx.setLineDash([3, 4]);
        shell(1.3, "#79cfff", true);
        ctx.setLineDash([]);
      }
    }
  };
}
