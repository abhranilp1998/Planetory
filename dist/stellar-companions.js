// ESA Hipparcos (1997) H62–67, epoch J1991.25. The original extract and
// quality flags are in research/audit/stellar-pairs.csv. HIP 69673 omitted
// because the proposed companion was not borne out by interferometry.
export const skyPairs = Object.fromEntries([
  [9640, "AB", 63, 9.576, 0.011, 2.69, 0.05],
  [25930, "AD", 140, 0.267, 0.003, 1.35, 0.03],
  [26727, "AB", 164, 2.419, 0.006, 2.13, 0.03],
  [36850, "AB", 76, 3.124, 0.002, 1.04, 0.01],
  [41037, "AB", 132, 0.463, 0.005, 1.96, 0.02],
  [42913, "AB", 5, 0.736, 0.014, 3.58, 0.07],
  [50583, "AB", 124, 4.581, 0.005, 1.15, 0.01],
  [54061, "AB", 270, 0.672, 0.006, 2.92, 0.03],
  [60718, "AB", 113, 4.102, 0.002, 0.39, 0.01],
  [65378, "AC", 152, 14.431, 0.007, 1.62, 0.03],
  [68702, "AB", 234, 0.871, 0.012, 3.37, 0.07],
  [72105, "AB", 341, 2.867, 0.003, 2.19, 0.02],
  [78401, "AB", 344, 0.131, 0.025, 2.22, 0.41],
  [84012, "AB", 251, 0.466, 0.003, 0.51, 0.01],
  [86228, "AB", 315, 6.465, 0.025, 3.39, 0.18],
  [93506, "AB", 273, 0.404, 0.008, 0.21, 0.02],
].map(([hip, labels, angle, separation, error, delta, sigma]) => {
  // East at left. Screen y increases downwards. H63 runs from N through E.
  const a = angle * Math.PI / 180;
  return [hip, { labels, angle, separation, error, delta, sigma,
    dx: -Math.sin(a), dy: -Math.cos(a), fluxRatio: 10 ** (0.4 * delta) }];
}));

// Physical radii (solar units) are separate from angular measurements.
// Render materials are stable objects for the stellar shader's WeakMap.
// They have no routes or orbital elements and never enter object counts.
function component(id, label, radius, error, color, starType = "star") {
  return { id, label, radius, error, color, starType };
}
export const radiusPairs = {
  24608: {
    first: component("capella-aa", "Aa", 11.98, 0.57, "#ffcc94", "giant"),
    second: component("capella-ab", "Ab", 8.83, 0.33, "#fff2d9", "giant"),
    reference: ["Torres et al. · Revised Capella radii", "https://arxiv.org/abs/1505.07461"],
  },
  28360: {
    first: component("menkalinan-a", "A", 2.762, 0.017, "#e3ecff"),
    second: component("menkalinan-b", "B", 2.568, 0.017, "#e6eeff"),
    reference: ["Southworth et al. · β Aurigae eclipses", "https://arxiv.org/abs/astro-ph/0703634"],
  },
  36850: {
    first: component("castor-aa", "Aa", 2.089, 0.005, "#d2e2ff"),
    second: component("castor-ba", "Ba", 1.648, 0.011, "#e3ecff"),
    reference: ["Torres et al. · Castor Aa and Ba", "https://arxiv.org/pdf/2210.16322#page=10"],
  },
};
for (const { first, second } of Object.values(radiusPairs)) {
  first.pairSlot = 0;
  second.pairSlot = 1;
}

// Orthographic comparison with compressed spacing and independent roll.
// The default view is composed for inspection. No epoch or orbit implied.
export function projectDisks(n, m, r) {
  const { first, second } = n.radiusPair;
  const ratio = second.radius / first.radius;
  const radius = 2 * r / (1 + ratio + 2.65);
  const u = n.skyPair?.dx ?? Math.cos(0.36);
  const v = n.skyPair ? -n.skyPair.dy : Math.sin(0.36);
  const x = m[0] * u + m[1] * v, y = -(m[3] * u + m[4] * v);
  const primary = radius - r, secondary = r - radius * ratio;
  const a = { star: first, x: x * primary, y: y * primary, r: radius };
  const b = { star: second, x: x * secondary, y: y * secondary, r: radius * ratio };
  return m[6] * u + m[7] * v < 0 ? [b, a] : [a, b];
}
