import test from "node:test";
import assert from "node:assert/strict";
import { EXOPLANET_SYSTEMS } from "../dist/astronomy.js";
import { objects } from "../dist/cosmic-objects.js";
import { measurements, hosts, papers } from "../dist/planet-studies.js";
import { factsFor, notesFor, referencesFor, orbitCaveat } from "../dist/object-details.js";
import { exoplanetView, paintSurface } from "../dist/materials.js";
import { searchAtlas } from "../dist/atlas-search.js";

test("Planet and host parameters match the quoted NASA extract and field-specific sources", () => {
  const ids = new Set();
  for (const s of EXOPLANET_SYSTEMS) {
    const [radius, temp, mass, ...refs] = hosts[s.id];
    assert.deepEqual([s.radius, s.temp, s.mass], [radius, Math.trunc(temp), mass], s.id);
    for (const p of s.planets) {
      ids.add(p.id);
      const n = objects.get(p.id);
      const row = measurements[p.id];
      assert.deepEqual(row.slice(0, 3), [p.radiusEarth, p.periodDays, p.distanceAU], p.id);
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
