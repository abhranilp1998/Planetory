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
  const stretch = [1, 1.1, 2.25, 3.1][style] * (.83 + (hash >>> 24) / 750);
  return [
    (hash & 4095) / 128, stretch,
    clamp((radius - 74) / 140) * [0.32, 0.24, 0.235, 0.205][style],
    clamp((radius - 260) / 275),
  ];
}
export function brushLight(brush, x, y, z) {
  const seed = brush[0], stretch = brush[1];
  const curl = noise(7*x + seed, 10*y, 7*z) - .5;
  const u = x + .11*z*curl, v = stretch*y + .09*curl, w = z - .11*x*curl;
  const fold = noise(19*u + seed, 21*v, 19*w) - .5;
  const fine = noise(47*u + 1.7*curl, 49*v + 3.4*fold, 47*w + seed) - .5;
  const grain = brush[3] ? noise(153*u + seed, 167*v + 4*fold, 153*w) - .5 : 0;
  // Follow the curved isobands, fading the thin highlights at small sizes.
  const thread = Math.max(0, 1 - 6*Math.abs(fine + .45*fold - .13));
  return brush[2] * (.68*fold + fine + brush[3]*(.76*grain + .6*(thread-.23)));
}

// Sample broad folds on a sparse spherical grid, then interpolate before
// painting fine marks. The preview and the full map use the same control
// points. Only two rows live at once, including a duplicate longitude.
const steps = 128, stride = steps + 1;
const cosine = new Float64Array(stride), sine = new Float64Array(stride);
for (let i = 0; i < steps; i++) {
  cosine[i] = Math.cos(2 * Math.PI * i / steps);
  sine[i] = Math.sin(2 * Math.PI * i / steps);
}
cosine[steps] = 1;

function interpolate(line, n, t) {
  return line[n] + (line[n+1] - line[n])*t;
}

function illustration(body, data, width, height) {
  const [low, high] = palette(body);
  const style = styleIndex(body.radiusEarth);
  const hash = planetSeed(body);
  const a = (hash & 1023) / 32, b = ((hash >>> 10) & 1023) / 32;
  const scale = 1.4 + (hash >>> 20) / 1550;
  const grain = clamp((width - 96) / 320);
  const accent = ((hash >>> 12) & 255) / 127.5 - 1;
  const sweep = 0.5 + (hash >>> 24) / 185;
  const bias = ((hash >>> 8) & 255) / 255;
  // An oblique sweep for veils and asymmetric bends in the bands.
  // These are drawings. Neither vorticity nor rotation is inferred.
  const tilt = style === 2 ? .56*accent : (style === 3 ? .02 : .34)*accent;
  const axis = Math.sqrt(1 - tilt*tilt);
  const ca = Math.cos(a), sa = Math.sin(a);
  const center = .94*bias - .47;
  const pull = ((hash & 1) ? 1 : -1) * (.42 + sweep*.48);
  function row(yIndex, values) {
    const angle = Math.PI * (2*yIndex/steps - .5);
    const y = Math.sin(angle), radius = Math.cos(angle);
    for (let i = 0; i <= steps; i++) {
      const x = radius*cosine[i], z = radius*sine[i];
      const east = ca*x - sa*z, depth = sa*x + ca*z;
      const lat = y*axis + east*tilt;
      const across = east*axis - y*tilt;
      const flow = noise(a+scale*x,scale*y,b+scale*z) - .5;
      const curl = noise(5*x+b,5*y+2*flow,5*z+a) - .5;
      const d = lat - center;
      const eddy = clamp(1 - 3.4*across*across - 12*d*d - 4*(1-depth)*(1-depth));
      const shift = pull*eddy*eddy;
      const arc = lat + shift*(across - shift*d);
      values[i] = flow;
      values[i+stride] = curl;
      values[i+2*stride] = arc;
      values[i+3*stride] = noise(b+2*x+curl, 5*sweep*arc+2*flow+curl, 2*z+a)-.5;
    }
  }
  const top = new Float32Array(4*stride), bottom = new Float32Array(4*stride);
  const line = new Float32Array(4*stride);
  // Each map gets one irregular belt profile. Reuse it along the bent
  // latitude field, so spans and narrow tracers vary together.
  const belts = style === 3 ? new Float32Array(2048) : null;
  if (belts) for (let i = 0; i < belts.length; i++) {
    const lat = (i/2047 - .5)*2.6;
    const p = lat * (3 + .7*body.radiusEarth) + a;
    const t = p + (noise(.68*p,b,a)-.5)*.8;
    const broad = noise(t,b,a) - .5;
    const tracer = noise(4.2*t,b,a) - .5;
    belts[i] = .48 + .92*broad + .4*tracer + .23*(noise(11*t,a,b)-.5);
  }
  function paint(offset, flow, curl, arc, fold) {
    const rough = flow + .66*curl + .27*fold;
    const fine = noise(7*rough + a, 14*arc + 5*flow, 5*fold + b) - .5;
    const dust = grain ? grain*(noise(20*rough, 36*arc + 8*fold, 9*fine + a)-.5) : 0;
    let light;
    if (style === 0) {
      const p = .66*flow + .54*curl + .27*fold + .27*fine + .32*dust;
      const grains = clamp(5*p + bias);
      const flecks = clamp(10*(Math.abs(dust + .36*fine) - .25));
      light = .15 + .53*grains + .42*p + .21*fine + .24*dust + .42*flecks*(.58-grains);
    } else if (style === 1) {
      const trace = flow + .35*curl + .23*fold + .11*fine + .048*dust;
      const vein = Math.abs(trace + .12*arc);
      const rim = clamp(1 - 40*Math.abs(vein - .06 - bias*.09));
      light = .09 + .54*clamp(4*vein) + .46*flow + .19*fine + .17*dust + .26*rim + .15*fold;
    } else if (style === 2) {
      const mist = noise(3*curl+a,17*sweep*arc+4*flow+2*fold+fine,2*flow+b)-.5;
      const silk = clamp(1 - 13*Math.abs(mist + .18 - bias*.36));
      light = .42 + .71*fold + .39*mist + .63*flow + .18*fine + .15*dust + .20*silk;
    } else {
      const latitude = arc + (1-arc*arc)*(.092*flow + .041*curl + .023*fold + .009*fine + .004*dust);
      const p = clamp(.5 + latitude/2.6)*2047;
      const k = Math.min(2046,Math.floor(p));
      light = belts[k] + (belts[k+1]-belts[k])*(p-k) + .26*fold + .17*curl + .17*fine + .07*dust;
    }
    const value = clamp(light), mid = value*(1-value)*4;
    const tint = mid * (accent + flow + curl*.5);
    data[offset] = low[0] + (high[0] - low[0])*value + 11*tint;
    data[offset+1] = low[1] + (high[1] - low[1])*value + 21*tint;
    data[offset+2] = low[2] + (high[2] - low[2])*value - 20*tint;
    data[offset+3] = 255;
  }
  let previous = -2;
  const du = steps/Math.max(1,width-1);
  for (let j = 0; j < height; j++) {
    const v = (j + .5)/height*steps/2;
    const k = Math.floor(v);
    if (k !== previous) {
      if (k !== previous+1) row(k,top);
      else top.set(bottom);
      row(k+1,bottom);
      previous = k;
    }
    for (let i=0;i<line.length;i++) line[i] = top[i] + (bottom[i]-top[i])*(v-k);
    for (let i=0;i<width;i++) {
      const u = i*du, left = Math.min(steps-1,Math.floor(u));
      const f = u-left;
      const flow = interpolate(line,left,f), curl = interpolate(line,left+stride,f);
      const arc = interpolate(line,left+2*stride,f), fold = interpolate(line,left+3*stride,f);
      paint(4*(j*width+i), flow, curl, arc, fold);
    }
  }
}

export function paintSurface(body, data, w = 512, h = 256) {
  if (!phaseCurves[body.id]) return illustration(body, data, w, h);
  // The fitted cosine field is symmetric about both axes. The uniform
  // nightside uses the same color in every row.
  const half = Math.ceil(w/2), cosines = new Float64Array(half);
  for (let i=0;i<half;i++) cosines[i]=Math.cos(((i+.5)/w-.5)*2*Math.PI);
  const night = Math.round(420*clamp((thermalBrightness(body,-1)-120)/420));
  for (let j=0;j<Math.ceil(h/2);j++) {
    const parallel = Math.cos(Math.PI*((j+.5)/h-.5));
    for (let i=0;i<half;i++) {
      const mu = parallel*cosines[i];
      const k = mu<=0 ? night : Math.round(420*clamp((thermalBrightness(body,mu)-120)/420));
      const offset = 4*(j*w+i), mirror = 4*((j+1)*w-1-i);
      data.set(heatScale[k],offset);
      data.set(heatScale[k],mirror);
      data[offset+3] = data[mirror+3] = 255;
    }
    data.copyWithin(4*(h-1-j)*w,4*j*w,4*(j+1)*w);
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
