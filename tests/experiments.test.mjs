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

import {transmission} from "../dist/scattering.js";
test("Rayleigh column conserves a vacuum beam and removes more blue at low sun",()=>{
  assert.deepEqual(transmission(0,0),[1,1,1]);
  assert.ok(Math.abs(transmission(90,1)[1]-Math.exp(-0.1))<1e-9);
  const [r,g,b]=transmission(0,1);
  assert.ok(r>g && g>b && r<transmission(90,1)[0]);
  assert.ok(Math.abs(Math.log(r)/Math.log(b)-(450/650)**4)<1e-8);
});

import {track} from "../dist/evolution.js";
test("solar stages retain distinct giant and helium epochs and satisfy radiative scaling",()=>{
  assert.equal(track.length,8);
  assert.equal(track[4][1],track[5][1]);
  assert.ok(track[4][4]>20*track[5][4]);
  for(const [i,[,age,l,t,r,m]] of track.entries()) {
    assert.ok(Math.abs(r*r*(t/5774)**4/l-1)<0.025);
    assert.ok(!i || age>=track[i-1][1] && m<=track[i-1][5]);
  }
});
