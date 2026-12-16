import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import { objects } from "../dist/cosmic-objects.js";
import chart from "../dist/bright-stars.js";
import { hipparcos } from "../dist/hipparcos-flags.js";
import { factsFor, notesFor, referencesFor } from "../dist/object-details.js";

test("Every HYG entry matches ESA's archived photometry and spectral string before overrides", () => {
  const data = readFileSync(new URL("../research/audit/hipparcos.csv", import.meta.url), "utf8");
  const rows = data.trim().split("\n").slice(1).map(s=>s.split(","));
  assert.equal(rows.length, 101);
  assert.equal(rows.length, chart.length);
  const entries = new Map(rows.map(row=>[Number(row[0]),row]));
  const exceptions = [];
  for (const [name,hip,,spec,,mag,bv] of chart) {
    const [,label,v,color,type,n,flag,quality,offset] = entries.get(hip);
    assert.deepEqual([label, Number(v), Number(color), type], [name,mag,bv,spec], name);
    const id = name.toLowerCase().replaceAll(" ", "-");
    const star = objects.get(id);
    const facts = new Map(factsFor(star));
    assert.equal(facts.get("Hipparcos ID"), "HIP " + hip);
    assert.equal(hipparcos[hip],flag ? n+flag+quality : undefined);
    assert.equal(facts.has("Hipparcos fit (1997)"),!!flag, name);
    assert.equal(facts.has("Model scope"),n==="2", name);
    assert.ok(referencesFor(star).some(([,url])=>url.endsWith("hipId="+hip)),name);
    if (n==="2") assert.ok(notesFor(star).includes("fit quality " + quality), name);
    if (Number(offset)>4) {
      assert.match(notesFor(star), /unsuitable for astrometry/);
      exceptions.push(hip);
    }
  }
  assert.deepEqual(exceptions.sort(),[71681,71683]);
});

test("System-specific literature qualifies historical component solutions", () => {
  for (const [id, phrase, paper] of [
    ["arcturus", /no evidence/, "aa09611-08"], ["castor", /three pairs/, "2210.16322"],
    ["mizar", /four stars/, "0911.5028"], ["algol", /eclipses/, "1205.0754"],
  ]) {
    const star = objects.get(id);
    assert.match(star.description, phrase);
    assert.ok(referencesFor(star).some(([,url]) => url.includes(paper)));
  }
});
