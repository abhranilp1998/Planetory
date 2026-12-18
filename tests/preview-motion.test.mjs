import { test } from "node:test";
import assert from "node:assert/strict";
import { previewMotion } from "../dist/model-preview.js";

test("preview fades are independent, reversible, and stop scheduling at rest", () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    const motion = {}, other = {};
    let now = 0;
    const tick = active => previewMotion(motion, now += 1 / hz, active);
    assert.equal(tick(false), null);
    for (let i = 0; i < hz; i++) tick(true);
    const full = tick(true);
    assert.equal(full.weight, 1);
    for (let i = 0; i < Math.floor(hz * .12); i++) tick(false);
    const middle = tick(false);
    assert.ok(middle.weight > 0 && middle.weight < 1);
    assert.equal(previewMotion(other, now, true).weight, 0);
    const resumed = tick(true);
    assert.ok(resumed.weight > middle.weight && resumed.time >= full.time);
    for (let i = 0; i < Math.ceil(.28 * hz) + 1; i++) tick(false);
    assert.equal(tick(false), null);
    assert.deepEqual(tick(true), {time: 0, weight: 0});
  }
});
