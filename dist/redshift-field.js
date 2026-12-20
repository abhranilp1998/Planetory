import counts from "./redshift-counts.js";
import { modelAsset } from "./model-loading.js";

export const redshiftCount = (id) => Object.hasOwn(counts, id) ? counts[id] : 0;
let samples;
export function redshiftAsset() {
  if (samples) return samples;
  const path = import.meta.resolve?.("./redshift-data.js") ?? "./redshift-data.js";
  return samples = modelAsset(path, async (url) => {
    const { default: data } = await import(url);
    for (const [id, count] of Object.entries(counts)) {
      if (data[id]?.length !== count) throw new Error("Incomplete field " + id);
    }
    return data;
  });
}

export const redshiftFields = {
  jades: {
    aspect: 4.24 / 6.04,
    source: [
      "JADES · GOODS-South NIRSpec DR4",
      "https://archive.stsci.edu/hlsp/jades",
    ],
    paper: [
      "Curtis-Lake et al. · DR4 redshift catalog",
      "https://doi.org/10.1093/mnras/stag836",
    ],
  },
  hudf: {
    aspect: 1,
    source: [
      "JADES · DeepHST NIRSpec DR1",
      "https://archive.stsci.edu/hlsp/jades",
    ],
    paper: [
      "Bunker et al. · Ultra Deep Field spectroscopy",
      "https://arxiv.org/abs/2306.02467",
    ],
  },
  "smacs-0723": {
    aspect: 2.31 / 2.27,
    source: [
      "CANUCS · SMACS 0723 spectroscopy",
      "https://niriss.github.io/smacs0723",
    ],
    paper: [
      "Noirot et al. · Webb’s First Deep Field",
      "https://doi.org/10.1093/mnras/stad1019",
    ],
  },
};
// Flat ΛCDM, H0=67.4 km/s/Mpc and Ωm=0.315 (Planck 2018 base fit).
// Integrate comoving radial distance in Mpc. The plot expands the tiny
// angular footprint independently of the radial length and identifies
// sky positions of lensed images as apparent positions.
export function comovingDistance(z) {
  const steps = 192,
    span = z / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const scale = 1 + span * i;
    const weight = i === 0 || i === steps ? 1 : i % 2 ? 4 : 2;
    sum += weight / Math.sqrt(0.315 * scale ** 3 + 0.685);
  }
  return ((299792.458 / 67.4) * sum * span) / 3;
}
const distant = comovingDistance(10);
export function redshiftPositions(id) {
  const region = redshiftFields[id];
  if (!region) return [];
  const data = samples?.value;
  if (!data) throw new Error("Load redshift samples before building a field");
  return data[id].map(([name, ra, dec, z, x, y]) => {
    const depth = 0.49 - (0.98 * comovingDistance(z)) / distant;
    // Undo the display perspective at the opening angle so RA/Dec match
    // their projected angles in the target image frame.
    const angular = 0.86 * (1 - 0.36 * depth);
    return {
      name,
      ra,
      dec,
      z,
      x: x * angular,
      y: y * angular * region.aspect,
      depth,
    };
  });
}
