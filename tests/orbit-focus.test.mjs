import test from "node:test";
import assert from "node:assert/strict";
import { orbitHits, stepZoom, orbitSteps, lensRange } from "../dist/orbit-focus.js";

const point = (x, y) => ({x, y});
const tracks = [
  {id:"a", path:[point(0,0), point(40,0)]},
  {id:"b", path:[point(20,-10), point(20,10)]},
  {id:"c", back:[[point(0,4), point(2,4)]], front:[[point(38,4), point(40,4)]]},
];

test("Reveal both paths at a crossing without inventing a join between hidden arcs", () => {
  const hits = orbitHits(tracks, point(20,0), 5);
  assert.deepEqual(hits.map(h => h.id), ["a","b"]);
  assert.deepEqual(orbitHits(tracks, point(8,4), 1), []);
  assert.equal(orbitHits(tracks, point(1,4), 1)[0].id,"c");
  assert.equal(orbitHits(tracks, point(39,4), 1)[0].id,"c");
});

test("Screen tolerance and correction stay in CSS pixels at high zoom", () => {
  const hits = orbitHits(tracks, point(15,0.25), 5, 16);
  assert.deepEqual(hits, [{id:"a", distance:4, dx:0, dy:-4}]);
  assert.deepEqual(orbitHits(tracks, point(15,0.4), 5, 16), []);
  assert.equal(orbitHits(tracks, point(15,0.4), 11, 16).length, 1);
});

test("A guide is a button stop once, never a cap for the wheel or pinch", () => {
  for (const ref of [6,12,16]) {
    assert.equal(stepZoom(ref-1,ref+1,ref,true),ref);
    assert.equal(stepZoom(ref,ref+1,ref,true),ref+1);
    assert.equal(stepZoom(ref-1,ref+1,ref,false),ref+1);
  }
  for (const n of [{body:{}},{starType:"sun"},{system:{}},{satellite:{}}]) {
    const limit = lensRange(n, 1280, 6);
    assert.ok(limit > 100 && Number.isFinite(limit));
  }
  assert.ok(lensRange({image:{}},1280,6)>100);
  assert.ok(lensRange({remnant:true},1280,8)>100);
  assert.equal(lensRange({scaleFactor:true},1280,6),6);
});

test("Orbit tessellation follows the projected arc error", () => {
  for (const zoom of [1,4,8,16,32,64,100,256,500]) {
    const steps = orbitSteps(zoom,112);
    const radius = 340 * zoom;
    assert.ok(radius * (1 - Math.cos(Math.PI / steps)) < 0.55);
  }
});

test("Refining a satellite track preserves every original projected vertex", async () => {
  const {satelliteTracks} = await import("../dist/orbit-camera.js");
  const pose = {yaw:0.1, lat:0.6, roll:0.4};
  const frame = {x:630,y:420,r:1320};
  for (const host of ["earth","mars","jupiter","saturn","uranus","neptune"]) {
    const sample = steps => satelliteTracks(host,pose,frame,Date.UTC(2026,11,16),steps);
    const a = sample(96), b = sample(384);
    assert.ok(a.length);
    for (const [i,track] of a.entries()) {
      assert.equal(track.id,b[i].id);
      assert.equal(track.x,b[i].x);
      assert.deepEqual(track.path,b[i].path.filter((_,k) => k%4 === 0));
    }
  }
});
