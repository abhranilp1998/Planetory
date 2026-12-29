import test from "node:test";
import assert from "node:assert/strict";
import { chapters, collections, scaleStops, earthDescent } from "../dist/atlas-destinations.js";
import { searchAtlas } from "../dist/atlas-search.js";
import { flight, flightPose, coordinates, earthRadiusKm } from "../dist/atmosphere-data.js";
import { scaleFor, scaleReading } from "../dist/object-scale.js";
import { objects } from "../dist/cosmic-objects.js";
import { PLANETS, METEOR_SHOWERS } from "../dist/astronomy.js";

test("every directory row from Contents, scale and Collections resolves", () => {
  const rows = [
    ...chapters.flatMap(({ entries }) => entries),
    ...collections.flatMap(([, , entries]) => entries),
    ...scaleStops.flatMap(([, entries]) => entries),
  ];
  const checkExplorer = (id) => id === "explorer" || id === "phenomena" ||
    (id.startsWith("planet/") && PLANETS.some((planet) => planet.id === id.split("/")[1])) ||
    (id.startsWith("shower/") && METEOR_SHOWERS.some((shower) => shower.id === id.split("/")[1])) ||
    id === "system/sol";
  for (const { href } of rows) {
    if (href === "./aligns.html") continue;
    if (href === earthDescent + "?kolkata=memorial#surface" || href === earthDescent || href === earthDescent + "#surface") continue;
    const [page, hash] = href.split("#");
    if (page === "./") assert.ok(checkExplorer(hash.slice(1)), href);
    else assert.ok(page === "./cosmos.html" && objects.has(hash.split("?")[0]), href);
  }
});

test("section names and object aliases share search, with every belt target link", () => {
  for (const [query, href] of [
    ["Victoria Memorial", earthDescent + "?kolkata=memorial#surface"],
    ["Birla Planetarium", earthDescent + "?kolkata=planetarium#surface"],
    ["St Paul's Cathedral", earthDescent + "?kolkata=cathedral#surface"],
    ["M13", "./cosmos.html#m13"], ["NGC 6205", "./cosmos.html#m13"],
    ["Earth surface", earthDescent + "#surface"], ["Titan", "./cosmos.html#titan"], ["Earth atmosphere", earthDescent],
    ["Aligns", "./aligns.html"], ["Night Sky", "./cosmos.html#night-sky"], ["2 Pallas", "./cosmos.html#sol?belt=2"],
    ["Collections", "./contents.html#collections"],
  ]) assert.equal(searchAtlas(query)[0]?.href, href, query);
  const results = searchAtlas("", "Main belt");
  assert.equal(results.length, 480);
  assert.equal(new Set(results.map(({ href }) => href)).size, results.length);
});

test("descent keeps geographic targeting and stages within consecutive layer boundaries", () => {
  assert.deepEqual(coordinates("35.686", "-139.691"), [35.69, -139.69]);
  assert.deepEqual(coordinates(90, 180), [90, 180]);
  assert.equal(coordinates(" ", "25"), null);
  assert.equal(coordinates(91, 25), null);
  assert.equal(coordinates(-10, 181), null);
  assert.deepEqual(flight.slice(-2).map(s=>s.id), ["rooftops","surface"]);
  assert.equal(flight.filter(s=>s.high>0).length, 5);
  flight.slice(0, -2).forEach((layer, index) => {
    assert.ok(layer.altitude >= layer.low && layer.altitude <= layer.high);
    assert.equal(layer.low, flight[index + 1].high);
  });
  const center = flightPose(0, 90, 80, 0, false);
  assert.ok(Math.abs(center.origin[0] - (1 + 80 / earthRadiusKm)) < 1e-10);
  assert.ok(Math.abs(center.look[0] + 1) < 1e-10);
  assert.ok(Math.abs(center.target[2]) < 1e-10);
  // At 800 m the local metre-based street camera takes over.
  for (const altitude of [...flight.slice(0,-2).map(layer=>layer.altitude),1.2,.8]) {
    const { target, origin, look } = flightPose(35.69, 139.69, altitude, .5);
    const displacement = target.map((v, i) => v - origin[i]);
    const t = Math.hypot(...displacement);
    assert.ok(Math.hypot(...displacement.map((v, i) => v / t - look[i])) < 1e-10);
  }
});

test("physical scales distinguish an object's diameter from orbit and observed ring width", () => {
  assert.equal(scaleFor(objects.get("saturn")).km, PLANETS[5].diameterKm);
  assert.equal(scaleFor(objects.get("titan")).km, objects.get("titan").sizeKm);
  assert.match(scaleFor(objects.get("sol")).label, /semimajor axis/);
  const ring = scaleFor(objects.get("m87-star"));
  assert.match(ring.angular, /microarcseconds/);
  assert.ok(ring.km > 1e10);
  assert.equal(scaleReading(.00018).bananas, "≈ 1 banana end to end");
});

test("Quick jump distinguishes host systems, Hipparcos identifiers and the M87 pair", () => {
  let stars = 0;
  for (const o of objects.values()) {
    const hip = o.facts.find(([k]) => k === "Hipparcos ID")?.[1];
    if (hip) {
      stars++;
      for (const name of [hip, hip.replace("HIP", "Hipparcos"), hip.split(" ")[1]])
        assert.equal(searchAtlas(name)[0]?.href, "./cosmos.html#" + o.id, name);
    }
    if (o.system && o.id !== "sol") {
      assert.equal(searchAtlas(o.name + " system")[0]?.href, "./cosmos.html#" + o.id);
      assert.equal(searchAtlas(o.name + " star")[0]?.href, "./cosmos.html#" + o.id + "-star");
    }
  }
  assert.equal(stars, 101);
  for (const [name, id] of [["M87","m87"], ["M87*","m87-star"], ["Sgr A*","sgr-a"],
    ["solar wind","sun?wind"], ["photosphere","sun?layer=0"], ["corona","sun?layer=3"]])
    assert.equal(searchAtlas(name)[0]?.href, "./cosmos.html#" + id, name);
  for (const { name, id } of flight.slice(0, -1))
    assert.equal(searchAtlas(name)[0]?.href, earthDescent + "#" + id, name);
});
