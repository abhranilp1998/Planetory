// NASA VTAD mosaics contain uniform north-polar filler. Preserve every
// photographed region and feather only the boundary against an illustration.
// Coordinates remain on the body, including across the longitude seam.
const cache = new WeakMap();
export function polarMoon(id) {
  return id === "miranda" || id === "triton";
}
export function polarNote(id) {
  return polarMoon(id)
    ? "Voyager 2 mapped the southern terrain. Shading in the unmapped north is illustrative."
    : "";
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
  shadeCap(id, map.data, w, h);
  ctx.putImageData(map, 0, 0);
  cache.set(image, canvas);
  return canvas;
}

const smooth = (t) => t * t * (3 - 2 * t);
const field = new Float32Array(256 * 256);
let seed = 71407;
for (let i = 0; i < field.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  field[i] = seed / 2147483648 - 1;
}
function noise(u, v) {
  const i = Math.floor(u),
    j = Math.floor(v),
    a = smooth(u - i),
    b = smooth(v - j);
  const x = i & 255,
    y = (j & 255) * 256,
    nx = (i + 1) & 255,
    ny = ((j + 1) & 255) * 256;
  return (
    (1 - b) * ((1 - a) * field[x + y] + a * field[nx + y]) +
    b * ((1 - a) * field[x + ny] + a * field[nx + ny])
  );
}
export function shadeCap(id, pixels, w, h) {
  const miranda = id === "miranda";
  const base = miranda ? [99, 100, 104] : [149, 147, 156];
  // Trace the contiguous blank area from the pole. Do not classify a
  // measured pixel as missing just because it has the same grey level.
  const cut = new Uint16Array(w);
  const start = Math.floor(h * (miranda ? 0.485 : 0.18)),
    end = Math.ceil(h * (miranda ? 0.65 : 0.37));
  for (let i = 0; i < w; i++) {
    let y = start;
    for (; y < end; y++) {
      const k = (y * w + i) * 4;
      if (
        Math.abs(pixels[k] - pixels[i * 4]) > 7 ||
        Math.abs(pixels[k + 2] - pixels[i * 4 + 2]) > 7
      )
        break;
    }
    cut[i] = y;
  }
  const blend = Math.max(3, Math.round(0.022 * h));
  for (let i = 0; i < w; i++) {
    const theta = (2 * Math.PI * i) / w;
    const c = Math.cos(theta),
      s = Math.sin(theta);
    const border = (cut[(i + w - 1) % w] + 2 * cut[i] + cut[(i + 1) % w]) / 4;
    for (let j = 0; j < border + blend; j++) {
      const r = (j + 0.5) / h;
      const u = r * c,
        v = r * s;
      const large = noise(7 * u + 60, 7 * v + 20);
      const medium = noise(u * 31 + large, v * 31);
      const fine = noise(105 * u + medium, 105 * v - large);
      const value =
        12 * large +
        9 * medium +
        7 * fine +
        5 * noise(290 * u, 290 * v) +
        3 * noise(715 * u, 715 * v);
      const a = smooth(Math.min(1, Math.max(0, (border + blend - j) / blend)));
      const k = (j * w + i) * 4;
      for (let ch = 0; ch < 3; ch++)
        pixels[k + ch] += a * (base[ch] + value - pixels[k + ch]);
    }
  }
}
