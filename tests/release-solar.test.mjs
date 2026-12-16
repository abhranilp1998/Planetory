import assert from "node:assert/strict";
import test from "node:test";
import { PLANETS, orbitPath } from "../dist/astronomy.js";
import { objects } from "../dist/cosmic-objects.js";
import { factsFor, notesFor, referencesFor, comparisonText, comparisonRows } from "../dist/object-details.js";
import { scaleFor } from "../dist/object-scale.js";
import { figure } from "../dist/orientation.js";
import { moonOrbits, spinYaw } from "../dist/planet-frames.js";
import { satellites, asteroids } from "../dist/small-bodies.js";
import sample from "../dist/belt-data.js";

// NASA's individual <planet>fact.html tables. Use the sidereal period in
// Earth days and the equatorial radius in km, never the tropical-year row.
const references = {
  mercury: [87.969, 2440.5], venus: [224.701, 6051.8],
  earth: [365.256, 6378.137], mars: [686.980, 3396.2],
  jupiter: [4332.589, 71492], saturn: [10755.699, 60268],
  uranus: [30685.400, 25559], neptune: [60189.018, 24764],
};
const fmt = value => value.toLocaleString("en-US");
const hours = id => 2 * Math.PI / Math.abs(spinYaw(id, 3600000));

test("all eight planets report sidereal years, equatorial diameters and J2000 semimajor axes", ()=>{
  assert.deepEqual(PLANETS.map(p=>p.id),Object.keys(references));
  for (const p of PLANETS) {
    const n = objects.get(p.id), notes = notesFor(n);
    const [period,radius] = references[p.id];
    assert.equal(p.periodDays,period,p.name);
    assert.equal(p.diameterKm,Math.round(radius*2),p.name);
    assert.deepEqual(scaleFor(n),{label:"Equatorial diameter",km:p.diameterKm});
    const facts = new Map(factsFor(n)), compare = new Map(comparisonRows(n));
    assert.equal(facts.get("Orbital period"),fmt(period)+" Earth days");
    assert.equal(facts.get("Equatorial diameter"),fmt(p.diameterKm)+" km");
    assert.equal(compare.get("Orbit"),fmt(period)+" d");
    assert.equal(facts.get("Spin"),spinYaw(p.id,1)>0 ? "Retrograde" : "Prograde");
    assert.match(notes,/sidereal years.*J2000.*1800–2050/);
    assert.ok(referencesFor(n).some(([,url])=>url.endsWith("factsheet/"+p.id+"fact.html")));
    // The distance between the two apsides is twice the semimajor axis.
    const [a,,b] = orbitPath(p.id,4,Date.UTC(2000,0,1,12));
    assert.equal(p.distanceAU,Number(((a.r+b.r)/2).toFixed(3)));
    assert.equal(compare.get("Semimajor axis"),facts.get("Semimajor axis"));
  }
  const system = objects.get("sol");
  assert.equal(new Map(factsFor(system)).get("Longest year"),"60,189.018 Earth days");
  assert.equal(new Map(comparisonRows(system)).get("Outer orbit"),"30.07 AU");
  assert.match(comparisonText(objects.get("kepler-32-c"),objects.get("mercury")),/equatorial diameters/);
});

test("Mercury reference radii, solar age and the spin conventions of the Sun and Neptune are explicit", ()=>{
  assert.match(notesFor(objects.get("mercury")),/2,440\.53 km.*mean radius of 2,439\.4 km.*4,881 km/);
  assert.ok(Math.abs(1-1/Math.sqrt(1+figure("mercury").q)-.0009)<1e-10);
  const sun = objects.get("sun");
  assert.equal(new Map(factsFor(sun)).get("Age"),"≈4.6 billion years");
  assert.match(notesFor(sun),/25 days.*36 days.*25\.4 days/);
  assert.equal((hours("sun")/24).toFixed(1),"25.4");
  assert.equal(hours("neptune").toFixed(2),"15.97");
  assert.match(notesFor(objects.get("neptune")),/16\.1-hour.*Voyager.*15\.97 hours.*uncertain/);
});

test("the 15 moon labels distinguish the mean diameter from an effective asteroid diameter", ()=>{
  assert.equal(moonOrbits.size,15);
  for (const moon of moonOrbits.values()) {
    const obj = objects.get(moon.id);
    assert.deepEqual(scaleFor(obj),{label:"Mean diameter",km:moon.sizeKm});
    assert.equal(obj.parent,moon.parent);
    assert.equal(obj.axis,moon.axis);
    assert.equal(obj.period,moon.period);
    if (moon.id==="moon") continue;
    assert.equal(new Map(factsFor(obj)).get("Orbit direction"),moon.id==="triton" ? "Retrograde" : "Prograde");
  }
  assert.equal(satellites.length,14);
  assert.equal(asteroids.length,6);
  for (const rock of asteroids) {
    assert.deepEqual(scaleFor(rock),{label:"Effective diameter",km:rock.sizeKm});
    const belt = sample.find(row=>row[0]===rock.number);
    if (belt) assert.equal(belt[9],rock.sizeKm,rock.name);
  }
});
