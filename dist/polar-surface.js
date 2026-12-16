// The VTAD models contain a uniform placeholder along the north edge.
// Its outline in this compressed texture is not a spacecraft footprint.
const cache = new WeakMap();
export function polarMoon(id) {
  return id === "miranda" || id === "triton";
}
export function polarNote(id) {
  if (id === "miranda")
    return "Voyager 2 photographed Miranda’s south in 1986. The smooth, dark cap is illustrative. Gold dashes mark the map gap.";
  if (id === "triton")
    return "Voyager 2 imaged Triton in 1989. The smooth, dark cap is illustrative. Gold dashes mark the northern map gap.";
  return "";
}
export function polarSurface(id, image) {
  if (!polarMoon(id)) return image;
  if (cache.has(image)) return cache.get(image);
  const canvas = document.createElement("canvas");
  const w = (canvas.width = image.naturalWidth);
  const h = (canvas.height = image.naturalHeight);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const map = ctx.getImageData(0, 0, w, h);
  const cut = shadeCap(id, map.data, w, h);
  if (cut) filterJoin(map.data, w, h, cut);
  ctx.putImageData(map, 0, 0);
  cache.set(image, canvas);
  return canvas;
}

const smooth = (t) => t * t * (3 - 2 * t);
const fade = (t) => smooth(Math.min(1, Math.max(0, t)));

// Stop at the first differing texel in *any* channel, even when a pixel
// farther down matches the fill. No fixed latitude or assumed terrain.
export function shadeCap(id, pixels, w, h) {
  if (!polarMoon(id)) return;
  const cut = new Uint16Array(w);
  let limit = 0;
  for (let x = 0; x < w; x++) {
    let y = 0;
    for (let k = 4 * x; y < h; k += 4 * w, y++) {
      if (pixels[k] !== pixels[0] || pixels[k + 1] !== pixels[1] ||
          pixels[k + 2] !== pixels[2]) break;
    }
    // Fail closed if the source is replaced by a map without the cap.
    if (y < h / 10 || y === h) return;
    cut[x] = y;
    limit = Math.max(limit, y);
  }
  // A dark, featureless material distinguishes the gap from terrain.
  // Keep a dashed map key just inside it, continuous at the longitude join.
  const dash = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const u = ((x + 0.5) * 48) / w;
    dash[x] = fade((0.34 - Math.abs(u - Math.round(u))) * 10);
  }
  const line = Math.max(0.0037 * h, 1);
  const blend = Math.max(2, h * 0.02);
  // A soft inward edge absorbs the rectangular compression blocks. The
  // shortest transition around each longitude can only shrink the mask.
  const edge = Float32Array.from(cut);
  for (let x = 0; x < w * 2; x++) {
    const i = x % w, j = w - i - 1;
    edge[i] = Math.min(edge[i], edge[(i + w - 1) % w] + 0.38);
    edge[j] = Math.min(edge[j], edge[(j + 1) % w] + 0.38);
  }
  // Round corners in the inset guide without changing the data mask.
  const band = Math.max(1, Math.round(blend / 2));
  const softened = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let i = -band; i <= band; i++) sum += edge[(w + x + i) % w];
    softened[x] = Math.min(cut[x], sum / (2 * band + 1));
  }
  const base = 58;
  for (let y = 0; y < limit; y++) {
    for (let x = 0, k = 4 * y * w; x < w; x++, k += 4) {
      if (y >= softened[x]) continue;
      const inset = softened[x] - y - 0.5;
      const amount = fade(inset / blend);
      const mark = dash[x] * fade(1 - Math.abs(inset - blend) / line);
      pixels[k] += amount * (base + 115 * mark - pixels[k]);
      pixels[k + 1] += amount * (base + 7 + 76 * mark - pixels[k + 1]);
      pixels[k + 2] += amount * (base + 16 + 20 * mark - pixels[k + 2]);
    }
  }
  return cut;
}

// The source longitude edges have narrow dark stripes (especially the
// last column of Miranda). Interpolate across the four joining texels in
// the display copy only. This is independent of the gap mask.
function filterJoin(pixels, w, h, cut) {
  const start = Math.max(cut[0], cut[1], cut[2], cut[w - 1], cut[w - 2], cut[w - 3]);
  for (let y = start; y < h; y++) {
    for (let channel = 0; channel < 3; channel++) {
      const row = y * w * 4 + channel;
      const left = pixels[row + 4 * (w - 3)], right = pixels[row + 8];
      for (let dx = -2; dx < 2; dx++)
        pixels[row + 4 * ((w + dx) % w)] = left + ((dx + 3) / 5) * (right - left);
    }
  }
  // Around the south pole a longitude texel is much narrower than a
  // latitude texel. Average a comparable physical width along each row.
  // A sliding sum keeps the work linear even where longitudes converge.
  const samples = new Uint8ClampedArray(w);
  const rows = Math.min(Math.floor(h / 2), Math.ceil(h / 36));
  for (let i = 0; i < rows; i++) {
    const span = Math.round(0.5 / Math.sin((i + 0.5) * Math.PI / h));
    const half = i ? span : w / 2;
    const count = i ? 2 * half + 1 : w;
    const mix = fade(2 * (1 - i / rows));
    for (let channel = 0; channel < 3; channel++) {
      const row = (h - i - 1) * w * 4 + channel;
      for (let x = 0; x < w; x++) samples[x] = pixels[row + 4 * x];
      let sum = 0;
      for (let j = 0; j < count; j++) sum += samples[(w + j - half) % w];
      for (let x = 0; x < w; x++) {
        const start = w + x - half;
        pixels[row + 4 * x] += mix * (sum / count - samples[x]);
        sum += samples[(start + count) % w] - samples[start % w];
      }
    }
  }
}
