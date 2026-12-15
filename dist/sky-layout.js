import { objects, starIds } from "./cosmic-objects.js";
// The wide views are navigable montages, not angular sky coordinates.
// Each entry specifies a projected center, apparent width and a depth plane.
// Chapters are represented by a single example each. Their positions
// organize the catalog and carry no implication of relative distance.
const sky = [
  ["galaxies", 0.532, 0.468, 0.323, 1.05],
  ["stars", 0.313, 0.367, 0.076, 1.08],
  ["solar-neighborhood", 0.84, 0.295, 0.16, 1],
  ["worlds", 0.808, 0.666, 0.167, 0.87],
  ["moons", 0.137, 0.316, 0.089, 0.83],
  ["asteroids", 0.337, 0.669, 0.084, 0.78],
  ["black-holes", 0.672, 0.231, 0.095, 0.93],
  ["fields", 0.6, 0.772, 0.12, 0.98],
  ["clusters", 0.72, 0.5, 0.087, 0.93],
];
const galaxyMap = [
  ["whirlpool", 0.385, 0.395, 0.195, 0.9],
  ["milky-way", 0.581, 0.438, 0.207, 1.1],
  ["andromeda", 0.13, 0.265, 0.163, 0.92],
  ["lmc", 0.477, 0.176, 0.085, 0.64],
  ["triangulum", 0.286, 0.183, 0.085, 0.7],
  ["pinwheel", 0.812, 0.266, 0.14, 0.94],
  ["cartwheel", 0.905, 0.52, 0.108, 0.73],
  ["cigar", 0.504, 0.722, 0.126, 0.88],
  ["bodes", 0.358, 0.583, 0.123, 0.78],
  ["ngc-1300", 0.729, 0.615, 0.145, 0.8],
  ["sombrero", 0.137, 0.478, 0.178, 0.94],
  ["centaurus-a", 0.852, 0.706, 0.092, 0.68],
  ["m87", 0.674, 0.185, 0.082, 0.7],
  ["stephans-quintet", 0.648, 0.745, 0.096, 0.7],
  ["sculptor", 0.372, 0.73, 0.132, 0.84],
];
const starMap = [
  ["sun", 0.52, 0.422, 0.09, 1.15],
  ["sirius", 0.72, 0.274, 0.068, 0.95],
  ["proxima-centauri", 0.327, 0.338, 0.043, 0.8],
  ["barnards-star", 0.126, 0.46, 0.034, 0.72],
  ["betelgeuse", 0.792, 0.584, 0.096, 1],
  ["antares", 0.215, 0.211, 0.068, 0.93],
  ["polaris", 0.492, 0.176, 0.04, 0.77],
  ["vega", 0.627, 0.684, 0.056, 0.94],
  ["rigel", 0.411, 0.64, 0.063, 0.87],
  ["fomalhaut", 0.888, 0.376, 0.042, 0.8],
  ["crab-pulsar", 0.875, 0.724, 0.044, 0.85],
  ["eta-carinae", 0.289, 0.509, 0.058, 0.95],
  ["trappist-1-star", 0.535, 0.766, 0.039, 0.75],
  ["kepler-186-star", 0.889, 0.175, 0.034, 0.69],
];
import { polarMap, polarStars } from "./polar-sky.js";
const charts = {
  "star-chart": polarStars,
  "night-sky": objects.get("night-sky").children.map((id) => [id]),
  universe: sky,
  clusters: [
    ["pleiades", 0.29, 0.34, 0.22, 1],
    ["hyades", 0.72, 0.34, 0.23, 1],
    ["m13", 0.29, 0.63, 0.24, 1],
    ["r136", 0.72, 0.63, 0.22, 1],
  ],
  galaxies: galaxyMap,
  stars: starMap,
  "local-group": [
    ["milky-way", 0.522, 0.39, 0.36, 1.1],
    ["andromeda", 0.823, 0.43, 0.266, 0.9],
    ["triangulum", 0.267, 0.295, 0.18, 0.85],
    ["lmc", 0.644, 0.746, 0.161, 0.87],
  ],
  "solar-neighborhood": [],
  worlds: [],
  "black-holes": [
    ["sgr-a", 0.395, 0.38, 0.38, 1],
    ["m87-star", 0.775, 0.41, 0.55, 1],
  ],
  supernovae: [
    ["cassiopeia-a", 0.22, 0.33, 0.272, 1],
    ["sn-1987a", 0.51, 0.33, 0.21, 1],
    ["crab-nebula", 0.81, 0.33, 0.285, 1],
    ["tycho", 0.46, 0.68, 0.22, 1],
    ["veil", 0.76, 0.68, 0.206, 1],
  ],
  fields: [
    ["supernovae", 0.39, 0.68, 0.2, 1],
    ["smacs-0723", 0.531, 0.432, 0.383, 1.15],
    ["hudf", 0.813, 0.365, 0.215, 0.8],
    ["jades", 0.267, 0.287, 0.205, 0.9],
    ["veil", 0.717, 0.715, 0.168, 1],
  ],
};
// Keep each map legible. Each additional sheet has a separate set of
// objects, with navigation back to the exact sheet the visitor left.
const slots = [
  [0.1, 0.265],
  [0.3, 0.24],
  [0.49, 0.255],
  [0.69, 0.245],
  [0.88, 0.26],
  [0.155, 0.45],
  [0.35, 0.458],
  [0.545, 0.455],
  [0.74, 0.46],
  [0.91, 0.49],
  [0.35, 0.68],
  [0.49, 0.72],
  [0.63, 0.68],
  [0.764, 0.725],
  [0.91, 0.69],
];
export const batchSize = 15;
function sheet(ids, scale) {
  return ids.map((id, i) => [
    id,
    ...slots[i % batchSize],
    scale(objects.get(id), i),
    0.87 + 0.15 * Math.sin(i),
  ]);
}
charts.stars = sheet(
  [
    ...starMap.map((x) => x[0]),
    ...starIds.filter((id) => !starMap.some((x) => x[0] === id)),
  ],
  (n) => (n.starType === "giant" ? 0.075 : n.hip ? 0.048 : 0.057),
);
charts["solar-neighborhood"] = sheet(
  objects.get("solar-neighborhood").children,
  (n) => 0.1 + 0.008 * n.system.planets.length,
);
charts.moons = sheet(objects.get("moons").children, () => 0.101);
charts.asteroids = sheet(objects.get("asteroids").children, () => 0.15);
charts.worlds = sheet(objects.get("worlds").children, (n) =>
  n.id === "saturn"
    ? 0.142
    : Math.min(0.108, 0.058 + 0.012 * Math.sqrt(n.body.diameterKm / 12756)),
);
export function pageCount(id) {
  if (id === "star-chart" || id === "night-sky") return 1;
  return Math.ceil((charts[id]?.length || 0) / batchSize);
}
export function chartFor(id) {
  return Object.hasOwn(charts, id) ? charts[id] : undefined;
}
export function shortName(n) {
  return (
    {
      "smacs-0723": "Webb’s First Deep Field",
      jades: "JADES",
      fields: "Telescope",
      "solar-neighborhood": "Systems",
      hudf: "Hubble Ultra Deep Field",
      lmc: "Magellanic Cloud",
      m87: "M87",
    }[n.id] || n.name.replace(/ Galaxy$/, "")
  );
}
export function measure(n) {
  if (n.id === "milky-way") return "Our home galaxy";
  if (n.id === "local-group") return "Over 50 galaxies";
  const d =
    n.facts.find(([key]) => /distance|diameter/i.test(key))?.[1] ||
    n.facts[0]?.[1] ||
    n.kind;
  return d
    .replace("≈", "")
    .replace("million light-years", "Mly")
    .replace("light-years", "ly")
    .replace("light-minutes", "light-min");
}
// Preserve clear sightlines between the field, annotations and the lower title.
export function projectChart(id, w, h, page = 0) {
  if (id === "night-sky") return []; // Requires a time and observing location.
  if (id === "star-chart") return polarMap(w, h);
  const vertical = w / h < 1.13;
  const mobile = w < 600;
  const items = charts[id].slice(page * batchSize, (page + 1) * batchSize);
  // Short landscape displays reserve the left column for controls.
  // Keep a consistent grid even on the last (partly filled) sheet.
  if (w >= 550 && h < 560) {
    const rows = Math.ceil(items.length / 5);
    const cols = Math.ceil(items.length / rows);
    const top = w <= 730 ? 85 : 63;
    const cell = (h - top - 68) / rows;
    const colWidth = (w * 0.638) / cols;
    return items.map(([key, , , relative], i) => {
      const target = objects.get(key);
      const gap = target.body ? 24 : 20;
      const fit = Math.min(colWidth * 0.92, cell - gap);
      const scale = target.starType
        ? Math.min(1, relative * 13)
        : target.body?.letter
          ? 0.63
          : 1;
      return {
        id: key,
        x: w * 0.35 + colWidth * ((i % cols) + 0.5),
        y: top + cell * (Math.floor(i / cols) + 0.39),
        width: Math.max(19, fit * scale),
        depth: 1,
      };
    });
  }
  if (id === "asteroids") {
    const cols = vertical ? 2 : 3,
      rows = 6 / cols;
    const top = mobile ? 125 : 148,
      bottom = h - (mobile ? (h < 715 ? 175 : 198) : 205);
    const cell = Math.max(57, (bottom - top) / rows);
    return items.map(([key], i) => ({
      id: key,
      x: (w * ((i % cols) + 0.5)) / cols,
      y: top + (Math.floor(i / cols) + 0.42) * cell,
      width: Math.min((w / cols) * 0.76, cell * 0.84),
      depth: 1,
    }));
  }
  if ((id === "supernovae" || id === "fields") && vertical) {
    const top = mobile ? 139 : 169;
    const bottom = h - (mobile ? (h < 715 ? 157 : 200) : 226);
    const step = Math.max(77, (bottom - top) / 3);
    return items.map(([key], i) => ({
      id: key,
      x: w * (i === 4 ? 0.52 : i % 2 ? 0.735 : 0.265),
      y: top + step * (Math.floor(i / 2) + 0.36),
      width: Math.min(0.43 * w, step * (key === "crab-nebula" ? 1.24 : 0.95)),
      depth: 1,
    }));
  }
  if (id === "black-holes" && vertical) {
    const d = Math.min(w, h * 0.55);
    return [
      { id: "sgr-a", x: w * 0.31, y: h * 0.328, width: d * 0.58, depth: 1 },
      { id: "m87-star", x: w * 0.68, y: h * 0.535, width: d * 0.73, depth: 1 },
    ];
  }
  // Generate the portrait grid from the actual chapter count, including
  // clusters. A separate fixed list used to drop the ninth destination.
  const dense = id === "universe" || charts[id].length > 8;
  const usable = Math.min(w, 1.82 * h);
  if ((mobile || vertical) && dense) {
    const rows = Math.ceil(items.length / 3),
      start = mobile ? (h < 715 ? 120 : 142) : 148,
      limit = Math.max(
        start + 48 * rows,
        h - (mobile ? (h < 715 ? 173 : 205) : 248),
      );
    return items.map((entry, i) => {
      const [key, , , size, depth] = entry;
      const slot =
        id === "universe" || id === "galaxies"
          ? i === 0
            ? 4
            : i === 4
              ? 0
              : i
          : i;
      const col = slot % 3,
        row = Math.floor(slot / 3);
      const x = w * ([0.178, 0.5, 0.82][col] + Math.sin(row * 2.9) * 0.017);
      const y =
        start + ((row + 0.22) / rows) * (limit - start) + (col === 1 ? 8 : -2);
      return {
        id: key,
        x,
        y,
        width: Math.min(
          size * w * 1.43,
          ((limit - start) / rows) * (i === 0 ? 1.35 : 0.94),
        ),
        depth,
      };
    });
  }
  return items.map(([key, fx, fy, size, depth]) => {
    const x = fx * w;
    const y = vertical ? h * (0.075 + fy * 0.716) : fy * h;
    const width = size * usable * (vertical ? 1.04 : 1);
    return { id: key, x, y, width, depth };
  });
}
