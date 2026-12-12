// A cached, lower-resolution spherical projection for browsers without WebGL.
const TAU = 2 * Math.PI;
const textures = new WeakMap();

function bitmap(image) {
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
function texel(map, u, v) {
  const row = bound(Math.floor(v * map.height), 0, map.height - 1);
  const col = bound(Math.floor(u * map.width), 0, map.width - 1);
  return (row * map.width + col) * 4;
}
export class SoftwareGlobe {
  draw(context, body, geometry, maps) {
    const [x, y, r, lon, lat, opacity] = geometry;
    const surface = bitmap(maps[0]);
    if (!surface) return false;
    const clouds = maps[1] && bitmap(maps[1]),
      night = maps[2] && bitmap(maps[2]),
      ring = maps[3] && bitmap(maps[3]);
    const isEarth = body.id === "earth",
      isSaturn = body.id === "saturn";
    const extent = isSaturn ? 2.28 : 1.02;
    const size = Math.min(
      460,
      Math.max(160, Math.ceil((r * extent) / 16) * 32),
    );
    const key = [
      body.id,
      size,
      Math.round(lon * 240),
      Math.round(lat * 240),
      !!clouds,
      !!night,
      !!ring,
    ].join("/");
    if (this.key !== key) {
      this.key = key;
      this.canvas ||= document.createElement("canvas");
      this.canvas.width = this.canvas.height = size;
      const target = this.canvas.getContext("2d"),
        out = target.createImageData(size, size);
      const data = out.data,
        sinLat = Math.sin(lat),
        cosLat = Math.cos(lat),
        sinRing = Math.sin(0.24),
        cosRing = Math.cos(0.24);
      const tint = [1, 3, 5].map(
        (i) => parseInt(body.color.slice(i, i + 2), 16) / 255,
      );
      for (let j = 0; j < size; j++) {
        const py = (1 - ((j + 0.5) * 2) / size) * extent;
        for (let i = 0; i < size; i++) {
          const px = (((i + 0.5) * 2) / size - 1) * extent,
            dst = (j * size + i) * 4;
          const d = px * px + py * py,
            z = Math.sqrt(Math.max(0, 1 - d));
          if (d <= 1) {
            const v =
              0.5 - Math.asin(bound(cosLat * py + sinLat * z, -1, 1)) / Math.PI;
            let u =
              0.5 + (Math.atan2(px, cosLat * z - sinLat * py) + lon) / TAU;
            u -= Math.floor(u);
            const p = texel(surface, u, v),
              c = clouds ? clouds.data[texel(clouds, u, v)] / 255 : 0;
            const light = -0.68 * px + 0.57 * py + 0.41 * z;
            const shade = 0.046 + 1.14 * Math.pow(Math.max(0, light), 0.55);
            const n = night ? texel(night, u, v) : 0,
              limb = isEarth
                ? Math.pow(1 - z, 3) * Math.max(0, 0.4 + light)
                : 0;
            const gray = body.letter
              ? (surface.data[p] + surface.data[p + 1] + surface.data[p + 2]) /
                3
              : 0;
            for (let k = 0; k < 3; k++) {
              const base = body.letter
                ? tint[k] * (105 + gray)
                : surface.data[p + k];
              const city = night
                ? night.data[n + k] * bound(-light * 4, 0, 1) * 0.58
                : 0;
              data[dst + k] =
                (base * (1 - c) + 247 * c) * shade +
                city +
                limb * (k === 2 ? 160 : k === 1 ? 80 : 30);
            }
            data[dst + 3] = 255;
          }
          if (ring) {
            const rx = cosRing * px + sinRing * py,
              ry = -sinRing * px + cosRing * py;
            const rr = Math.hypot(rx, ry / 0.32);
            if (rr >= 1.23 && rr <= 2.26 && (d > 1 || -ry * 2.96 > z)) {
              const k = texel(ring, (rr - 1.23) / 1.03, 0.5),
                alpha = ring.data[k + 3] / 255;
              for (let n = 0; n < 3; n++)
                data[dst + n] =
                  d > 1
                    ? ring.data[k + n] * 0.88
                    : data[dst + n] * (1 - alpha) +
                      ring.data[k + n] * 0.88 * alpha;
              data[dst + 3] = d <= 1 ? 255 : alpha * 255;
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
