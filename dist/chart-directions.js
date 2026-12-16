import hyg from "./bright-stars.js";

export const alphaCentauriSource = [
  "Akeson et al. · Alpha Centauri orbit and motion, tables 8–9",
  "https://arxiv.org/pdf/2104.10086#page=15",
];

// Leave the HYG v4.0 extract intact. Its two Alpha Centauri entries use
// the same motion and retain approximately the 1991.25 separation.
// Approximate ICRS directions at J2000.0, in hours and degrees. Propagate
// the fitted barycenter from 2019.5, then add each component's orbital
// displacement. See research/audit/release-deepsky.md for the calculation.
const atJ2000 = new Map([
  [71683, [14.66012, -60.8341]], // A · Rigil Kentaurus
  [71681, [14.65976, -60.8370]], // B · Toliman
]);

export const chartDirections = hyg.map(row => {
  const direction = atJ2000.get(row[1]);
  return direction ? [...row.slice(0, 7), ...direction] : row;
});
