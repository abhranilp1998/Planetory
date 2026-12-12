import test from "node:test";
import assert from "node:assert/strict";
import { summarizeFrames } from "../dist/frame-check.js";
test("the frame check counts completed intervals, including stalls", () => {
  assert.deepEqual(summarizeFrames([100, 125, 150, 200, 300]), {
    rate: 20,
    long: 1,
    longest: 100,
    seconds: 0.2,
  });
  assert.equal(summarizeFrames([100]), null);
  assert.equal(summarizeFrames([100, 100]), null);
  assert.equal(
    summarizeFrames(Array.from({ length: 241 }, (_, i) => (i * 1000) / 30))
      .rate,
    30,
  );
});
