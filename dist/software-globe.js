import { rasterWindow } from "./raster-window.js";
import { atmosphereOf } from "./atmospheres.js";
import { brushLight, exoplanetView, surfaceBrush } from "./materials.js";
import { figure } from "./orientation.js";
// A cached, lower-resolution spherical projection for browsers without WebGL.
const TAU = 2 * Math.PI;
const textures = new WeakMap();

function bitmap(image, limit = 1024) {
  if (image instanceof HTMLCanvasElement) {
    if (!textures.has(image))
      textures.set(
        image,
        image.getContext("2d").getImageData(0, 0, image.width, image.height),
      );
    return textures.get(image);
  }
  if (!image.complete || !image.naturalWidth) return null;
  if (textures.get(image)?.width >= Math.min(limit, image.naturalWidth))
    return textures.get(image);
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(limit, image.naturalWidth);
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
// Use texture filtering instead of nearest-neighbor magnification.
function sample(map, u, v, color) {
  const x = u * map.width - 0.5,
    y = bound(v * map.height - 0.5, 0, map.height - 1);
  const col = Math.floor(x),
    row = Math.floor(y),
    fx = x - col,
    fy = y - row;
  const a = 4 * (row * map.width + (col < 0 ? map.width - 1 : col));
  const b = a + (col < 0 || col === map.width - 1 ? 1 - map.width : 1) * 4;
  const stride = row === map.height - 1 ? 0 : 4 * map.width;
  for (let k = 0; k < color.length; k++) {
    color[k] =
      (map.data[a + k] * (1 - fx) + map.data[b + k] * fx) * (1 - fy) +
      (map.data[a + k + stride] * (1 - fx) + map.data[b + k + stride] * fx) *
        fy;
  }
}
export class SoftwareGlobe {
  constructor({ exactPose = false } = {}) {
    this.exactPose = exactPose;
  }

  draw(context, body, geometry, maps, miniature = false, moving = false) {
    const [x, y, r, lon, lat, opacity, roll = 0] = geometry;
    const close = !miniature && r > 305;
    const surface = bitmap(maps[0], close ? 3072 : 1024);
    const detail = maps[4],
      rgb = [0, 0, 0],
      land = [0, 0, 0],
      cover = [0],
      lights = [0, 0, 0];
    const slopes = maps[5] && bitmap(maps[5], 2048);
    const relief = maps[6] || 0, grade = [0,0];
    if (!surface) return false;
    const clouds = maps[1] && bitmap(maps[1], close ? 2048 : 1024),
      night = maps[2] && bitmap(maps[2]),
      ring = maps[3] && bitmap(maps[3]);
    const thermal = body.letter && !!exoplanetView(body).source;
    const brush = !miniature && surfaceBrush(body, r);
    const filtered = !miniature && r > 50;
    const isEarth = body.id === "earth",
      { outer, inner, q } = figure(body.id);
    const air = atmosphereOf(body.id);
    const density = air?.strength ?? 0;
    const scatter = isEarth ? [41, 99, 194] : air?.rgb;
    const falloff = density && Math.min(air.falloff, Math.max(26, r * 0.66));
    const extent = outer ? outer + 0.03 : density ? 1.075 : 1.02;
    let size = miniature
      ? Math.min(360, Math.max(16, Math.ceil(r * extent * 0.38) * 8))
      : Math.min(600, Math.max(160, Math.ceil((r * extent) / 16) * 32));
    // A whole disk at the same pose can be composited at nearby scales.
    // Avoid a full CPU ray cast for each 32px step of a wheel gesture.
    // The surface and angle keys below still invalidate changed geography.
    if (!miniature && !close) {
      const last = this.disk, now = performance.now();
      if (last?.id === body.id) {
        const until = Math.abs(r - last.r) > 0.2 ? now + 140 : last.until;
        if (now < until && size <= last.size * 1.32 && size >= last.size * 0.76)
          size = last.size;
        this.disk = {id:body.id, r, size, until};
      } else this.disk = {id:body.id, r, size, until:0};
    } else this.disk = null;
    // Bound the rotating CPU raster only. Keep the uncapped disk size in
    // the zoom cache so the first resting draw can restore the full map.
    if (moving && !miniature && !close) size = Math.min(size, outer ? 384 : 272);
    // Reproject a smaller window during a gesture, then refine at rest.
    let crop = null;
    if (close) {
      const now = performance.now(),
        last = this.pose;
      if (
        last &&
        (Math.abs(r - last.r) + Math.abs(x - last.x) + Math.abs(y - last.y) >
          1 ||
          r *
            (Math.abs(lon - last.lon) +
              Math.abs(lat - last.lat) +
              Math.abs(roll - last.roll)) >
            2)
      )
        this.movingUntil = now + 150;
      this.pose = { x, y, r, lon, lat, roll };
      crop = rasterWindow(
        context,
        x,
        y,
        r * extent,
        r * extent,
        moving ? 96000 : now < this.movingUntil ? 220000 : 1000000,
        1.5,
      );
    }
    if (close && !crop) return true;
    const width = crop?.width ?? size,
      height = crop?.height ?? size;
    const quantize = miniature
      ? Math.max(16, Math.min(200, size * 0.55))
      : Math.max(240, close ? r * 1.4 : size * 0.7);
    const key = [
      body.id,
      size,
      width,
      height,
      crop &&
        [crop.u, crop.v, crop.du, crop.dv].map((v) => Math.round(v * r * 3)),
      detail?.revision,
      filtered,
      Math.round(relief * 50),
      Math.round((detail?.strength ?? 0) * 100),
      // A portrait is only painted on interaction. A quantized cache hit
      // here could leave the near-home pose visible indefinitely on exit.
      this.exactPose ? lon : Math.round(lon * quantize),
      this.exactPose ? lat : Math.round(lat * quantize),
      this.exactPose ? roll : Math.round(roll * quantize),
      !!clouds,
      !!night,
      !!ring,
    ].join("/");
    if (this.key !== key || this.lastSurface !== surface) {
      this.lastSurface = surface;
      this.key = key;
      this.canvas ||= document.createElement("canvas");
      if (this.canvas.width !== width) this.canvas.width = width;
      if (this.canvas.height !== height) this.canvas.height = height;
      const target = this.canvas.getContext("2d"),
        out = target.createImageData(width, height);
      const data = out.data,
        sinLat = Math.sin(lat),
        cosLat = Math.cos(lat),
        cs = Math.cos(lon),
        sn = Math.sin(lon),
        sinRing = Math.sin(roll),
        cosRing = Math.cos(roll),
        w = 1 + q * sinLat * sinLat,
        open =
          Math.abs(sinLat) < 0.002 ? (sinLat < 0 ? -0.002 : 0.002) : sinLat,
        lx = -0.68 / 0.978,
        ly = 0.57 / 0.978,
        lz = 0.41 / 0.978,
        incidence = cosLat * (ly * cosRing - lx * sinRing) + sinLat * lz;
      const u0 = crop?.u ?? -1,
        v0 = crop?.v ?? 1;
      const du = (crop?.du ?? 2) / width,
        dv = (crop?.dv ?? 2) / height;
      for (let j = 0; j < height; j++) {
        const py = (v0 - (j + 0.5) * dv) * extent;
        for (let i = 0; i < width; i++) {
          const px = (u0 + (i + 0.5) * du) * extent,
            dst = (j * width + i) * 4;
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
            if (filtered) {
              sample(surface, u, v, rgb);
              if (clouds) sample(clouds, u, v, cover);
              if (night) sample(night, u, v, lights);
            }
            const weight = detail ? detail.sample(u, v, land) : 0;
            const p = texel(surface, u, v),
              c = clouds
                ? 0.94 *
                  smoothstep(
                    0.055,
                    0.93,
                    ((filtered ? cover[0] : clouds.data[texel(clouds, u, v)]) *
                      (1 - (detail?.strength ?? 0) * 0.82)) /
                      255,
                  )
                : 0;
            const polar = cosLat * ry + sinLat * z;
            let light =
              (lx * px + ly * py + lz * z + q * polar * incidence) /
              Math.sqrt(1 + q * (1 + q) * polar * polar);
            if (slopes) {
              sample(slopes, u, v, grade);
              const east = (grade[0]-128)*relief/1024;
              const north = (grade[1]-128)*relief/1024;
              // Project the light into the same local tangent basis as
              // the shader. At the poles the stored slopes fade to zero.
              const rz = cosLat*z - sinLat*ry;
              const parallel = Math.max(.0001, Math.sqrt(rx*rx + rz*rz));
              const eastSun = (rz*(lx*cosRing+ly*sinRing) -
                rx*(lz*cosLat - sinLat*(ly*cosRing-lx*sinRing))) / parallel;
              const axisDot = polar * (1+q) / Math.sqrt(1 + q*(1+q)*polar*polar);
              const northSun = (incidence - light * axisDot) / Math.max(.0001, Math.sqrt(Math.max(0, 1-axisDot*axisDot)));
              light = (light - east*eastSun - north*northSun) /
                Math.sqrt(1+east*east+north*north) * smoothstep(-.06,.04,light);
            }
            let shade = thermal
              ? 1
              : isEarth
                ? 0.034 + 1.13 * Math.pow(Math.max(0, light), 0.53)
                : 0.047 + 1.18 * Math.pow(Math.max(0, light), 0.58);
            if (brush) {
              const rz = cosLat*z - sinLat*ry;
              shade *= 1 + brushLight(brush, rz*cs-rx*sn, polar, rx*cs+rz*sn);
            }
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
                ? Math.pow(bound(1 - z, 0, 1), 3.6) *
                  (0.035 + 0.68 * smoothstep(-0.18, 0.65, light))
                : density *
                  Math.pow(bound(1 - z, 0, 1), 4) *
                  (0.07 + 0.86 * bound((light + 0.2) / 0.95, 0, 1));
            for (let k = 0; k < 3; k++) {
              const base = filtered
                ? rgb[k] * (1 - weight) + land[k] * weight
                : surface.data[p + k];
              const city = night
                ? (filtered ? lights[k] : night.data[n + k]) *
                  (1 - smoothstep(-0.27, 0.18, light)) *
                  0.6
                : 0;
              data[dst + k] =
                (base * (1 - c) + 247 * c) * shade +
                city +
                limb * (scatter?.[k] ?? 0);
            }
            data[dst + 3] = 255;
          }
          if (!inside && density) {
            const edge = Math.sqrt(rx * rx + ((1 + q) * ry * ry) / w) - 1;
            const incidence =
              (px * lx + py * ly) / Math.hypot(px, py) / Math.hypot(lx, ly);
            const day = bound((incidence + 0.42) / 1.16, 0, 1);
            for (let k = 0; k < 3; k++)
              data[dst + k] = air.rgb[k] * (0.8 + 0.2 * day);
            const depth = Math.max(0, edge) * falloff;
            data[dst + 3] =
              255 *
              density *
              (0.075 + 0.925 * day) *
              (0.78 * Math.exp(-depth) + 0.22 * Math.exp(-depth * 0.53)) *
              bound((0.075 - edge) / 0.027, 0, 1);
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
      crop?.left ?? x - r * extent,
      crop?.top ?? y - r * extent,
      crop?.w ?? r * extent * 2,
      crop?.h ?? r * extent * 2,
    );
    context.restore();
    return true;
  }
}
