import { noise } from "./surface-noise.js";
import { incidentFlux } from "./identities.js";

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

// Gillon et al. (2026), main table, nominal analysis #1 at 15 μm.
// Each measurement is the disk-integrated brightness temperature.
const phaseCurves = {
  "trappist-1-b": [490, 197, "490 ± 17 K", "197 ± 41 K"],
  "trappist-1-c": [369, 220, "369 ± 23 K", "220 +38/−47 K"],
};
export const thermalSource = [
  "Gillon et al. · Webb 15 μm phase curves",
  "https://www.nature.com/articles/s41550-026-02806-9",
];
// These are editorial drawing styles ordered by radius. None classifies
// composition. The two worlds with a phase-curve model bypass the styles.
const patterns = ["Flecked", "Marbled", "Veiled", "Banded"];
const styleIndex = (r) => r < 0.9 ? 0 : r < 1.6 ? 1 : r < 4 ? 2 : 3;
export function exoplanetView(body) {
  const curve = phaseCurves[body?.id];
  if (!curve) {
    const pattern = patterns[styleIndex(body.radiusEarth)];
    return {
      label: pattern + " illustration",
      summary:
        "Radius ≈ " + body.radiusEarth + " × Earth’s. Estimated starlight ≈ " +
        Number(incidentFlux(body).toPrecision(2)) + " × Earth’s. The pattern is illustrative.",
      note: "The surface is unresolved. Blue through amber encodes increasing starlight on a logarithmic scale. " +
        "We use flecks below 0.9 Earth radii, marbling from 0.9, veils from 1.6 and bands from 4. " +
        "The fine structure and accent colors are generated for each world. They imply no particular terrain, weather or composition.",
    };
  }
  return {
    label: "Webb thermal model",
    summary:
      "Rotate the model to compare inferred heat on both sides. Blue marks 120 K and cream marks 540 K.",
    note: "Webb observed this system on 22–25 November 2023. The 15 μm fit gives disk averages. The 120–540 K false-color gradient interpolates their radiances. Neither nightside was securely detected. Surface geography is unresolved.",
    facts: [
      ["Dayside · 15 μm", curve[2]],
      ["Nightside · 15 μm", curve[3]],
    ],
    source: thermalSource,
  };
}

const spectralConstant = 14387.76877 / 15;
const radiance = (k) => 1 / Math.expm1(spectralConstant / k);
export function thermalBrightness(body, cosine) {
  const curve = phaseCurves[body?.id];
  if (!curve) return null;
  const night = radiance(curve[1]);
  // Uniform nightside plus a cosine dayside in spectral radiance. The 3/2
  // factor normalizes the cosine to its fully illuminated disk average.
  const light =
    night + 1.5 * Math.max(0, cosine) * (radiance(curve[0]) - night);
  return spectralConstant / Math.log1p(1 / light);
}

const clamp = (x) => Math.min(1, Math.max(0, x));
function heatColor(t) {
  const stops = [
    [33, 64, 144],
    [110, 49, 142],
    [228, 81, 86],
    [255, 216, 135],
    [255, 249, 205],
  ];
  const position = clamp((t - 120) / 420) * 4;
  const i = Math.min(3, Math.floor(position));
  return stops[i].map((v, k) =>
    Math.round(v + (stops[i + 1][k] - v) * (position - i)),
  );
}
const heatScale = Array.from({ length: 421 }, (_, k) => heatColor(120 + k));
// Log2 flux relative to Earth, then illustrative shadow and highlight RGB.
// Interpolate both ends of the tonal range to retain chroma across the limb.
const swatches = [
  [-3, [30, 51, 101], [156, 204, 254]],
  [0,  [29, 75, 100], [174, 222, 227]],
  [3,  [75, 61, 98],  [237, 198, 173]],
  [7,  [108, 53, 55], [255, 209, 148]],
  [13, [141, 54, 30], [255, 230, 175]],
];
function palette(body) {
  const stop = Math.max(-3, Math.min(13, Math.log2(incidentFlux(body))));
  const i = swatches.findIndex(([x], i) => i > 0 && x >= stop);
  const a = swatches[i - 1], b = swatches[i], t = (stop - a[0]) / (b[0] - a[0]);
  return [1, 2].map((k) => a[k].map((v, c) => v + (b[k][c] - v) * t));
}

// Sample a continuous 3D field on the sphere. No UV-space seam, polar
// singularity, moving screen-space noise or per-pixel object allocations.
// The IDs of neighboring worlds often differ only by their final letter.
// Mix all bits before using independent ranges for scale, phase and tint.
function planetSeed(body) {
  let hash = 2166136261;
  for (const c of body.id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

// Fine brush strokes are evaluated on the visible hemisphere only. Fade
// high frequencies out before their wavelengths fall below a few pixels.
// Parameters are shared with the fragment shader in globes.js.
export function surfaceBrush(body, radius) {
  if (!body.letter || radius <= 74 || phaseCurves[body.id]) return null;
  const hash = planetSeed(body), style = styleIndex(body.radiusEarth);
  const stretch = [1, 1.15, 2.35, 3.65][style];
  return [
    (hash & 4095) / 128, stretch,
    clamp((radius - 74) / 140) * [0.28, 0.19, 0.18, 0.16][style],
    clamp((radius - 260) / 275),
  ];
}
export function brushLight(brush, x, y, z) {
  const seed = brush[0], stretch = brush[1];
  const curl = noise(7*x + seed, 10*y, 7*z) - .5;
  const u = x + .11*z*curl, v = stretch*y + .09*curl, w = z - .11*x*curl;
  const fold = noise(19*u + seed, 21*v, 19*w) - .5;
  const fine = noise(51*u, 53*v + 2.7*fold, 51*w + seed) - .5;
  const grain = brush[3] ? noise(153*u + seed, 167*v + 3*fold, 153*w) - .5 : 0;
  return brush[2] * (.6*fold + fine + .72*brush[3]*grain);
}

function illustration(body, width) {
  const [low, high] = palette(body);
  const style = styleIndex(body.radiusEarth);
  const hash = planetSeed(body);
  const a = (hash & 1023) / 32, b = ((hash >>> 10) & 1023) / 32;
  const scale = 1.6 + (hash >>> 20) / 2048;
  const grain = clamp((width - 96) / 320);
  const jets = 7 + 1.1 * body.radiusEarth;
  const accent = ((hash >>> 12) & 255) / 127.5 - 1;
  const sweep = 0.5 + (hash >>> 24) / 215;
  const bias = ((hash >>> 8) & 255) / 255;
  return (data, offset, x, y, z) => {
    const flow = noise(a + scale*x, scale*y, b + scale*z) - 0.5;
    const curl = noise(5*x + b, 5*y + 2*flow, 5*z + a) - 0.5;
    const fine = noise(17*x + flow, 17*y + 2*curl, 17*z + b) - 0.5;
    const dust = grain ? grain * (noise(52*x + a, 52*y, 52*z) - 0.5) : 0;
    let light;
    if (style === 0) {
      const p = 0.74*flow + 0.58*curl + 0.38*fine + 0.26*dust;
      const grains = clamp(6*p + bias);
      light = 0.13 + 0.66*grains + 0.27*fine + 0.44*dust;
    } else if (style === 1) {
      const vein = Math.abs(flow + 0.42*curl + 0.18*fine + 0.08*dust);
      const rim = clamp(1 - 32*Math.abs(vein - .06 - bias*.09));
      light = 0.14 + 0.57*clamp(4*vein) + 0.52*flow + 0.19*fine + 0.17*dust + 0.22*rim;
    } else if (style === 2) {
      const folds = noise(b + 2*x + curl, 6*sweep*y + 3*flow + curl, 2*z + a);
      const mist = noise(6*x, 20*sweep*y + 5*flow + 3*curl + fine, 6*z + b);
      const silk = clamp(1 - 11*Math.abs(mist - .3 - bias*.35));
      light = 0.01 + 0.62*folds + 0.32*mist + 0.46*flow + 0.09*fine + 0.15*silk;
    } else {
      const latitude = y + (1 - y*y) * (0.09*flow + 0.046*curl + 0.008*fine);
      const phase = jets*latitude + b + .46*Math.sin(9*latitude + a);
      const belts = Math.cos(phase * Math.PI + 0.66*Math.sin(phase*1.7));
      const edge = noise(4*x + b, 3*phase + curl, 4*z + a);
      light = 0.32 + 0.24*belts + 0.41*edge + 0.36*curl + 0.08*dust;
    }
    const v = clamp(light);
    const mid = v*(1-v)*4;
    const tint = mid * (accent + flow + curl*.5);
    data[offset] = low[0] + (high[0] - low[0])*v + 11*tint;
    data[offset+1] = low[1] + (high[1] - low[1])*v + 34*tint;
    data[offset+2] = low[2] + (high[2] - low[2])*v - 22*tint;
  };
}
export function paintSurface(body, data, w = 512, h = 256) {
  const thermal = !!phaseCurves[body.id];
  const paint = thermal ? null : illustration(body, w);
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h,
      parallel = Math.cos(Math.PI * (v - 0.5));
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w,
        offset = 4 * (j * w + i);
      if (thermal) {
        const cosine = parallel * Math.cos((u - 0.5) * 2 * Math.PI);
        const k = Math.round(
          420 * clamp((thermalBrightness(body, cosine) - 120) / 420),
        );
        data.set(heatScale[k], offset);
      } else {
        const angle = 2 * Math.PI * i / (w - 1);
        const x = parallel * Math.cos(angle), z = parallel * Math.sin(angle);
        const y = Math.sin(Math.PI * (v - 0.5));
        paint(data, offset, x, y, z);
      }
      data[offset + 3] = 255;
    }
  }
}
export function imaginedSurface(body) {
  const canvas = layer(512, 256),
    ctx = canvas.getContext("2d");
  const out = ctx.createImageData(512, 256);
  paintSurface(body, out.data);
  ctx.putImageData(out, 0, 0);
  return canvas;
}
