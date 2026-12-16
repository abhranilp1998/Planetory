import assert from "node:assert/strict";
import test from "node:test";
import { COSMIC_CATALOG } from "../dist/cosmic-catalog.js";
import hyg from "../dist/bright-stars.js";
import { chartDirections } from "../dist/chart-directions.js";
import { objects } from "../dist/cosmic-objects.js";
import { factsFor, notesFor, referencesFor } from "../dist/object-details.js";

test("Alpha Centauri chart directions follow the correct HIP components to J2000", () => {
  const changed = chartDirections.filter((row, i) => {
    assert.deepEqual(row.slice(0, 7), hyg[i].slice(0, 7));
    return row[7] !== hyg[i][7] || row[8] !== hyg[i][8];
  });
  assert.deepEqual(changed.map(row => row[1]).sort(), [71681, 71683]);
  const rad = Math.PI / 180;
  // Independent check using ESA Hipparcos J1991.25 coordinates (degrees)
  // and component proper motions (mas/yr). Allow 1" for curvature and rounding.
  for (const [id, hip, alpha, delta, east, north] of [
    ["rigil-kentaurus", 71683, 219.92041034, -60.83514707, -3678.19, 481.84],
    ["toliman", 71681, 219.91412833, -60.83947139, -3600.35, 952.11],
  ]) {
    const n = objects.get(id);
    assert.equal(n.hip, hip);
    const { ra, dec } = n.coordinates;
    const dx = (15 * ra - alpha) * Math.cos(delta * rad) * 3600;
    const dy = (dec - delta) * 3600;
    assert.ok(Math.hypot(dx - east * .00875, dy - north * .00875) < 1, id);
    const facts = new Map(factsFor(n));
    assert.equal(facts.get("Right ascension (J2000)"), ra + " h");
    assert.equal(facts.get("Declination (J2000)"), dec + "°");
  }
  for (const id of ["rigil-kentaurus", "toliman", "star-chart", "night-sky"]) {
    const n = objects.get(id);
    assert.ok(referencesFor(n).some(([,url]) => url.includes("2104.10086")), id);
    assert.match(notesFor(n), /Akeson/);
  }
});

test("Alpha Centauri B lies southwest of A at the 2000.0 orbital phase", () => {
  // Akeson et al. table 8, projected relative orbit. Solve for true anomaly
  // independently of the catalog's precomputed absolute directions.
  const rad = Math.PI / 180;
  const M = 2 * Math.PI * (2000 - 1955.564) / 79.762;
  const e = 0.51947;
  let E = M;
  for (let j = 0; j < 40; j++) E = M + e * Math.sin(E);
  const anomaly = Math.atan2(Math.sqrt(1 - e*e) * Math.sin(E), Math.cos(E) - e);
  const r = 17.4930 * (1 - e * Math.cos(E));
  const node = 205.073 * rad, u = 231.519 * rad + anomaly;
  const x = r * Math.cos(u), y = r * Math.sin(u) * Math.cos(79.2430 * rad);
  const east = x * Math.sin(node) + y * Math.cos(node);
  const north = x * Math.cos(node) - y * Math.sin(node);
  const a = objects.get("rigil-kentaurus").coordinates;
  const b = objects.get("toliman").coordinates;
  const dx = (b.ra - a.ra) * 15 * 3600 * Math.cos((a.dec + b.dec) * rad / 2);
  const dy = (b.dec - a.dec) * 3600;
  assert.ok(dx < 0 && dy < 0);
  assert.ok(Math.hypot(dx - east, dy - north) < 0.3);
  assert.ok(Math.abs(Math.hypot(dx, dy) - 14.13) < 0.3);
});

test("The radiation example quadruples the age while doubling the spacing", () => {
  const { description, scaleFactor } = COSMIC_CATALOG["radiation-only"];
  const [, start, end] = description.match(/model time from (\d+\.\d+) to (\d+\.\d+)/);
  assert.match(description, /doubles.*four times as old/);
  assert.equal(Number(end), 4 * Number(start));
  assert.equal(Number(end) - Number(start), 3 * Number(start));
  assert.equal(scaleFactor(Number(end)), 2 * scaleFactor(Number(start)));
});

test("The four expansion curves satisfy the flat Friedmann equation on the slider interval", () => {
  const rates = {};
  for (const [id, matter, radiation, vacuum] of [
    ["radiation-only", 0, 1, 0],
    ["matter-only", 1, 0, 0],
    ["vacuum-only", 0, 0, 1],
    ["lambda-cdm", 0.315, 0, 0.685],
  ]) {
    const a = COSMIC_CATALOG[id].scaleFactor;
    // Differentiate in normalized time and compare H²/H(ref)² to the
    // density law. This checks the curve without restating its solution.
    const dt = 1e-5;
    const H = (t) => (a(t + dt) - a(t - dt)) / (2 * dt * a(t));
    assert.ok(Math.abs(a(1) - 1) < 1e-12, id);
    rates[id] = H(1);
    for (const t of [0.2, 0.25, 0.7, 1, 1.5, 2.5]) {
      assert.ok(H(t) > 0, id);
      const density = matter / a(t) ** 3 + radiation / a(t) ** 4 + vacuum;
      assert.ok(Math.abs((H(t) / H(1)) ** 2 / density - 1) < 1e-8, id);
    }
  }
  for (const id of ["matter-only", "vacuum-only"])
    assert.ok(Math.abs(rates[id] - 2/3) < 1e-8, id);
});
