import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  dataset,
  grid,
  tilesFor,
  readTile,
  landingSite,
  elevationGrid,
} from "../dist/street-data.js";
import { streetPose, streetMesh } from "../dist/street-mesh.js";
import { viewExtent } from "../dist/flight-map.js";

const target = [22.57, 88.36];
const center = grid(target, 14);
const city = dataset(target);
for (const tile of tilesFor(center, city.radius)) {
  const bytes = readFileSync(
    new URL("../dist/assets/kolkata/" + tile.row + ".pbf", import.meta.url),
  );
  readTile(city, bytes, tile, center);
}
city.site = landingSite(city);

test("Kolkata sample uses real polygons and a nearby point along Bepin Behari Ganguly Street", () => {
  assert.ok(city.blocks.length > 3000);
  assert.ok(city.blocks.some((b) => b.h === 59));
  assert.ok(city.roads.length > 500);
  assert.equal(city.site.name, "Bepin Behari Ganguly Street");
  assert.ok(Math.abs(city.site.d - 18.26) < 0.1);
  assert.ok(Math.abs(city.site.yaw + 1.234) < 0.01);
  assert.deepEqual(
    tilesFor(grid(target, 12), 1450).map((t) => [t.col, t.row]),
    [[3053, 1784]],
  );
});

test("a blocked road or a distant street cannot pull the eye inside a building", () => {
  const zone = {
    names: [],
    roads: [
      {
        path: [
          [-100, 0],
          [100, 0],
        ],
        width: 10,
      },
      {
        path: [
          [0, 150],
          [80, 150],
        ],
        width: 6,
      },
    ],
    blocks: [
      {
        rings: [
          [
            [-5, -5],
            [5, -5],
            [5, 5],
            [-5, 5],
          ],
        ],
        base: 0,
      },
    ],
  };
  assert.equal(landingSite(zone), null);
  zone.roads.push({
    path: [
      [-20, 20],
      [20, 20],
    ],
    width: 6,
  });
  assert.equal(landingSite(zone).z, 20);
  assert.equal(landingSite({ ...zone, blocks: [], roads: [] }).offRoad, true);
});

test("terrain elevation interpolates Terrarium values across tile edges and wraps the dateline", () => {
  const dem = (r, g, b) =>
    new Uint8Array(256 * 256 * 4).map((v, i) => [r, g, b, 255][i % 4]);
  const sample = elevationGrid(
    { x: 1, z: 0.5, size: 256 },
    new Map([
      ["0/0", dem(127, 254, 128)],
      ["1/0", dem(128, 3, 128)],
    ]),
  );
  assert.equal(sample(-10, 0), -1.5);
  assert.equal(sample(10, 0), 3.5);
  assert.equal(sample(0, 0), 1);
  for (const lon of [-180, 180]) {
    const g = grid([20, lon], 14);
    assert.deepEqual(
      [...new Set(tilesFor(g, 400).map((t) => t.col))],
      [g.n - 1, 0],
    );
  }
});

test("street camera levels out at eye height and matches the satellite frustum at handoff", () => {
  for (const ratio of [0.42, 1, 1.56, 2.2]) {
    const start = streetPose(city.site, 800, ratio);
    assert.ok(
      start.extent.every(
        (v, i) => Math.abs(v - viewExtent(ratio, 0.8)[i]) < 1e-9,
      ),
    );
    for (const m of [800, 150, 45, 12, 1.7]) {
      const p = streetPose(city.site, m, ratio);
      assert.ok(Math.abs(p.extent[0] / p.extent[1] - ratio) < 1e-9);
      for (const v of [p.up, p.look, p.east])
        assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-8);
      assert.ok(
        Math.abs(p.look.reduce((s, n, i) => s + n * p.up[i], 0)) < 1e-9,
      );
    }
  }
  const p = streetPose(city.site, 1.7, 1);
  assert.deepEqual(p.eye, [city.site.x, 1.7, city.site.z]);
  assert.ok(p.look[1] > 0 && p.look[1] < 0.2);
  assert.ok(streetPose(city.site, 1.7, 1, Math.PI).look[0] * p.look[0] < 0);
});

test("Kolkata mesh contains finite ground triangles, walls and mapped roofs", () => {
  const { vertices, firstWall } = streetMesh({
    ...city,
    elevation: (x, z) => 10 + x * 0.004 - z * 0.01,
  });
  assert.equal(vertices.length % 24, 0);
  assert.ok(vertices.every(Number.isFinite));
  assert.ok(vertices.length > firstWall * 8);
  assert.notEqual(vertices[1], vertices[8 * firstWall - 7]);
  assert.equal(vertices[8 * firstWall + 5], 2);
  assert.ok(vertices.some((v, i) => i % 8 === 5 && v === 1));
});

test("a shift of the target keeps the same building identities and clears the new street", () => {
  const shifted = [22.5696, 88.3608],
    g = grid(shifted, 14),
    adjacent = dataset(shifted);
  for (const tile of tilesFor(g, adjacent.radius)) {
    const data = readFileSync(
      new URL("../dist/assets/kolkata/" + tile.row + ".pbf", import.meta.url),
    );
    readTile(adjacent, data, tile, g);
  }
  const keys = new Set(adjacent.blocks.map((b) => b.key));
  const nearby = city.blocks.filter((b) => Math.hypot(...b.rings[0][0]) < 200);
  assert.ok(nearby.length > 20 && nearby.every((b) => keys.has(b.key)));
  const next = landingSite(adjacent);
  assert.ok(next.d < 5 && next.name === city.site.name);
});

import { applyHeights, sceneSummary } from "../dist/street-data.js";
import { placeChoices, panorama } from "../dist/flight-places.js";

test("Kolkata height estimates respect courtyards, mapped heights and missing coverage", () => {
  const square = (r) => [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ];
  const pixels = new Uint8ClampedArray(420 * 420 * 4);
  for (let j = 208; j <= 211; j++)
    for (let i = 208; i <= 211; i++) {
      pixels[4 * (j * 420 + i)] = i === 208 ? 0 : 24;
    }
  const make = (rings, h = 5, source = "default") => ({ rings, h, source });
  const model = {
    blocks: [
      make([square(8)]),
      make([square(8)], 25, "map"),
      make([square(8), square(7)]),
      make([square(80)]),
    ],
    spacing: 35,
    site: { x: 0, z: 0 },
    elevation: () => 12,
  };
  applyHeights(model, [40, -74], pixels);
  assert.equal(model.blocks[0].h, 5);
  applyHeights(model, target, pixels);
  assert.deepEqual(
    model.blocks.map((b) => b.h),
    [12, 25, 5, 5],
  );
  assert.deepEqual(sceneSummary(model), {
    map: 1,
    research: 1,
    default: 2,
    spacing: 35,
    polygons: 4,
    elevation: 12,
  });
});

test("open-water targets remain on the water and dry targets avoid submerged roads", () => {
  const land = [
    {
      water: true,
      rings: [
        [
          [-10, -10],
          [10, -10],
          [10, 10],
          [-10, 10],
        ],
      ],
    },
  ];
  const water = landingSite({
    land,
    blocks: [],
    roads: [
      {
        path: [
          [15, -20],
          [15, 20],
        ],
        width: 8,
      },
    ],
    names: [],
  });
  assert.ok(water.water && water.d === 0);
  land[0].rings.push([
    [-2, -2],
    [2, -2],
    [2, 2],
    [-2, 2],
  ]);
  const island = landingSite({
    land,
    blocks: [],
    roads: [
      {
        path: [
          [5, -20],
          [5, 20],
        ],
        width: 8,
      },
    ],
    names: [],
  });
  assert.ok(island.offRoad && !island.water);
});

test("place selection validates longitude-first coordinates and distinguishes names", () => {
  const place = (lon, lat) => ({
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { name: "Times Square", city: "New York" },
  });
  const results = placeChoices({
    features: [
      place(-73.98, 40.757),
      place(-73.98, 40.757),
      place(-73.99, 40.76),
      place(999, 10),
      null,
      place(null, null),
    ],
  });
  assert.equal(results.length, 2);
  assert.deepEqual(results[0].point, [40.757, -73.98]);
  assert.notEqual(results[0].extra, results[1].extra);
});

test("Street View uses the snapped eye and current bearing with dateline wrapping", () => {
  const url = new URL(panorama(target, city.site, city.site.yaw, 0.12));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.searchParams.get("viewpoint"), "22.569845,88.359941");
  assert.equal(url.searchParams.get("heading"), "289");
  assert.equal(url.searchParams.get("pitch"), "7");
  assert.ok(
    new URL(panorama([0, 180], { x: 20, z: 0 }, 0, 0)).searchParams
      .get("viewpoint")
      .includes(",-179."),
  );
});

import { walker } from "../dist/street-data.js";
import { nearbyPhoto, photoQuery, walkingSteps } from "../dist/surface.js";
import { viewpoint } from "../dist/flight-places.js";

test("a walk updates the camera and photo coordinates but leaves the Kolkata landing intact", () => {
  const origin = { ...city.site };
  const walk = walker(city);
  assert.equal(walk.step(origin.yaw, 3), "");
  assert.ok(Math.abs(walk.offset - 3) < 1e-6);
  const a = viewpoint(target, city.site),
    b = viewpoint(target, walk.point);
  assert.ok(b[1] < a[1]);
  assert.deepEqual(city.site, origin);
  walk.reset();
  assert.equal(walk.offset, 0);
});
test("swept walking steps stop before walls, water and the edge of local detail", () => {
  const scene = {
    site: { x: 0, z: 0, d: 0 },
    radius: 740,
    land: [],
    blocks: [],
  };
  const rings = [
    [
      [-5, -4],
      [5, -4],
      [5, -3.5],
      [-5, -3.5],
    ],
  ];
  for (const data of [
    { blocks: [{ base: 0, rings }] },
    { land: [{ water: true, rings }] },
  ]) {
    const walk = walker({ ...scene, ...data });
    assert.match(walk.step(0, 20), /blocked/);
    assert.ok(walk.offset > 3 && walk.offset < 3.5);
  }
  const walk = walker(scene);
  assert.match(walk.step(Math.PI / 2, 120), /Edge/);
  assert.ok(walk.offset <= 95);
  const boat = walker({ ...scene, site: { ...scene.site, water: true } });
  assert.match(boat.step(0, 1), /No walking/);
});
test("photo search uses a bounded geographic area and limits in-app photos to credited panoramas", () => {
  const [west, south, east, north] = photoQuery(target)
    .searchParams.get("bbox")
    .split(",")
    .map(Number);
  assert.ok(
    west < target[1] &&
      east > target[1] &&
      south < target[0] &&
      north > target[0],
  );
  const sample = {
    id: "feb5593c-eecd-4b9a-a2fa-11fb8ba90128",
    geometry: { type: "Point", coordinates: [88.36, 22.5701] },
    properties: {
      "geovisio:producer": "Creator",
      "pers:interior_orientation": { field_of_view: 360 },
      "view:azimuth": 90,
      license: "CC-BY-SA-4.0",
    },
    assets: {
      sd: {
        href: "https://panoramax.openstreetmap.fr/derivates/fe/b5/59/3c/eecd-4b9a-a2fa-11fb8ba90128/sd.jpg",
      },
    },
  };
  const selected = nearbyPhoto(target, [sample]);
  assert.equal(selected.author, "Creator");
  assert.equal(Math.round(selected.distance), 11);
  assert.equal(nearbyPhoto(target, []), undefined);
  assert.equal(nearbyPhoto(target, [{ ...sample, id: "bad" }]), undefined);
  assert.equal(
    nearbyPhoto(target, [
      {
        ...sample,
        geometry: { type: "Point", coordinates: [88.3607, 22.5707] },
      },
    ]),
    undefined,
  );
  for (const data of [
    { properties: {} },
    { properties: { ...sample.properties, license: "Unknown" } },
    { assets: { sd: { href: "https://untrusted.example/sd.jpg" } } },
  ]) {
    const fallback = nearbyPhoto(target, [{ ...sample, ...data }]);
    assert.equal(fallback.id, sample.id);
    assert.equal(fallback.url, undefined);
  }
});

test("rapid taps retain direction and distance, while reset clears queued walking", (t) => {
  const frames = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = (tick) => {
    frames.set(++id, tick);
    return id;
  };
  globalThis.cancelAnimationFrame = (key) => frames.delete(key);
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const complete = () => {
    const [key, tick] = frames.entries().next().value;
    frames.delete(key);
    tick(performance.now() + 500);
  };
  const steps = [];
  const movement = walkingSteps({ matches: false }, (yaw, metres) => {
    steps.push([yaw, metres]);
  });
  movement.push(0);
  movement.push(0);
  movement.push(Math.PI / 2);
  movement.push(0, true);
  complete();
  complete();
  complete();
  assert.deepEqual(steps, [[0, 3], [0, 3], [Math.PI / 2, 3]]);
  assert.equal(frames.size, 0);
  movement.push(0);
  movement.push(0);
  movement.cancel();
  assert.equal(frames.size, 0);
  movement.push(Math.PI);
  complete();
  assert.deepEqual(steps.at(-1), [Math.PI, 3]);
  assert.equal(frames.size, 0);
});

test("Panoramax requests group nearby viewpoints and still cover the local 85 m search", () => {
  for (const latitude of [0, 45, 80]) {
    const a = [latitude + .00049, 2.00049];
    const b = [latitude - .00049, 1.99951];
    assert.equal(photoQuery(a).href, photoQuery(b).href);
    const [w,s,e,n] = photoQuery(a).searchParams.get("bbox").split(",").map(Number);
    for (const [lat,lon] of [a,b]) {
      assert.ok(Math.min(lat-s,n-lat) * 111195 >= 85);
      assert.ok(Math.min(lon-w,e-lon) * Math.cos(lat * Math.PI / 180) * 111195 >= 85);
    }
  }
});
