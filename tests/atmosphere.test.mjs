import test from "node:test";
import assert from "node:assert/strict";
import { flight, coordinates } from "../dist/atmosphere-data.js";
import { tilePlan, viewExtent, mosaic } from "../dist/flight-map.js";
import { airGuide, atmosphereOf, stellarEnvelope } from "../dist/atmospheres.js";
import { objects, starIds } from "../dist/cosmic-objects.js";
import { PLANETS } from "../dist/astronomy.js";

const city = [22.57, 88.36];

test("the landing preserves aspect ratio and adjusts street labels to screen size", () => {
  for (const aspect of [390/844, 360/290, 980/839, 829/953, 2.41]) {
    for (const { altitude } of flight) {
      const [x,y] = viewExtent(aspect,altitude);
      assert.ok(Math.abs(x/y-aspect) < 1e-10);
    }
  }
  const narrow = tilePlan(city,.8,1.2,360);
  const wide = tilePlan(city,.8,1.2,980);
  assert.ok(narrow.zoom < wide.zoom);
  assert.ok(narrow.tiles.length < wide.tiles.length);
  assert.match(narrow.tiles[0].url,/^https:\/\/tile.openstreetmap.org\/15\/24426\/14274.png$/);
  assert.deepEqual(coordinates("22.571239", "88.356883", 5),[22.57124,88.35688]);
});

test("the world view is local, and satellite and street mosaics cover their targets across the dateline", () => {
  assert.equal(tilePlan(city,8800,1),null);
  assert.equal(tilePlan([90,0],.8,1),null);
  for (const pair of [city, [0,0],[0,180],[0,-180],[-50,179.999],[85,-179.99]]) {
    for (const {altitude} of flight.slice(1)) {
      const p = tilePlan(pair, altitude, 1.25, 390);
      assert.ok(p.tiles.length <= 25);
      assert.equal(p.tiles.length,p.cols*p.rows);
      assert.equal(p.streets,altitude === .8);
      assert.ok(p.transform.slice(0,2).every(v=> v >= 0 && v <= 1));
      for (const {url} of p.tiles) {
        const {host,pathname} = new URL(url);
        assert.equal(host,p.streets ? "tile.openstreetmap.org" : "tiles.maps.eox.at");
        const addresses = pathname.split("/").slice(-2).map(v=>parseInt(v,10));
        assert.ok(addresses.every(v=>v>=0 && v<2**p.zoom));
      }
    }
  }
  const meso = tilePlan(city,68,1.25,390);
  assert.match(meso.tiles[0].url,/GoogleMapsCompatible\/10\/446\/763.jpg$/);
});

test("cancelled and incomplete mosaics cannot replace the last good scene, and a fresh request can recover", async (t) => {
  const plan = tilePlan(city,6,1.2,390);
  const drawn = [];
  globalThis.document = {createElement:()=>({getContext:()=>({drawImage:(img)=>drawn.push(img)})})};
  t.after(()=>delete globalThis.document);
  const aborted = new AbortController();
  await assert.rejects(mosaic(plan, aborted, async()=>{aborted.abort()}));
  assert.equal(drawn.length,0);
  const failed = new AbortController();
  await assert.rejects(mosaic(plan, failed, async()=>{throw Error("network error")}));
  assert.ok(failed.signal.aborted);
  const result = await mosaic(plan, new AbortController(), async url=>url);
  assert.equal(result.image.width,plan.cols*256);
  assert.equal(new Set(drawn).size,plan.tiles.length);
});

test("atmosphere guides distinguish exospheres, gas envelopes, stellar photospheres and pulsars", () => {
  for (const {id} of PLANETS) {
    const air = atmosphereOf(id);
    assert.equal(air.strength>0,id!=="mercury");
    assert.match(air.source,/^https:\/\/science.nasa.gov\//);
  }
  for(const id of ["kepler-11-d","kepler-11-e","kepler-11-f"]) assert.match(atmosphereOf(id).headline,/inferred/);
  assert.equal(atmosphereOf("trappist-1-b"),undefined);
  assert.ok(atmosphereOf("triton").strength < atmosphereOf("titan").strength);
  assert.equal(stellarEnvelope(objects.get("sun")),"solar");
  assert.equal(stellarEnvelope(objects.get("sirius-b")),"remnant");
  assert.equal(stellarEnvelope(objects.get("betelgeuse")),"extended");
  for(const id of starIds) {
    const subject = objects.get(id);
    assert.equal(!!airGuide(subject), subject.starType !== "pulsar", id);
  }
});
