import { incidentFlux, paletteColor } from "./identities.js";

// The dust rings are much fainter and thinner than a display pixel.
// Profiles keep observed radial ordering but exaggerate optical depth and width.
// NASA fact sheets, PDS Ring-Moon Systems Node and the occultation references
// linked in the atlas. Saturn uses the bundled radial texture.
function layer(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function dustRings(id) {
  const bands = {
    jupiter: [
      122500,
      129000,
      [
        [126000, 2900, 0.12],
        [128300, 450, 0.22],
      ],
    ],
    uranus: [
      41000,
      51900,
      [
        [41837, 85, 0.24],
        [42234, 80, 0.26],
        [42571, 80, 0.22],
        [44718, 125, 0.45],
        [45661, 118, 0.44],
        [47175, 90, 0.31],
        [47627, 115, 0.37],
        [48300, 110, 0.4],
        [50024, 90, 0.26],
        [51149, 195, 0.84],
      ],
    ],
    neptune: [
      40500,
      64500,
      [
        [42000, 1650, 0.12],
        [53200, 165, 0.55],
        [55200, 1800, 0.09],
        [57200, 160, 0.26],
        [63930, 210, 0.7],
      ],
    ],
  }[id];
  const [min, max, lines] = bands,
    canvas = layer(1024, 1),
    c = canvas.getContext("2d");
  for (let i = 0; i < 1024; i++) {
    const r = min + ((max - min) * i) / 1023;
    const a = lines.reduce(
      (v, [mid, width, amp]) =>
        v + amp * Math.exp(-0.5 * ((r - mid) / width) ** 2),
      0,
    );
    c.fillStyle = "rgba(204,197,182," + a + ")";
    c.fillRect(i, 0, 1, 1);
  }
  return canvas;
}

function hash(key) {
  let state = 2166136261;
  for (const ch of key) state = Math.imul(state ^ ch.charCodeAt(0), 16777619);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
// Sample a single seeded value field on the unit sphere. Working in XYZ keeps
// the meridian continuous and avoids tiled brush patterns at the poles.
const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + t * (b - a);
const clamp = (x) => Math.max(0, Math.min(1, x));
function field(rng) {
  const table = new Float32Array(32768);
  for (let i = 0; i < table.length; i++) table[i] = 2 * rng() - 1;
  return function noise(x, y, z) {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z);
    const u = smooth(x - i),
      v = smooth(y - j),
      w = smooth(z - k);
    const a = i & 31,
      b = (i + 1) & 31,
      c = (j & 31) << 5,
      d = ((j + 1) & 31) << 5,
      e = (k & 31) << 10,
      f = ((k + 1) & 31) << 10;
    return mix(
      mix(
        mix(table[a + c + e], table[b + c + e], u),
        mix(table[a + d + e], table[b + d + e], u),
        v,
      ),
      mix(
        mix(table[a + c + f], table[b + c + f], u),
        mix(table[a + d + f], table[b + d + f], u),
        v,
      ),
      w,
    );
  };
}

// Draw a population of basins on small, illustrated rocky worlds. The squared
// chord distance is continuous across longitude zero. Work only on affected
// scanlines so a crater adds work proportional to its apparent area.
function basins(data, w, h, rng, amount) {
  const step = Math.PI / h;
  for (let i = 0; i < amount; i++) {
    const z = rng() * 2 - 1,
      alt = Math.asin(z),
      equator = Math.cos(alt),
      cx = rng() * w;
    const radius = 0.014 + 0.124 * rng() ** 5;
    const extent = 1.45 * radius;
    const top = Math.max(0, Math.floor((alt - extent) / step + h / 2));
    const bottom = Math.min(h, Math.ceil((alt + extent) / step + h / 2));
    for (let row = top; row < bottom; row++) {
      const dy = step * (row + 0.5 - h / 2);
      const span = Math.min(
        w / 2,
        Math.ceil(
          extent / (step * Math.max(0.01, Math.min(Math.cos(dy), equator))),
        ),
      );
      const off = 1 - z * Math.sin(dy),
        co = equator * Math.cos(dy);
      for (let k = -span; k < span; k++) {
        const col = Math.floor(cx) + k;
        const dx = step * (col + 0.5 - cx);
        const d = (2 * (off - co * Math.cos(dx))) / (radius * radius);
        if (d > 1.9) continue;
        const slope = (dx * equator) / radius;
        const gain =
          1 -
          0.21 * clamp(1 - d * 1.25) +
          (0.25 + slope * 0.18) * clamp(1 - Math.abs(d - 1) * 2.1);
        const p = (row * w + ((col + w) % w)) * 4;
        for (let j = 0; j < 3; j++) data[p + j] *= gain;
      }
    }
  }
}

// Only size, orbit and host-star measurements inform the color treatment.
// Relief, haze, vortices and impact patterns are artistic reconstructions.
// The caller generates just the current map and caps the texture cache.
export function paintSurface(body, data, w = 512, h = 256) {
  const rng = hash(body.id);
  const noise = field(rng);
  const color = paletteColor(body);
  const tint = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const flux = incidentFlux(body);
  const hot = clamp((Math.log2(flux) - 3) / 6),
    cold = clamp((0.85 - flux) * 1.4);
  const radius = body.radiusEarth;
  const swirls = clamp((radius - 1.4) / 1.95);
  const banded = radius >= 2;
  const density = 1.6 + 2.7 * rng(),
    frequency = 8 + Math.sqrt(radius) * 4 + 12 * rng();
  const phase = rng() * Math.PI * 2;
  const stormX = Math.cos(phase),
    stormZ = Math.sin(phase);
  const stormY = rng() * 0.92 - 0.46;
  const stormWidth = 0.16 + rng() * 0.22;
  const tilt = 0.07 + 0.6 * rng();
  const mist = clamp(0.94 - swirls * 0.84) * (0.64 + 0.35 * rng());
  const terrain = 0.16 + 0.12 * rng();
  const fine = 0.025 + 0.07 * rng();
  const light = [238 + 14 * hot, 237 - 37 * hot, 245 - 79 * hot];
  const sx = new Float32Array(w),
    sz = new Float32Array(w);
  for (let col = 0; col < w; col++) {
    const a = ((col + 0.5) * Math.PI * 2) / w;
    sx[col] = Math.cos(a);
    sz[col] = Math.sin(a);
  }
  let p = 0;
  for (let row = 0; row < h; row++) {
    const lat = Math.PI * ((row + 0.5) / h - 0.5);
    const y = Math.sin(lat),
      e = Math.cos(lat);
    for (let col = 0; col < w; col++) {
      const x = e * sx[col],
        z = e * sz[col];
      const plate = noise(x * density, y * density, z * density);
      const cloud = noise(x * 6 + plate, y * 5, z * 6 + plate);
      const mid = noise(x * 13 + cloud, y * 14 + plate, z * 13 - cloud);
      const ridge = noise(x * 32, y * 32, z * 32);
      const grit = noise(87 * x, 87 * y, 87 * z);
      let value,
        haze,
        ember = 0;
      if (banded) {
        // Shear bands around a localized vortex. Its apparent axis follows
        // the sphere through the globe shader at every viewing latitude.
        const dx = (z * stormX - x * stormZ) / stormWidth;
        const dy = ((y - stormY) * 1.9) / stormWidth;
        const d = dx * dx + dy * dy;
        const eddy = clamp(1 - d * 0.52) * clamp((x * stormX + z * stormZ) * 4);
        const spin = eddy * eddy * 5;
        const wave =
          lat +
          0.067 * tilt * plate +
          0.026 * cloud +
          0.017 * mid +
          0.004 * ridge +
          (spin
            ? 0.15 * eddy * (dx * Math.sin(spin) + dy * (Math.cos(spin) - 1))
            : 0);
        const stripes =
          Math.sin(wave * frequency + phase) +
          0.42 * Math.cos(wave * frequency * 3.8 + 0.6 * ridge);
        const plume = noise(x * 8, wave * 73, z * 8);
        value =
          0.85 +
          ((0.09 + 0.11 * swirls) * stripes + 0.064 * grit + 0.11 * plume) *
            (1 - 0.68 * mist) +
          0.16 * plate;
        value += eddy * (0.26 * Math.sin(spin * 2.2) + 0.18 * ridge);
        haze = clamp(
          0.08 +
            0.2 * cloud +
            0.22 * plume +
            (0.28 - 0.24 * mist) * stripes +
            0.22 * eddy +
            0.22 * mist,
        );
      } else {
        const land =
          plate + 0.4 * cloud + terrain * mid + 0.115 * ridge + 0.054 * grit;
        const valleys = Math.abs(land);
        const ridgeLight = clamp(1 - 6 * Math.abs(valleys - 0.2));
        value =
          0.83 +
          0.37 * land +
          0.12 * ridgeLight +
          0.094 * ridge +
          fine * grit -
          0.24 * hot;
        const frost = clamp(
          2 * (Math.abs(y) - 0.42) + 0.32 * land + 0.25 * mid,
        );
        haze = clamp(
          (cold + 0.12) * frost +
            0.69 *
              clamp((cloud + 0.6 * mid + 0.2 * grit - 0.4) * 1.4) *
              (0.18 + swirls + cold * 0.48),
        );
        ember =
          hot * clamp(1 - valleys * 14) * clamp(0.58 + cloud + 0.31 * mid);
      }
      const brightness = value * (1 - haze);
      data[p++] = tint[0] * brightness + light[0] * haze + 211 * ember;
      data[p++] = tint[1] * brightness + light[1] * haze + 80 * ember;
      data[p++] = tint[2] * brightness + light[2] * haze + 6 * ember;
      data[p++] = 255;
    }
  }
  if (radius < 1.4 && cold < 0.3)
    basins(data, w, h, rng, Math.floor((1.4 - radius) * 177));
}
export function imaginedSurface(body) {
  const canvas = layer(512, 256),
    ctx = canvas.getContext("2d");
  const out = ctx.createImageData(512, 256);
  paintSurface(body, out.data);
  ctx.putImageData(out, 0, 0);
  return canvas;
}
