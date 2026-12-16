// Import only files produced in a fresh, explicitly named results directory.
// Capture coverage, even for runs with issues. Never infer a pass from JSON.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { objects } from "../dist/cosmic-objects.js";
import { METEOR_SHOWERS } from "../dist/astronomy.js";
import belt from "../dist/belt-data.js";

const [directory, revision] = process.argv.slice(2);
assert.ok(
  directory && /^[a-zA-Z0-9_.-]+$/.test(revision || ""),
  "Use node scripts/atlas-evidence.mjs FRESH_RESULTS REVISION > snapshot.csv",
);

const engines = { chrome: "C", chromium: "B", firefox: "F", webkit: "W", swiftshader: "S" };
const keys = [
  "poses",
  "compare",
  "maxRGB",
  "deep",
  "local",
  "planet",
  "system",
  "shower",
  "encounter",
  "inspector",
  "pagesInspector",
  "issues",
];
const valid = new Set([
  ...objects.keys(),
  ...belt.map(([number]) => "belt-" + number),
  ...METEOR_SHOWERS.map((s) => "shower-" + s.id),
]);
const names = new Map(belt.map(([n, name]) => [n + " " + name, "belt-" + n]));
const rows = new Map();
function record(id, field, value) {
  assert.ok(valid.has(id) && keys.includes(field), "Unexpected capture " + id + " " + field);
  if (!rows.has(id)) rows.set(id, new Map());
  const row = rows.get(id);
  if (!row.has(field)) row.set(field, new Set());
  row.get(field).add(value);
}

let count = 0;
for (const file of readdirSync(directory).sort()) {
  const match = file.match(
    /^(\w+)-(?:(gl|cpu)(?:-(encounters|(?:explorer-)?\d+))?|(metrics|(?:pages-)?(?:selection-)?belt))\.json$/,
  );
  if (!match) continue;
  const [, engine, mode, subset, other] = match;
  assert.ok(Object.hasOwn(engines, engine), file);
  const code = engines[engine];
  const tag = code + (mode === "gl" ? "g" : "c");
  const data = JSON.parse(readFileSync(join(directory, file), "utf8"));
  count++;
  if (other === "metrics") {
    // compare.mjs writes this artifact even if a visual threshold fails.
    for (const { id: key, rgb } of data) {
      const [id, pose] = key.split("#");
      assert.ok(/^\d+$/.test(pose) && Number.isFinite(rgb), key);
      record(id, "compare", code + pose);
      record(id, "maxRGB", rgb);
    }
  } else if (other) {
    for (const number of data)
      record("belt-" + number, other.startsWith("pages") ? "pagesInspector" : "inspector", code);
  } else if (!subset) {
    assert.ok(data.renderer && (data.renderer === "no WebGL") === (mode === "cpu"), file);
    for (const { id, frames } of data.frames) {
      assert.ok(frames.length && frames.every((frame) => frame.startsWith("iVBORw0KGgo")), id);
      record(id, "poses", tag + frames.length);
    }
  } else if (subset === "encounters") {
    for (const { name, lit, moved } of data) {
      assert.ok(lit >= 80 && moved >= 35, name);
      record(names.get(name) || "shower-" + name, "encounter", tag);
    }
  } else {
    const width = subset.split("-").at(-1);
    assert.ok(data.renderer && (data.renderer === "no WebGL") === (mode === "cpu"), file);
    for (const result of data.results) {
      const [type, target] = subset.startsWith("explorer-") ? result.path.split("/") : ["deep", result.id];
      const id = type === "shower" ? "shower-" + target : target;
      record(id, type, tag + width);
      // Page-level errors are unattributed. Mark the entire affected file.
      if (data.errors.length)
        record(id, "issues", type + "-" + tag + width + "-batchErrors=" + data.errors.length);
      for (const issue of result.problems) record(id, "issues", type + "-" + tag + width + "-" + issue);
    }
  }
}
assert.ok(rows.size, "No recognized evidence in results directory");
function cell(row, key) {
  if (!row.has(key)) return "";
  const values = [...row.get(key)];
  if (key === "maxRGB") return Math.max(...values);
  if (key === "compare")
    return [...new Set(values.map((v) => v[0]))]
      .sort()
      .map((engine) => engine + values.filter((v) => v.startsWith(engine)).length)
      .join(" ");
  return values.sort().join(" ");
}
const quote = (s) => (/[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s);
const lines = [["id", "snapshot", ...keys].join(",")];
for (const id of [...rows.keys()].sort()) {
  lines.push([id, revision, ...keys.map((key) => cell(rows.get(id), key))].map(quote).join(","));
}
console.error(
  count,
  "artifacts,",
  rows.size,
  "object rows,",
  [...rows.values()].filter((r) => r.has("issues")).length,
  "with layout or batch issues",
);
console.log(lines.join("\n"));
