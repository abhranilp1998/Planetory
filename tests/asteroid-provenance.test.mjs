import test from "node:test";
import assert from "node:assert/strict";
import { belt } from "../dist/small-encounters.js";
import { damitCatalog } from "../dist/damit-catalog.js";
import { damitQuality } from "../dist/damit-quality.js";
import { previewSpin, rockNote, rockSources } from "../dist/rocks.js";
import { beltFits } from "../dist/belt-fits.js";

test("DAMIT distinguishes archive metadata from a linked object study", () => {
  for (const b of belt) {
    const model = damitCatalog[b.number];
    if (!model) continue;
    const [id, , papers, alternatives = []] = model;
    const note = rockNote(b), links = rockSources(b);
    assert.equal(note.includes("No study linked"), !papers.length, b.name);
    for (const [key] of papers)
      assert.ok(links.some(([, url]) => url.endsWith("/references/view/" + key)), b.name);
    for (const key of [id, ...alternatives])
      assert.ok(links.some(([, url]) => url.endsWith("/asteroid_models/view/" + key)), b.name);
    if (!papers.length || note.includes("differs")) {
      const flag = damitQuality[id];
      assert.ok(flag >= 0 && flag <= 5 && note.includes(flag + "/5"), b.name);
      assert.ok(links.some(([, url]) => url.endsWith("/pages/documentation")));
    }
  }
});

test("rotation disclosures compare playback with the JPL period, independent of spin direction", () => {
  const flagged = [];
  for (const b of belt) {
    const model = Math.abs(beltFits[b.number]?.hours || damitCatalog[b.number]?.[1] || b.rotation);
    const { seconds, rate } = previewSpin(b);
    const note = rockNote(b);
    const conflict = Math.abs(model / b.rotation - 1) > .01;
    assert.equal(note.includes("differs from JPL"), conflict, b.name);
    if (conflict) {
      flagged.push(b.number);
      assert.ok(Math.abs(model - (rate * seconds) / 3600) < 1e-9);
      assert.ok(note.includes(model + " h") && note.includes(b.rotation + " h"));
    }
  }
  assert.deepEqual(flagged, [181, 241, 346, 358, 366, 397, 410, 429, 449, 496, 513]);
});
