// Join two genuine browser runs in catalog order. Refuse a filtered run,
// a browser fallback disguised as WebGL or an interrupted deployment.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { objects } from "../dist/cosmic-objects.js";
import { moonRadii } from "../dist/moon-geometry.js";
import { redshiftCount } from "../dist/redshift-field.js";
import { exoplanetView } from "../dist/materials.js";

// --compare-live takes local GPU, local CPU, public GPU, public CPU.
// Comparison is read-only. Never write network results over local evidence.
const args = process.argv.slice(2);
const compare = args[0] === "--compare-live";
if (compare) args.shift();
assert.equal(args.length, compare ? 4 : 2, "Unexpected model capture directories");
const [gpuDir, cpuDir, publicGpuDir, publicCpuDir] = args;
const directory = new URL("../research/audit/", import.meta.url);
function load(dir, cpu, live = false) {
  const run = JSON.parse(readFileSync(join(dir,"frames.json"), "utf8"));
  assert.ok(run.renderer, dir);
  assert.equal(run.renderer === "no WebGL", cpu);
  assert.equal(run.live, live, "Unexpected source for " + dir);
  assert.deepEqual(run.errors, []);
  assert.deepEqual(run.rows.map(r => r.id), [...objects.keys()]);
  for (const row of run.rows) {
    assert.deepEqual(row.errors, [], row.id);
    assert.equal(row.samples.length, 3, row.id);
    assert.ok(row.samples[0].signal >= 100 && row.samples[2].zoomDelta > 0, row.id);
    if (row.rotation) assert.ok(row.samples[1].delta > 0, row.id);
  }
  return run;
}
const accelerated = load(gpuDir, false), software = load(cpuDir, true);
if (compare) {
  for (const [local, remote] of [
    [accelerated, load(publicGpuDir, false, true)],
    [software, load(publicCpuDir, true, true)],
  ]) {
    assert.equal(remote.renderer, local.renderer, "Use the same browser and renderer for both captures");
    const differences = [];
    for (const [index, row] of local.rows.entries()) {
      const published = remote.rows[index];
      assert.equal(published.kind, row.kind, row.id);
      assert.equal(published.rotation, row.rotation, row.id);
      for (const [i, sample] of row.samples.entries()) {
        assert.match(sample.hash, /^[0-9a-f]{1,8}$/, row.id);
        if (sample.hash !== published.samples[i].hash)
          differences.push(row.id + " sample " + (i + 1));
      }
    }
    assert.deepEqual(differences, [], local.renderer + " luminance hash differences");
    console.log(local.renderer, local.rows.length * 3, "matching sample hashes");
  }
}

function scope(n, kind) {
  if (kind === "chart") return "navigation or sky chart / no solid model";
  if (kind === "expansion") return "scale-factor diagram at 1.35 reference ages";
  if (kind === "system") return "host and " + n.system.planets.length + " planets / compressed orbits";
  if (kind === "cluster") return "catalog points / depth partly modeled";
  if (kind === "star") return (n.radiusPair ? "paired disks" : n.starType) + " / simulated photosphere";
  if (kind === "volume") {
    if (n.remnant) return "sampled reconstruction / illustrative color";
    if (redshiftCount(n.id)) return "redshift samples / width enlarged";
    if (n.category === "black-holes") return "Schwarzschild lens / illustrative gas";
    return "illustrative particle depth";
  }
  if (n.body?.letter) return exoplanetView(n.body).label + " / unresolved geography";
  if (kind === "asteroid" || ["phobos","deimos"].includes(n.id)) return "see rock-quality.csv";
  if (n.id === "mimas") return "VTAD mesh and normal map / shading only";
  if (n.id === "titan") return "visible haze / surface obscured";
  if (["miranda","triton"].includes(n.id)) return "mapped ellipsoid / marked gap";
  if (moonRadii[n.id]) return "mapped ellipsoid / varying resolution";
  if (n.id === "earth") return "map and local tiles / finite coverage";
  if (n.id === "mars") return "map and MOLA slope shading / fixed silhouette";
  return "mapped globe / finite resolution";
}
function values(r) {
  const [home, turn, close] = r.samples;
  return [home.signal,home.clipped,r.rotation ? turn.delta : "",close.zoomDelta,
    close.signal,close.gradient,home.hash,turn.hash,close.hash];
}
const metrics = ["homePixels","homeWhite","turnDelta","zoomDelta","zoomPixels","zoomGradient",
  "homeHash","turnHash","zoomHash"];
if (!compare) writeLocal(accelerated.rows, software.rows);
function writeLocal(gpu, cpu) {
  const records = [["id","kind","interpretation","sheet","slot",
    ...["gl","sw"].flatMap(prefix=>metrics.map(col=>prefix+"_"+col))]];
  const target = new URL("evidence/models/",directory);
  mkdirSync(target,{recursive:true});
  for (const file of ["mimas.jpg","titan.jpg"])
    copyFileSync(join(gpuDir,file),new URL(file,target));
  for (const [i,g] of gpu.entries()) {
    const s = cpu[i];
    assert.equal(g.kind,s.kind);
    const file = "sheet-"+Math.floor(i/24)+".jpg";
    if (i%24===0) copyFileSync(join(gpuDir,file),new URL(file,target));
    records.push([g.id,g.kind,scope(objects.get(g.id),g.kind),file,i%24+1,...values(g),...values(s)]);
  }
  const quote = v => /[",\n]/.test(v) ? '"'+String(v).replaceAll('"','""')+'"' : String(v);
  writeFileSync(new URL("model-quality.csv",directory),records.map(row=>row.map(quote).join(",")).join("\n")+"\n");
  console.log(gpu.length, "destinations,",gpu.filter(r=>r.rotation).length,"rotated, both renderer configurations");
}
