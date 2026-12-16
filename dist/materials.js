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
export function exoplanetView(body) {
  const curve = phaseCurves[body?.id];
  if (!curve)
    return {
      label: "Radius model",
      summary:
        "Radius ≈ " + body.radiusEarth + " × Earth’s. Estimated starlight ≈ " +
        Number(incidentFlux(body).toPrecision(2)) + " × Earth’s. Surface detail is illustrative.",
      note: "The globe represents the measured radius. Its blue-to-amber tint encodes estimated starlight at the orbit. The surface is unresolved, so the shading is illustrative.",
    };
  return {
    label: "Webb thermal model",
    summary:
      "Rotate the model to compare inferred heat on both sides. Blue marks 120 K and cream marks 540 K.",
    note: "False color spans 120–540 K. The heat pattern uses nominal brightness temperatures from the 15 μm phase-curve fit. Nightside temperatures are weakly constrained and surface geography is unresolved.",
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
export function paintSurface(body, data, w = 512, h = 256) {
  const thermal = !!phaseCurves[body.id];
  const flux = clamp((Math.log2(incidentFlux(body)) + 3) / 16);
  const base = [53 + 112 * flux, 112 + 15 * flux, 180 - 96 * flux];
  // Stable, continuous illustration. Tint encodes flux. Broad, lower
  // contrast patterns give larger worlds a visible sense of rotation.
  let seed = 0;
  for (const c of body.id) seed = (seed * 31 + c.charCodeAt(0)) & 1023;
  const offsetSeed = seed / 32;
  const banding = clamp((body.radiusEarth - 1.5) / 4);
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
        const flow = noise(3*x + offsetSeed, 3*y, 3*z);
        const cloud = noise(8*x, 8*y + 2*flow, 8*z + offsetSeed);
        const detail = noise(27*x + flow, 27*y + cloud, 27*z);
        const bands = noise(4*x + cloud, 34*y + flow, 4*z + offsetSeed);
        const value = 51*(flow-.5) + 34*(cloud-.5) + 18*(detail-.5) +
          49*banding*(bands-.5);
        for (let k = 0; k < 3; k++) data[offset + k] = base[k] + value;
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
