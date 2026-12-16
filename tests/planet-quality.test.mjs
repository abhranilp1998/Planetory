import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { objects } from "../dist/cosmic-objects.js";
import { referencesFor, notesFor } from "../dist/object-details.js";
import { brushLight, exoplanetView, paintSurface, surfaceBrush } from "../dist/materials.js";

const planets = [...objects.values()].map(n=>n.body).filter(body=>body?.letter);

// Remove the palette's brightness and contrast. Two copies of the same
// terrain with different tints should still correlate close to one.
function pattern(body) {
  const data = new Uint8ClampedArray(128*64*4);
  paintSurface(body,data,128,64);
  const light = new Float64Array(128*64);
  for (let k=0;k<light.length;k++) light[k] = 2*data[4*k]+4*data[4*k+1]+data[4*k+2];
  const mean = light.reduce((a,b)=>a+b)/light.length;
  const norm = Math.sqrt(light.reduce((a,b)=>a+(b-mean)**2,0));
  return light.map(value=>(value-mean)/norm);
}

test("illustrations are distinct in structure across the entire exoplanet catalog", t=>{
  const fields = planets.filter(b=>!exoplanetView(b).source).map(body=>[body.id,pattern(body)]);
  assert.equal(fields.length,72);
  let peak = 0, pair;
  for (let i=0;i<fields.length;i++) for (let j=0;j<i;j++) {
    const [x,a] = fields[i], [y,b] = fields[j];
    let score = 0;
    for (let k=0;k<a.length;k++) score+=a[k]*b[k];
    assert.ok(Number.isFinite(score),x+" / "+y);
    if (Math.abs(score)>peak) {peak=Math.abs(score);pair=x+" / "+y;}
  }
  t.diagnostic("Maximum absolute correlation "+peak.toFixed(4)+" for "+pair);
  assert.ok(peak<.8,pair);
});

test("fine strokes refine smoothly with scale and stay off thermal models and solar maps", ()=>{
  assert.equal(surfaceBrush(objects.get("mars").body,1800),null);
  for (const body of planets) {
    assert.equal(surfaceBrush(body,64),null);
    const brush = surfaceBrush(body,640);
    if (exoplanetView(body).source) {
      assert.equal(brush,null);
      continue;
    }
    assert.match(exoplanetView(body).note,/illustrat|generated/);
    assert.equal(surfaceBrush(body,210)[3],0);
    assert.equal(brush[3],1);
    assert.deepEqual(surfaceBrush(body,640),brush);
    for (const lat of [-1.55,0,1.55]) {
      const r = Math.cos(lat), y = Math.sin(lat);
      const side = lon=>brushLight(brush,r*Math.cos(lon),y,r*Math.sin(lon));
      assert.ok(Math.abs(side(Math.PI)-side(-Math.PI))<1e-9,body.id);
      assert.ok(Math.abs(side(0))<.4,body.id);
    }
  }
});

test("Mars uses a bounded slope grid with discoverable provenance and limits", ()=>{
  const png = readFileSync(new URL("../dist/assets/textures/mars-mola.png",import.meta.url));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[24],png[25]],[2048,1024,8,3]);
  assert.ok(png.length<1.5*1024**2);
  const mars = objects.get("mars");
  assert.ok(referencesFor(mars).some(([,url])=>url==="https://doi.org/10.17189/1z1b-kv84"));
  assert.match(notesFor(mars),/MOLA.*interpolated.*2\.5×/);
});
