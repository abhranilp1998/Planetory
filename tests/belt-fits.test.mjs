import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beltFits } from "../dist/belt-fits.js";
import { homePose, turn } from "../dist/orientation.js";
import { Rocks, rockSources, rockNote, previewSpin } from "../dist/rocks.js";
import { belt } from "../dist/small-encounters.js";

const pose = homePose("rock");
const lookup = (number) => belt.find((body) => body.number === number);
const csv = (file) => readFileSync(new URL("../research/" + file, import.meta.url), "utf8")
  .trim().split("\n").slice(1).map(line => line.split(","));
const bounds = (xyz) => [0,1,2].map(axis => {
  let lo = Infinity, hi = -Infinity;
  for (let i = axis; i < xyz.length; i += 3) {
    lo = Math.min(lo, xyz[i]);
    hi = Math.max(hi, xyz[i]);
  }
  return [hi - lo, (lo + hi) / 2];
});
function close(a, b, eps = 1e-5) {
  assert.ok(Math.abs(a-b) < eps, a + " vs " + b);
}

test("VLT model identifiers, geometry, source fingerprints and silhouettes agree", async () => {
  const rows = csv("sphere-models.csv");
  assert.deepEqual(rows.map(row => +row[0]), [128,145,324]);
  for (const [n,name,method,vertices,triangles,url,hash] of rows) {
    const body = lookup(+n), rocks = new Rocks();
    assert.equal(body.name, name);
    assert.equal(await rocks.prepare(body), "ready");
    assert.match(rockNote(body), new RegExp(method));
    assert.equal(rockSources(body)[1][1], url);
    const raw = readFileSync(new URL("../dist/assets/rocks/sphere-" + n + ".js", import.meta.url), "utf8");
    assert.ok(raw.includes(url) && raw.includes(hash));
    const frame = rocks.render(body, pose, 0, 256);
    const mask = frame.z.map(Number.isFinite);
    const mesh = [...rocks.cache.values()][0];
    assert.equal(mesh.count, +vertices);
    assert.equal(mesh.faces.length, +triangles * 3);
    assert.equal(+triangles, 2*mesh.count-4);
    assert.ok(mesh.p.every(Number.isFinite));
    const rotated = rocks.render(body, turn(pose, 1, .7), 0, 256);
    assert.ok(mask.filter((x,i) => x !== +Number.isFinite(rotated.z[i])).length > 250);
  }
});

test("Gaia ratios and signed playback match the archived rows, including quality flags", () => {
  const fitted = [];
  for (const [num,name,,,damit,flags,h,b,c,db,dc] of csv("asteroid-audit.csv")) {
    if (damit !== "none" || [90,92].includes(+num) || !h || +flags === 24) continue;
    const fit = beltFits[num];
    fitted.push(+num);
    assert.equal(lookup(+num).name, name);
    close(fit.hours, +h);
    close(fit.axes[1], +b);
    close(fit.axes[2], +c);
    assert.ok(fit.note.includes((+db).toFixed(2)) && fit.note.includes((+dc).toFixed(2)));
    if (+flags) assert.match(fit.note, /Tentative/);
  }
  assert.deepEqual(fitted, [228,397,398,429,459,510]);
  assert.equal(beltFits[288].assumption, true);
  assert.match(rockNote(lookup(288)), /Hypothetical/);
  assert.deepEqual(beltFits[288].axes, [2.5,1,1]);
  assert.match(rockNote(lookup(346)), /28.523/);
  assert.match(rockNote(lookup(429)), /13.577/);
});

test("Published ellipsoids and hypotheses preserve their ratios on the actual mesh", () => {
  const ids = Object.keys(beltFits).filter(id => beltFits[id].axes);
  assert.equal(ids.length, 18);
  for (const id of ids) {
    const rocks = new Rocks();
    rocks.render(lookup(+id),pose,0,192);
    const dims = bounds([...rocks.cache.values()][0].p);
    const axes = beltFits[id].axes;
    for (let i = 0; i < 3; i++) close(dims[i][0]/dims[0][0], axes[i]/axes[0]);
  }
  assert.match(rockNote(lookup(75)),/inconclusive/);
});

test("Antiope has two separate meshes at the published relative scale and mutual period", () => {
  const rocks = new Rocks(), body = lookup(90);
  const front = {yaw:0, lat:0, roll:0};
  const frame = rocks.render(body,front,0,256);
  const original = frame.pixels.slice();
  const model = [...rocks.cache.values()][0];
  const split = model.count/2;
  const [left,right] = [0,1].map(k => bounds(model.p.subarray(3*k*split,3*(k+1)*split)));
  const scale = 171/(right[0][1]-left[0][1]);
  for (let axis = 0; axis < 3; axis++) {
    close(left[axis][0]*scale/2,[46.5,43.5,41.8][axis]);
    close(right[axis][0]*scale/2,[44.7,41.4,39.8][axis]);
  }
  assert.ok(model.faces.every((idx,i) => (idx < split) === (i < model.faces.length/2)));
  const visible = (x) => frame.pixels[4*(128*256+x)+3] > 0;
  assert.ok(visible(55) && !visible(128) && visible(208));
  rocks.render(body,front,16.5051*900,256);
  assert.ok(!visible(55) && visible(128) && !visible(208));
  rocks.render(body,front,16.5051*3600,256);
  assert.ok(original.filter((v,i) => Math.abs(v-frame.pixels[i])>5).length < 200);
});

test("Unresolved shading stays fixed across mesh resolutions", () => {
  const rocks = new Rocks();
  for (const size of [64,192,384]) rocks.render(lookup(288),pose,0,size);
  const maps = [...rocks.cache.values()].map(({p,tone}) => {
    const map = new Map();
    for (let i=0; i<tone.length; i++) map.set(p.subarray(i*3,i*3+3).join(","), tone[i]);
    return map;
  });
  for (const [point,tone] of maps[0]) {
    assert.equal(maps[1].get(point),tone);
    assert.equal(maps[2].get(point),tone);
  }
});

test("Every audit number has one documented decision, with eight optional diameter comparisons", () => {
  const rows = csv("asteroid-audit.csv");
  assert.equal(rows.length,87);
  const references = [];
  for (const [num,name,,,damit] of rows) {
    const body = lookup(+num);
    assert.equal(body.name,name);
    assert.equal(Boolean(beltFits[num]), damit === "none");
    assert.ok(rockSources(body)[0][1].startsWith("https://"));
    if (beltFits[num]?.study) {
      references.push(+num);
      assert.ok(rockNote({...body,diameterOnly:true}).startsWith("Diameter reference"));
    }
  }
  assert.deepEqual(references,[288,294,358,379,422,457,465,469]);
});

import { spectra } from "../dist/belt-spectra.js";
import { spectralTint } from "../dist/rocks.js";
test("The 480 color estimates use measured bands and preserve a neutral spectrum", () => {
  assert.equal(Object.keys(spectra).length, 480);
  for (const body of belt) {
    const samples = spectra[body.number];
    assert.equal(samples.length, 6);
    assert.ok(samples.every(n => Number.isInteger(n) && n > 0), body.name);
    assert.ok(spectralTint(samples,200).every(x => x > 0 && x <= 200));
  }
  assert.deepEqual(spectra[39],[15,867,942,1012,1054,1121]);
  assert.deepEqual(spectra[288],[19,889,963,1012,1066,1153]);
  assert.deepEqual(spectralTint([1,1,1,1,1,1],150),[150,150,150]);
});
test("Undina uses the survey polyhedron and records its pole ambiguity", async () => {
  const body=lookup(92), rocks=new Rocks();
  assert.equal(await rocks.prepare(body),"ready");
  rocks.render(body,pose,0,256);
  const mesh=[...rocks.cache.values()][0];
  assert.equal(mesh.count,574);
  assert.equal(mesh.faces.length,1144*3);
  assert.equal(beltFits[92].hours,15.936194);
  assert.match(rockNote(body),/unconstrained/);
  assert.match(rockSources(body)[0][1],/zenodo.22812438/);
});

import { visits } from "../dist/belt-visits.js";
test("487 photometric visits stay distinct from assumed shapes", () => {
  assert.equal(Object.values(visits).flat().length,487);
  for (const [n, count] of [[288,55],[294,68],[358,49],[379,78],[422,55],[457,68],[465,52],[469,62]]) {
    const rows=visits[n], fit=beltFits[n];
    assert.equal(rows.length,count);
    assert.ok(rows.every(([day,angle,g],i) => (!i || day>rows[i-1][0]) && angle>0 && angle<45 && g>7 && g<15));
    if (fit.amplitude) close(fit.axes[0],10**(.4*fit.amplitude));
    const engine=new Rocks(), body=lookup(n);
    const mask=engine.render(body,pose,0,160).z.map(Number.isFinite);
    const ref=engine.render({...body,diameterOnly:true},pose,0,160).z.map(Number.isFinite);
    assert.ok(mask.some((x,i)=>x!==ref[i]));
    assert.deepEqual(mask,engine.render(body,pose,0,160).z.map(Number.isFinite));
  }
  const row=csv("gaia-fit-check.csv").find(([n,,h])=>n==="358" && h==="25.304");
  close(beltFits[358].hours,+row[3]);
  close(beltFits[358].axes[1],+row[4],.005);
  close(beltFits[358].axes[2],+row[5],.005);
  assert.ok(+row[8] < +row[9] && +row[10] === 5);
});

test("Relighting and illustration never change the measured silhouette or depth", async () => {
  const rocks = new Rocks();
  for (const n of [1,4,15,32,90,92,128,145,288,294,324,358,379,422,457,465,469,951]) {
    const body = lookup(n);
    assert.equal(await rocks.prepare(body),"ready");
    const size=192;
    const base = rocks.render(body,pose,0,size);
    const original = base.pixels.slice(), depth = base.z.slice();
    const plain = rocks.render({...body,plain:true},pose,0,size);
    assert.deepEqual(plain.z,depth,body.name);
    let detail=0;
    for (let i=0; i<original.length; i+=4) {
      assert.equal(plain.pixels[i+3],original[i+3]);
      if (Math.abs(plain.pixels[i+1]-original[i+1])>8) detail++;
    }
    assert.ok(detail>250,body.name);
    const turned = rocks.render({...body,sunAngle:75},pose,0,size);
    assert.deepEqual(turned.z,depth,body.name);
    let moving=0;
    for (let i=1; i<original.length; i+=4)
      if (Math.abs(turned.pixels[i]-original[i])>25) moving++;
    assert.ok(moving>1000,body.name);
    assert.deepEqual(rocks.render(body,pose,0,size).pixels,original,body.name);
  }
});

test("Zoom and reset reproduce each Eunomia pixel at desktop resolution",async()=>{
  const body=lookup(15), rocks=new Rocks();
  await rocks.prepare(body);
  const opening=rocks.render(body,pose,0,334).pixels.slice();
  rocks.render(body,turn(pose,.36,.18),0,418);
  assert.deepEqual(rocks.render(body,pose,0,334).pixels,opening);
});

test("Spin previews keep all 480 periods inspectable without rewriting catalog values", () => {
  for (const body of belt) {
    const hours = body.rotation;
    const {seconds, rate} = previewSpin(body);
    assert.ok(seconds >= 12 && seconds <= 45 && Number.isFinite(rate) && rate > 0, body.name);
    assert.equal(body.rotation, hours);
  }
  const glauke = previewSpin(lookup(288));
  assert.equal(glauke.seconds, 45);
  close(glauke.rate * glauke.seconds / 3600, 1170);
});
