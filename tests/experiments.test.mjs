import test from "node:test";
import assert from "node:assert/strict";
import {heights} from "../dist/tycho.js";

test("Tycho grid preserves half-metre samples and relief referenced to lunar radius",()=>{
  assert.equal(heights.length,129**2);
  assert.equal(heights[64*129+64],-2753.5);
  assert.equal(Math.min(...heights),-3523.5);
  assert.equal(Math.max(...heights),1802);
  assert.ok(heights.every(h=>Number.isInteger(h*2)));
});
