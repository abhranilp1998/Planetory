import test from "node:test";
import assert from "node:assert/strict";
import { EXOPLANET_SYSTEMS, exoplanetPosition, twoBodyAxisAU } from "../dist/astronomy.js";
import { objects } from "../dist/cosmic-objects.js";
import { measurements, hosts, papers } from "../dist/planet-studies.js";
import { factsFor, notesFor, referencesFor, orbitCaveat, comparisonRows, orbitReading } from "../dist/object-details.js";
import { scaleFor } from "../dist/object-scale.js";
import { incidentFlux } from "../dist/identities.js";
import { exoplanetView, paintSurface } from "../dist/materials.js";
import { searchAtlas } from "../dist/atlas-search.js";

test("Planet and host parameters match the quoted NASA extract and field-specific sources", () => {
  const ids = new Set();
  for (const s of EXOPLANET_SYSTEMS) {
    const [radius, temp, mass] = hosts[s.id];
    const refs = hosts[s.id].slice(3, 6);
    assert.deepEqual([s.radius, s.temp, s.mass], [radius, Math.trunc(temp), mass], s.id);
    for (const p of s.planets) {
      ids.add(p.id);
      const n = objects.get(p.id);
      const row = measurements[p.id];
      assert.deepEqual(row.slice(0, 3), [p.radiusEarth, p.periodDays, p.catalogDistanceAU ?? p.distanceAU], p.id);
      assert.ok(Math.abs(p.transitJD - row[3]) < 0.00000051, p.id);
      assert.ok(row[8] > 0 && row[9] < 0);
      const main = new Map(factsFor(n)).get("Radius");
      assert.ok(main.includes(String(row[8])) && main.includes(String(-row[9])), p.id);
      assert.match(notesFor(n), /composite values checked \d{4}-\d\d-\d\d/);
      for (const index of [...row.slice(4, 8), ...refs]) {
        const [name, bibcode] = papers[index];
        assert.ok(referencesFor(n).some(([label, href]) =>
          label.includes(name) && href === "https://ui.adsabs.harvard.edu/abs/" +
          encodeURIComponent(bibcode) + "/abstract"), p.id);
      }
    }
  }
  assert.deepEqual(new Set(Object.keys(measurements)), ids);
  assert.equal(ids.size, 74);
  assert.match(orbitCaveat(objects.get("kepler-32-c")), /0.58 solar masses gives 0.0693 AU.*0.09 AU/);
  assert.equal(new Map(factsFor(objects.get("kepler-186-star"))).get("Effective temperature"), "3788 K");
});

test("All 18 modeled orbits keep their archive provenance, errors and one dynamical scale per star", () => {
  let modeled = 0, unknown = 0;
  for (const system of EXOPLANET_SYSTEMS) {
    const chosen = ["kepler-186", "kepler-32", "kepler-90"].includes(system.id);
    const parent = objects.get(system.id);
    const outer = system.planets.at(-1);
    assert.equal(scaleFor(parent).km, outer.distanceAU * 149597870.7);
    assert.equal(scaleFor(parent).label.includes("modeled"), chosen);
    for (const [, value] of comparisonRows(parent).slice(2, 4))
      assert.equal(value.includes("(model)"), chosen);
    for (const body of system.planets) {
      const n = objects.get(body.id), facts = new Map(factsFor(n));
      assert.equal(facts.has("Catalog semimajor axis"), chosen, body.id);
      assert.equal(facts.has("Modeled semimajor axis"), chosen, body.id);
      if (!chosen) {
        assert.equal(body.distanceAU, measurements[body.id][2]);
        continue;
      }
      modeled++;
      const [axisHigh, axisLow, periodHigh, periodLow] = measurements[body.id].slice(10);
      const quoted = facts.get("Catalog semimajor axis");
      if (axisHigh == null) {
        unknown++;
        assert.equal(axisLow, null);
        assert.match(quoted, /uncertainty unlisted/);
      } else {
        assert.ok(quoted.includes(String(axisHigh)) && quoted.includes(String(-axisLow)));
      }
      assert.ok(periodHigh > 0 && periodLow < 0);
      assert.ok(notesFor(n).includes("sensitivity check"));
      assert.ok(referencesFor(n).some(([label]) => label.includes("catalog axis")));
      const distance = body.distanceAU;
      const mass = (distance * 149597870700) ** 3 * (2 * Math.PI / (86400 * body.periodDays)) ** 2 / 1.3271244e20;
      assert.ok(Math.abs(mass - system.mass) < 1e-12, body.id);
      const position = exoplanetPosition(body, Date.UTC(2026, 11, 16));
      assert.ok(Math.abs(Math.hypot(position.x, position.y) - distance) < 1e-12, body.id);
      assert.equal(orbitReading(n).au, distance);
      assert.equal(incidentFlux(body), (system.radius / distance) ** 2 * (system.temp / 5772) ** 4);
      assert.equal(new Map(comparisonRows(n)).get("Semimajor axis"), Number(distance.toPrecision(3)) + " AU (model)");
    }
  }
  assert.deepEqual([modeled, unknown], [18, 6]);
  const c = objects.get("kepler-32-c");
  assert.equal(c.body.catalogDistanceAU, 0.09);
  assert.equal(orbitReading(c).duration, "34.6 s");
  assert.equal(incidentFlux(c.body).toFixed(1), "12.2");
  assert.match(notesFor(c), /0\.0673–0\.0713 AU/);
  const f = objects.get("kepler-186-f");
  assert.equal(new Map(factsFor(f)).get("Catalog semimajor axis"), "0.432 +0.171/−0.053 AU");
});

test("Kepler-186 reproduces Bolmont et al. Table 2, set B to the published precision", () => {
  const { planets } = objects.get("kepler-186").system;
  assert.deepEqual(planets.map(p => +p.distanceAU.toFixed(4)), [0.0378, 0.0574, 0.0861, 0.1216, 0.3926]);
  // Swift et al. use 0.54 solar masses for Kepler-32, an alternative to
  // the 0.58 adopted in the atlas. Their planet c is listed at 0.067 AU.
  assert.ok(Math.abs(twoBodyAxisAU(0.54, 8.7522) - 0.067) < 0.001);
});

test("Size classes use distinct spatial structure even after removing overall brightness and color", () => {
  const source = objects.get("kepler-32-c").body;
  const maps = [0.8, 1.3, 2.6, 7].map((radiusEarth) => {
    const p = { ...source, radiusEarth };
    const pixels = new Uint8ClampedArray(128*64*4);
    paintSurface(p, pixels, 128, 64);
    assert.match(exoplanetView(p).label, /illustration/);
    const values = Array.from(pixels.filter((_, i) => i % 4 === 0));
    const mean = values.reduce((a,b) => a+b) / values.length;
    const sd = Math.sqrt(values.reduce((sum,x) => sum+(x-mean)**2, 0) / values.length);
    assert.ok(sd > 10);
    return values.map((v) => (v-mean)/sd);
  });
  for (const [j, a] of maps.entries())
    for (const b of maps.slice(j+1)) {
      const corr = a.reduce((sum, v, i) => sum + v*b[i], 0)/a.length;
      assert.ok(Math.abs(corr) < 0.8, "repeated map: " + corr);
    }
});

test("Alpha Centauri aliases identify the right stellar components", () => {
  for (const [letter, label] of [["A", "Rigil Kentaurus"], ["B", "Toliman"], ["C", "Proxima Centauri"]])
    for (const name of ["Alpha Centauri ", "Alpha Cen "])
      assert.equal(searchAtlas(name + letter)[0].label, label);
});
