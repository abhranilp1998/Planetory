import { loadModelImage } from "./model-loading.js";
import { objects } from "./cosmic-objects.js";
export const TAU = Math.PI * 2;
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a, b, p) => a + (b - a) * p;
export function randomSequence(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function layer(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}
export function glow(c, x, y, r, color, alpha = 1, core = 0.04) {
  if (r < 1) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "#fff");
  g.addColorStop(core, color);
  g.addColorStop(0.22, color + "52");
  g.addColorStop(0.53, color + "16");
  g.addColorStop(1, color + "00");
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
// Diffraction spikes are drawn into a small reusable sprite per color.
const flares = new Map();
export function flare(c, x, y, size, color, alpha = 1) {
  if (!flares.has(color)) {
    const f = layer(320, 320),
      p = f.getContext("2d");
    p.translate(160, 160);
    glow(p, 0, 0, 158, color, 0.34);
    glow(p, 0, 0, 66, color, 0.92);
    p.globalCompositeOperation = "lighter";
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 50 : i % 4 === 0 ? 147 : 94;
      const g = p.createLinearGradient(0, 0, r, 0);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.23, color + "9c");
      g.addColorStop(1, color + "00");
      p.fillStyle = g;
      p.beginPath();
      p.moveTo(0, -2.7);
      p.lineTo(r, 0);
      p.lineTo(0, 2.7);
      p.fill();
      p.rotate(Math.PI / 4);
    }
    glow(p, 0, 0, 23, "#ffffff", 1, 0.31);
    flares.set(color, f);
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha *= alpha;
  c.drawImage(flares.get(color), x - size / 2, y - size / 2, size, size);
  c.restore();
}
export class SkyPhotos {
  constructor() {
    this.cache = new Map();
    this.highRes = new Map();
  }
  get(url, mask = false) {
    if (!url) return;
    const key = url + (mask ? "#soft" : "");
    // Keep the entire thumbnail atlas hot. Limit the large decoded photographs independently.
    const cache = url.includes("thumb") ? this.cache : this.highRes;
    if (cache.has(key)) {
      const entry = cache.get(key);
      cache.delete(key);
      cache.set(key, entry);
      return mask ? entry.photo : entry.asset.image;
    }
    const entry = { asset: loadModelImage(url) };
    cache.set(key, entry);
    if (cache === this.highRes && cache.size > 9)
      cache.delete(cache.keys().next().value);
    if (!mask) return;
    entry.asset.ready.then((image) => {
      if (!image) return;
      const ratio = Math.min(
        1,
        1850 / Math.max(image.naturalWidth, image.naturalHeight),
      );
      const out = layer(
        image.naturalWidth * ratio,
        image.naturalHeight * ratio,
      );
      const c = out.getContext("2d");
      c.drawImage(image, 0, 0, out.width, out.height);
      c.globalCompositeOperation = "destination-in";
      c.scale(out.width / 2, out.height / 2);
      c.translate(1, 1);
      const fade = c.createRadialGradient(0, 0, 0.4, 0, 0, 1);
      fade.addColorStop(0, "#000");
      fade.addColorStop(0.35, "#000f");
      fade.addColorStop(0.62, "#000d");
      fade.addColorStop(0.8, "#0007");
      fade.addColorStop(1, "#0000");
      c.fillStyle = fade;
      c.fillRect(-1, -1, 2, 2);
      entry.photo = out;
    });
  }
  observation(url) {
    this.get(url);
    return (url.includes("thumb") ? this.cache : this.highRes).get(url).asset;
  }
  status(url) {
    return this.observation(url).state;
  }
  retry(url) {
    return this.observation(url).retry();
  }
  object(n, large = false) {
    if (n.satellite || n.asteroid)
      return (large && this.get(n.image)) || this.get(n.thumb);
    if (large || !n.thumb)
      return this.get(n.image, true) || this.get(n.thumb, true);
    return this.get(n.thumb, true);
  }
  paint(c, n, x, y, width, large = false, angle = 0) {
    const photo = this.object(n, large);
    if (!photo) {
      glow(c, x, y, width * 0.3, "#bacbea", 0.42);
      return;
    }
    // Titan’s preview shows the disk against a wide black field. Preserve
    // the separate Cassini observation with Saturn in the detail view.
    if (n.previewSource && !large) width *= 1.85;
    const mw = n.id === "milky-way";
    const height = ((width * photo.height) / photo.width) * (mw ? 0.72 : 1);
    c.save();
    c.translate(x, y);
    c.rotate(angle + (mw ? -0.33 : 0));
    c.globalCompositeOperation =
      n.satellite || n.asteroid ? "lighten" : "source-over";
    c.drawImage(photo, -width / 2, -height / 2, width, height);
    c.restore();
  }
}
function cover(c, img, w, h, x, y, scale, opacity) {
  if (!img) return;
  const s = Math.max(w / img.width, h / img.height) * scale;
  c.save();
  c.globalAlpha = opacity;
  c.drawImage(
    img,
    x - (img.width * s) / 2,
    y - (img.height * s) / 2,
    img.width * s,
    img.height * s,
  );
  c.restore();
}
export class SkyBackground {
  constructor(photos) {
    this.photos = photos;
    const rand = randomSequence(87611);
    this.dust = Array.from({ length: 470 }, () => ({
      x: rand() - 0.5,
      y: rand() - 0.5,
      z: rand(),
      lum: rand(),
      a: rand() * TAU,
    }));
    this.points = Array.from({ length: 26 }, () => ({
      x: rand(),
      y: rand(),
      z: rand(),
      color: ["#dfedff", "#8cbfff", "#ffce96"][Math.floor(rand() * 3)],
    }));
  }
  resize(w, h, dpr) {
    const k = Math.min(dpr, 1.5);
    this.stars = layer(w * 1.32 * k, h * 1.32 * k);
    const c = this.stars.getContext("2d"),
      rand = randomSequence(641129);
    c.scale(k, k);
    const colors = ["#d9e1f6", "#9ec8ff", "#ffe6c4", "#b9c5ea"];
    for (let i = 0; i < Math.min(11500, (w * h) / 190); i++) {
      const x = rand() * w * 1.32,
        y = rand() * h * 1.32;
      const r = 0.19 + rand() ** 5 * 0.74;
      c.globalAlpha = 0.25 + rand() * 0.71;
      c.fillStyle = colors[i % 4];
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }
  draw(c, w, h, t, camera, chart) {
    const { panX, panY, zoom, velocity, depth, focalX, focalY } = camera;
    c.fillStyle = "#020407";
    c.fillRect(0, 0, w, h);
    const x = w * 0.5 + panX * 0.08 + Math.sin(t * 0.03) * 6,
      y = h * 0.5 + panY * 0.08 + Math.cos(t * 0.027) * 5;
    const deep = this.photos.get(objects.get("jades").image);
    const veil = this.photos.get(objects.get("veil").image);
    c.save();
    c.globalCompositeOperation = "screen";
    cover(c, deep, w, h, x, y, 1.13 + zoom * 0.045, chart ? 0.44 : 0.24);
    cover(
      c,
      veil,
      w,
      h,
      x - w * 0.035,
      y,
      1.32 + zoom * 0.08,
      chart ? 0.161 : 0.085,
    );
    const tint = c.createRadialGradient(
      w * 0.47,
      h * 0.45,
      0,
      w * 0.47,
      h * 0.45,
      w * 0.61,
    );
    tint.addColorStop(0, "#10204169");
    tint.addColorStop(0.53, "#0b1c331f");
    tint.addColorStop(1, "#06071400");
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
    const k = 1.28 + 0.065 * (zoom - 1) + velocity * 0.12;
    c.globalAlpha = 0.83;
    c.drawImage(
      this.stars,
      x - (w * k) / 2 + panX * 0.09,
      y - (h * k) / 2 + panY * 0.09,
      w * k,
      h * k,
    );
    c.restore();
    // Nearby dust passes the camera sooner than the deep field. Streaks follow
    // the projected direction of travel, including an off-center destination.
    const focusX = mix(w / 2, focalX, velocity),
      focusY = mix(h / 2, focalY, velocity);
    c.save();
    c.lineCap = "round";
    for (const p of this.dust) {
      const z = (((p.z - depth - t * 0.003) % 1) + 1) % 1;
      const distance = 0.32 + z * 1.2;
      const px = focusX + (p.x * w * 1.36 + panX * 0.24) / distance,
        py = focusY + (p.y * h * 1.36 + panY * 0.24) / distance;
      if (px < 0 || px > w || py < 0 || py > h) continue;
      const a = (0.21 + 0.68 * p.lum) * Math.min(1, z * 7, (1 - z) * 6);
      c.globalAlpha = a * (0.82 + 0.18 * Math.sin(p.a + t * 0.75));
      if (velocity > 0.01) {
        const len = (0.072 * velocity) / distance;
        c.strokeStyle = p.lum > 0.79 ? "#fff0d6" : "#b4d7ff";
        c.lineWidth = 0.4 + p.lum * 0.72;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px - (px - focusX) * len, py - (py - focusY) * len);
        c.stroke();
      } else {
        c.fillStyle = "#e1edff";
        const r = (0.4 + p.lum * 0.78) / distance;
        c.fillRect(px, py, r, r);
      }
    }
    c.restore();
    for (const p of this.points) {
      const dx = (p.x - 0.5) * w,
        dy = (p.y - 0.5) * h;
      const q = 1 + (zoom - 1) * p.z * 0.18 + velocity * 0.24;
      flare(
        c,
        w / 2 + dx * q + panX * (0.12 + p.z * 0.2),
        h / 2 + dy * q + panY * (0.12 + p.z * 0.2),
        12 + p.z ** 3 * 43,
        p.color,
        0.55 + 0.18 * Math.sin(p.x * 42 + t * 0.76),
      );
    }
  }
}
