import test from "node:test";
import assert from "node:assert/strict";
import { nearbyTargets } from "../dist/polar-sky.js";

test("overlapping stars remain reachable and sort by distance on the rendered map", () => {
  const pair = new Map([
    ["b", { px: 12, py: 18 }],
    ["a", { px: 6, py: 12 }],
    ["c", { px: 29, py: 35 }],
    ["hidden", { px: -1, py: 12 }],
    ["new", {}],
  ]);
  const hits = (id) => nearbyTargets(pair, 8, 12, 320, 568, 25, id);
  assert.deepEqual(hits(), ["a", "b"]);
  assert.deepEqual(hits("c"), ["a", "b", "c"]);
  pair.get("b").px = 240;
  assert.deepEqual(hits(), ["a"]);
  assert.deepEqual(nearbyTargets(pair, 150, 150, 320, 568, 25), []);
});
