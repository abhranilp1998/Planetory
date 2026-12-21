import test from "node:test";
import assert from "node:assert/strict";
import { cities, skyClock } from "../dist/night-guide.js";

test("the six city clocks use the observer's day and zone", () => {
  const when = new Date("2026-12-21T19:16Z");
  const local = cities.map(city => skyClock(city[3])(when).local);
  assert.deepEqual(local, ["22 Dec, 00:46", "21 Dec, 19:16", "21 Dec, 14:16",
    "22 Dec, 04:16", "21 Dec, 21:16", "22 Dec, 06:16"]);
  for (const zone of [undefined, "Missing/Zone"]) {
    assert.deepEqual(skyClock(zone)(when), {local:"", utc:"21 Dec, 19:16 UTC"});
  }
});

test("seasonal jumps and repeated hours retain distinct UTC stamps", () => {
  for (const [zone, jump, repeat] of [
    ["Europe/London", "2027-03-28T00:30Z", "2027-10-31T00:30Z"],
    ["America/New_York", "2027-03-14T06:30Z", "2027-11-07T05:30Z"],
  ]) {
    const hour = start => [0, 3600000].map(ms => skyClock(zone)(new Date(Date.parse(start) + ms)));
    const [a,b] = hour(repeat);
    assert.equal(a.local,b.local);
    assert.notEqual(a.utc,b.utc);
    const [before,after] = hour(jump).map(t => Number(t.local.slice(-5,-3)));
    assert.equal(after-before,2);
  }
});

import { objects } from "../dist/cosmic-objects.js";
import { observe } from "../dist/observer.js";
import { suggestions } from "../dist/night-guide.js";

test("a target high over Kolkata leaves the list in London, with no stale recommendations", () => {
  const maps = cities.map(([,lat,lon]) => observe(new Date("2026-12-21T19:16Z"),lat,lon));
  assert.deepEqual(maps.slice(0,2).map(s => s.targets.length),[61,56]);
  assert.equal(suggestions(maps[0],objects)[0].id,"jupiter");
  assert.ok(!maps[1].targets.some(p => p.id==="jupiter"));
  assert.deepEqual(suggestions(maps[2],objects),[]);
  for(const sky of maps) {
    const picks = suggestions(sky,objects);
    assert.ok(picks.length<=3 && new Set(picks.map(p=>p.id)).size===picks.length);
    assert.ok(picks.every(p=>p.reason && p.id!=="sun" && p.altitude>=20));
    assert.deepEqual(suggestions({...sky,targets:sky.targets.slice().reverse()},objects),picks);
  }
});

test("no padding with low, dim or unknown targets, including a polar night", () => {
  const sky={light:"Night",targets:[{id:"sun",altitude:22},{id:"moon",altitude:19.9},
    {id:"missing",altitude:90},{id:"neptune",altitude:42}]};
  assert.deepEqual(suggestions(sky,objects),[]);
  sky.targets.push({id:"moon",altitude:20});
  assert.deepEqual(suggestions(sky,objects).map(p=>p.id),["moon"]);
  assert.deepEqual(suggestions({...sky,targets:[]},objects),[]);
});
