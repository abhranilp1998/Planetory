import { atmosphereOf } from "./atmospheres.js";
import { exoplanetView } from "./materials.js";
import { figure } from "./orientation.js";
// A cached, lower-resolution spherical projection for browsers without WebGL.
const TAU = 2 * Math.PI;
const textures = new WeakMap();

function bitmap(image) {
  if (image instanceof HTMLCanvasElement) {
    if (!textures.has(image))
      textures.set(
        image,
        image.getContext("2d").getImageData(0, 0, image.width, image.height),
      );
    return textures.get(image);
  }
  if (!image.complete || !image.naturalWidth) return null;
  if (textures.has(image)) return textures.get(image);
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1024, image.naturalWidth);
  canvas.height = Math.max(
    1,
    Math.round((canvas.width * image.naturalHeight) / image.naturalWidth),
  );
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const result = context.getImageData(0, 0, canvas.width, canvas.height);
  textures.set(image, result);
  return result;
}
const bound = (x, min, max) => Math.min(max, Math.max(min, x));
function smoothstep(min, max, v) {
  const t = bound((v - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}
function texel(map, u, v) {
  const row = bound(Math.floor(v * map.height), 0, map.height - 1);
  const col = bound(Math.floor(u * map.width), 0, map.width - 1);
  return (row * map.width + col) * 4;
}
export class SoftwareGlobe {
  draw(context, body, geometry, maps, miniature = false) {
    const [x, y, r, lon, lat, opacity, roll = 0] = geometry;
    const surface = bitmap(maps[0]);
    if (!surface) return false;
    const clouds = maps[1] && bitmap(maps[1]),
      night = maps[2] && bitmap(maps[2]),
      ring = maps[3] && bitmap(maps[3]);
    const thermal = body.letter && !!exoplanetView(body).source;
    const isEarth = body.id === "earth",
      { outer, inner, q } = figure(body.id);
    const air = atmosphereOf(body.id);
    const density = air?.strength ?? 0;
    const scatter = isEarth ? [41,99,194] : air?.rgb;
    const falloff = density && Math.min(air.falloff, Math.max(26, r*.66));
    const extent = outer ? outer + 0.03 : density ? 1.075 : 1.02;
    const size = miniature
      ? Math.min(360, Math.max(16, Math.ceil(r * extent * 0.38) * 8))
      : Math.min(600, Math.max(160, Math.ceil((r * extent) / 16) * 32));
    const quantize = miniature ? Math.max(16, Math.min(200, size * 0.55)) : 240;
    const key = [
      body.id,
      size,
      Math.round(lon * quantize),
      Math.round(lat * quantize),
      Math.round(roll * quantize),
      !!clouds,
      !!night,
      !!ring,
    ].join("/");
    if (this.key !== key || this.lastSurface !== surface) {
      this.lastSurface = surface;
      this.key = key;
      this.canvas ||= document.createElement("canvas");
      this.canvas.width = this.canvas.height = size;
      const target = this.canvas.getContext("2d"),
        out = target.createImageData(size, size);
      const data = out.data,
        sinLat = Math.sin(lat),
        cosLat = Math.cos(lat),
        sinRing = Math.sin(roll),
        cosRing = Math.cos(roll),
        w = 1 + q * sinLat * sinLat,
        open =
          Math.abs(sinLat) < 0.002 ? (sinLat < 0 ? -0.002 : 0.002) : sinLat,
        lx = -0.68 / 0.978,
        ly = 0.57 / 0.978,
        lz = 0.41 / 0.978,
        incidence = cosLat * (ly * cosRing - lx * sinRing) + sinLat * lz;
      for (let j = 0; j < size; j++) {
        const py = (1 - ((j + 0.5) * 2) / size) * extent;
        for (let i = 0; i < size; i++) {
          const px = (((i + 0.5) * 2) / size - 1) * extent,
            dst = (j * size + i) * 4;
          const rx = cosRing * px + sinRing * py,
            ry = cosRing * py - sinRing * px,
            det = w * (1 - rx * rx) - (1 + q) * ry * ry,
            inside = det >= 0,
            z = (Math.sqrt(Math.max(0, det)) - q * sinLat * cosLat * ry) / w;
          if (inside) {
            const v =
              0.5 -
              Math.asin(
                bound((cosLat * ry + sinLat * z) * Math.sqrt(1 + q), -1, 1),
              ) /
                Math.PI;
            let u =
              0.5 + (Math.atan2(rx, cosLat * z - sinLat * ry) + lon) / TAU;
            u -= Math.floor(u);
            const p = texel(surface, u, v),
              c = clouds ? 0.94 * smoothstep(0.055, 0.93, clouds.data[texel(clouds, u, v)] / 255) : 0;
            const polar = cosLat * ry + sinLat * z;
            const light =
              (lx * px + ly * py + lz * z + q * polar * incidence) /
              Math.sqrt(1 + q * (1 + q) * polar * polar);
            let shade = thermal
              ? 1
              : isEarth ? 0.034 + 1.13 * Math.pow(Math.max(0, light), 0.53)
              : 0.047 + 1.18 * Math.pow(Math.max(0, light), 0.58);
            if (ring && Math.abs(incidence) > 0.002 && light > 0) {
              const t = -polar / incidence,
                r = Math.hypot(px + t * lx, py + t * ly, z + t * lz);
              if (t > 0 && r > inner && r < outer)
                shade *=
                  1 -
                  (0.58 *
                    ring.data[
                      texel(ring, (r - inner) / (outer - inner), 0.5) + 3
                    ]) /
                    255;
            }
            const n = night ? texel(night, u, v) : 0,
              limb = isEarth
                ? Math.pow(bound(1 - z, 0, 1), 3.6) * (0.035 + 0.68 * smoothstep(-0.18, 0.65, light))
                : density * Math.pow(bound(1 - z, 0, 1), 4) * (.07 + .86 * bound((light+.2)/.95,0,1));
            for (let k = 0; k < 3; k++) {
              const base = surface.data[p + k];
              const city = night
                ? night.data[n + k] * (1 - smoothstep(-.27, .18, light)) * .6
                : 0;
              data[dst + k] =
                (base * (1 - c) + 247 * c) * shade +
                city +
                limb * (scatter?.[k] ?? 0);
            }
            data[dst + 3] = 255;
          }
          if (!inside && density) {
            const edge = Math.sqrt(rx * rx + (1 + q) * ry * ry / w) - 1;
            const incidence = (px * lx + py * ly) / Math.hypot(px, py) / Math.hypot(lx, ly);
            const day = bound((incidence + .42) / 1.16, 0, 1);
            for (let k = 0; k < 3; k++) data[dst+k] = air.rgb[k] * (.8+.2*day);
            const depth = Math.max(0,edge)*falloff;
            data[dst+3] = 255 * density * (.075+.925*day) *
              (.78*Math.exp(-depth)+.22*Math.exp(-depth*.53)) * bound((.075-edge)/.027,0,1);
          }
          if (ring) {
            const rr = Math.hypot(rx, ry / open),
              rz = (-cosLat * ry) / open;
            if (rr >= inner && rr <= outer && (!inside || rz > z)) {
              const k = texel(ring, (rr - inner) / (outer - inner), 0.5),
                a = ring.data[k + 3] / 255;
              const t = Math.max(
                0,
                -(px * lx + py * ly + rz * lz) /
                  (1 + q * incidence * incidence),
              );
              const path = rr * rr - t * t * (1 + q * incidence * incidence);
              const bright =
                (0.22 + 0.83 * bound((path - 0.96) / 0.08, 0, 1)) *
                (0.85 + 0.15 * Math.abs(incidence));
              for (let j = 0; j < 3; j++) {
                const v = ring.data[k + j] * bright;
                data[dst + j] = inside ? data[dst + j] * (1 - a) + v * a : v;
              }
              data[dst + 3] = inside ? 255 : 255 * a;
            }
          }
        }
      }
      target.putImageData(out, 0, 0);
    }
    context.save();
    context.globalAlpha = opacity;
    context.drawImage(
      this.canvas,
      x - r * extent,
      y - r * extent,
      r * extent * 2,
      r * extent * 2,
    );
    context.restore();
    return true;
  }
}
