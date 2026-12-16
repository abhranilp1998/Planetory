import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAudit } from "../scripts/atlas-audit.mjs";
import { objects } from "../dist/cosmic-objects.js";
import { METEOR_SHOWERS } from "../dist/astronomy.js";
import { belt } from "../dist/small-encounters.js";
import { labels } from "../dist/constellation-data.js";
import { flight } from "../dist/atmosphere-data.js";
import { kolkata } from "../dist/kolkata.js";

const { rows, samples, files } = await buildAudit();

test("catalog, encounters and overlays have separate audit entries and valid sample parents", () => {
  const entries = new Map(rows.map((r) => [r.id, r]));
  const destinations = [
    ...objects.keys(),
    ...belt.map((b) => "belt-" + b.number),
    ...METEOR_SHOWERS.map((s) => "shower-" + s.id),
  ];
  for (const id of destinations) {
    const entry = entries.get(id);
    assert.ok(entry?.search && entry.routes.split(" ").includes(entry.search), id);
  }
  assert.equal(
    entries.size,
    destinations.length + flight.length + kolkata.length + new Set(labels.map(([id]) => id)).size,
  );
  for (const { parent, key } of samples) assert.ok(entries.has(parent) && key, parent);
});

test("audit exports track catalog changes", () => {
  for (const [name, body] of Object.entries(files)) {
    const saved = readFileSync(new URL("../research/audit/" + name, import.meta.url), "utf8");
    assert.ok(saved.replaceAll("\r\n", "\n") === body, name + " is stale. Run node scripts/atlas-audit.mjs");
  }
});
