import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { homePose, turn } from "../dist/orientation.js";
import { Rocks, isRock, rockNote, rockSources } from "../dist/rocks.js";
import { satellites, asteroids } from "../dist/small-bodies.js";
import { belt } from "../dist/small-encounters.js";

const catalog = [...satellites, ...asteroids];
const selected = catalog.filter(isRock);
import { damitCatalog } from "../dist/damit-catalog.js";
import { readFileSync } from "node:fs";
const digest = (data) => createHash("sha256").update(data).digest("hex");
function silhouette(frame) {
  const alpha = new Uint8Array(frame.z.length);
  for (let i = 0; i < alpha.length; i++) alpha[i] = frame.pixels[4 * i + 3];
  return digest(alpha);
}
test("Pallas only renders after its exact archived geometry is ready", async () => {
  const engine = new Rocks();
  const pallas = belt.find((body) => body.number === 2);
  const pose = homePose("pallas");
  assert.equal(engine.status(pallas), "loading");
  assert.equal(engine.render(pallas, pose, 0, 64), null);
  assert.equal(engine.draw({}, pallas, 32, 32, 31, pose), false);
  assert.equal(await engine.prepare(pallas), "ready");
  assert.equal(engine.status(pallas), "ready");
  const surface = engine.render(pallas, pose, 0, 64);
  assert.ok(
    surface.pixels.some((value, index) => index % 4 === 3 && value === 255),
  );
  assert.equal(engine.cache.values().next().value.grid, false);
});
test("Only irregular catalog bodies and numbered asteroids use the rock renderer", () => {
  assert.deepEqual(selected.map((o) => o.id).sort(), [
    "bennu",
    "deimos",
    "eros",
    "gaspra",
    "ida",
    "mathilde",
    "phobos",
    "vesta",
  ]);
  for (const name of [
    "Moon",
    "Io",
    "Titan",
    "Mars",
    "Sun",
    "Saturn",
    "constructor",
    "__proto__",
  ]) {
    assert.equal(isRock({ name }), false);
  }
  assert.equal(isRock({ id: "Phobos" }), true);
  assert.equal(isRock({ number: 0 }), false);
  assert.equal(isRock(null), false);
  for (const asteroid of asteroids) {
    assert.deepEqual(
      rockSources(asteroid),
      rockSources({ number: asteroid.number }),
    );
    assert.deepEqual(
      rockSources(asteroid),
      rockSources({ name: asteroid.name }),
    );
  }
});

test("Seven real shape products load locally and preserve distinct silhouettes and measured surface coverage", async () => {
  const names = [
    "eros",
    "vesta",
    "phobos",
    "deimos",
    "bennu",
    "ceres",
    "lutetia",
  ];
  const unique = new Set();
  for (const id of names) {
    const engine = new Rocks(),
      obj = { id };
    await engine.prepare(obj);
    const pose = homePose(id);
    const frame = engine.render(obj, pose, 0, 320);
    const model = engine.cache.values().next().value;
    assert.equal(model.count, 24578, id);
    assert.equal(model.faces.length, 49152 * 3, id);
    assert.ok(model.p.every(Number.isFinite), id);
    const lunar = id === "phobos" || id === "deimos";
    assert.equal(
      model.tone.some((x) => Math.abs(1 - x) > 0.02),
      lunar,
      id,
    );
    assert.match(rockNote(obj), lunar ? /Ernst/ : /NASA PDS/);
    assert.match(
      rockSources(obj)[0][1],
      /^https:\/\/(?:sbmt\.jhuapl\.edu|sbn\.psi\.edu)\//,
    );
    const original = silhouette(frame);
    unique.add(original);
    const angles = turn(pose, 1.1, 0.76);
    assert.notEqual(
      original,
      silhouette(engine.render(obj, angles, 0, 320)),
      id,
    );
    const restored = engine.render(obj, pose, 0, 320);
    assert.equal(silhouette(restored), original, id);
  }
  assert.equal(unique.size, names.length);
});

test("New DAMIT meshes match the audited numbers, triangulations, citations and shape files", async () => {
  const rows = readFileSync(new URL("../research/damit-solutions.csv", import.meta.url),"utf8")
    .trim().split("\n").slice(1).map(line => line.split(","));
  const selected = rows.filter(r => r[3] === "selected");
  assert.equal(selected.length,64);
  assert.equal(rows.length,98);
  const shapes = new Set();
  for (const [num, name, model, , hours, , , , count, url, hash] of selected) {
    const body = belt.find(o => o.number === +num);
    assert.equal(body.name, name);
    const [id,spin,,alt=[]] = damitCatalog[num];
    assert.equal(id,+model);
    assert.equal(spin,+hours);
    assert.deepEqual(alt, rows.filter(r=>r[0]===num&&r[3]==="alternative").map(r=>+r[2]));
    const text=readFileSync(new URL("../dist/assets/rocks/damit-"+num+".js",import.meta.url),"utf8");
    assert.ok(text.includes(url+" ("+hash+")"),name);
    const engine=new Rocks();
    assert.equal(await engine.prepare(body),"ready");
    const pose=homePose(name.toLowerCase());
    const before=silhouette(engine.render(body,pose,0,128));
    const after=silhouette(engine.render(body,turn(pose,.8,-.6),0,128));
    assert.notEqual(before,after,name);
    const mesh=[...engine.cache.values()][0];
    assert.equal(mesh.count,+count);
    const edges=new Set();
    for(let k=0;k<mesh.faces.length;k+=3){
      for(let j=0;j<3;j++){
        const a=mesh.faces[k+j],b=mesh.faces[k+(j+1)%3];
        assert.notEqual(a,b,name);
        edges.add(a*65536+b);
      }
    }
    assert.equal(edges.size,mesh.faces.length,name);
    for(const edge of edges)assert.ok(edges.has((edge%65536)*65536+Math.floor(edge/65536)),name);
    shapes.add(digest(mesh.p));
  }
  assert.equal(shapes.size,selected.length);
  assert.equal(damitCatalog[266][0],16388);
  assert.match(rockNote({id:"gaspra"}),/DAMIT/);
  assert.match(rockNote(belt.find(o=>o.number===241)),/differs/);
});

test("All 480 asteroids use a reachable mesh, documented fit or labeled size reference", async () => {
  assert.equal(belt.length, 480);
  const engine = new Rocks();
  const pose = homePose("rock"),
    moved = turn(pose, 0.83, -0.86);
  const sources = { spacecraft: 0, damit: 0, sphere: 0, survey: 0, binary: 0, ellipsoid: 0, lightcurve: 0 };
  for (const body of belt) {
    assert.ok(isRock(body));
    await engine.prepare(body);
    const frame = engine.render(body, pose, 0, 64);
    const outline = silhouette(frame),
      pixels = digest(frame.pixels);
    const note = rockNote(body);
    const changed = engine.render(body, moved, 0, 64);
    assert.ok(
      changed.z.some((x) => x > 0) && changed.z.some((x) => x === -Infinity),
      body.name,
    );
    if (note.includes("DAMIT")) {
      sources.damit++;
      assert.ok(rockSources(body).length >= 3, body.name);
      assert.equal(
        engine.cache.get([...engine.cache.keys()].at(-1)).rough,
        0,
        body.name,
      );
    } else if (note.includes("PDS")) sources.spacecraft++;
    else if (note.includes("VLT/SPHERE")) sources.sphere++;
    else if (note.startsWith("Survey mesh")) sources.survey++;
    else if (note.startsWith("Binary")) sources.binary++;
    else if (/ellipsoid/i.test(note)) sources.ellipsoid++;
    else {
      assert.match(note, /Lightcurve illustration/);
      sources.lightcurve++;
    }
    assert.notEqual(pixels, digest(changed.pixels), body.name);
    if ([2, 3, 16, 243, 253].includes(body.number))
      assert.notEqual(outline, silhouette(changed), body.name);
  }
  assert.deepEqual(sources, { spacecraft: 3, damit: 454, sphere: 3, survey: 1, binary: 1, ellipsoid: 12, lightcurve: 6 });
  assert.ok(engine.cache.size <= 12);
});

test("Thumbnail collection reuses its six bitmaps, updates each after drag and leaves room for detail", async () => {
  let writes = 0,
    bitmaps = 0;
  const engine = new Rocks(() => {
    bitmaps++;
    return {
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => writes++,
      }),
    };
  });
  const ctx = { drawImage() {} };
  await Promise.all(asteroids.map((obj) => engine.prepare(obj)));
  const pose = homePose("eros");
  const draw = (angle) =>
    asteroids.forEach((obj) => engine.draw(ctx, obj, 112, 117, 38, angle, 0));
  draw(pose);
  assert.equal(writes, 6);
  draw(pose);
  assert.equal(writes, 6);
  draw(turn(pose, 0.4, 0.3));
  assert.equal(writes, 12);
  assert.equal(bitmaps, 6);
  engine.draw(ctx, asteroids[0], 300, 300, 243, pose, 0);
  draw(turn(pose, 0.4, 0.3));
  assert.equal(writes, 13);
  assert.equal(bitmaps, 7);
});

test("the inspector traces 11 disputed periods and 63 unlinked model records separately", async () => {
  const {periodReview} = await import("../dist/rocks.js");
  const rows = belt.map(body=>({number:body.number,...periodReview(body)}));
  const ids = key=>rows.filter(r=>r[key]).map(r=>r.number);
  assert.deepEqual(ids("discrepancy"),[181,241,346,358,366,397,410,429,449,496,513]);
  assert.deepEqual(ids("nearDouble"),[358,397,449]);
  assert.equal(ids("unlinked").length,63);
  for (const {number,modelId,unlinked} of rows) {
    if (!unlinked) continue;
    assert.equal(damitCatalog[number][0],modelId);
    assert.deepEqual(damitCatalog[number][2],[]);
  }
});

test("Gaia periods retain missing estimates and distinguish the independent Gryphia fit", async () => {
  const {gaiaSpin} = await import("../dist/rotation-review.js");
  const {periodReview} = await import("../dist/rocks.js");
  const conflicts=belt.filter(body=>periodReview(body).discrepancy);
  assert.deepEqual(Object.keys(gaiaSpin).map(Number),conflicts.map(b=>b.number));
  const estimates=conflicts.filter(b=>gaiaSpin[b.number].hours!==null);
  assert.deepEqual(estimates.map(b=>[b.number,gaiaSpin[b.number].hours,gaiaSpin[b.number].flag]),
    [[397,30.910463,8],[429,8.952947,0],[496,1045.1856,24]]);
  for(const body of estimates)
    assert.equal(periodReview(body).hours===gaiaSpin[body.number].hours,body.number!==496);
});
