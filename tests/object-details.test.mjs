import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { objects, pathTo, defaultChild } from "../dist/cosmic-objects.js";
import { chartFor } from "../dist/sky-layout.js";
import {
  groups,
  groupOf,
  displayName,
  factsFor,
  referencesFor,
  notesFor,
  relatedObjects,
  defaultPeer,
  comparisonRows,
  comparisonText,
  orbitReading,
} from "../dist/object-details.js";
const profiles = Object.values(groups)
  .flat()
  .map((id) => objects.get(id));
const hasText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  !/undefined|NaN|Infinity/.test(value);
test("Every named body, star, galaxy and system has a searchable profile and sources", () => {
  const ids = new Set(profiles.map((o) => o.id));
  assert.equal(ids.size, profiles.length);
  assert.deepEqual(
    ids,
    new Set(
      [...objects.values()]
        .filter(
          (o) =>
            o.body ||
            o.satellite ||
            o.asteroid ||
            o.starType ||
            o.system ||
            o.category === "galaxies" ||
            o.category === "black-holes",
        )
        .map((o) => o.id),
    ),
  );
  assert.equal(new Set(profiles.map(displayName)).size, profiles.length);
  for (const o of profiles) {
    assert.ok(groups[groupOf(o)].includes(o.id), o.id);
    assert.ok(hasText(o.description) && hasText(notesFor(o)), o.id);
    const rows = factsFor(o);
    assert.ok(rows.length >= 6 && rows.flat().every(hasText), o.id);
    assert.equal(new Set(rows.map(([label]) => label)).size, rows.length, o.id);
    const sources = referencesFor(o);
    assert.ok(
      sources.length && sources.some(([, url]) => url === o.source),
      o.id,
    );
    for (const [label, url] of sources) {
      assert.ok(hasText(label) && hasText(url), o.id);
      if (url.startsWith("./"))
        assert.ok(statSync(new URL("../dist/" + url, import.meta.url)).size);
      else assert.equal(new URL(url).protocol, "https:");
    }
    const related = relatedObjects(o);
    assert.ok(
      related.length && related.every((id) => ids.has(id) && id !== o.id),
      o.id,
    );
    assert.equal(related.length, new Set(related).size, o.id);
  }
});
test("Star and galaxy maps expose the same destinations as object search", () => {
  for (const [map, group] of [
    ["stars", "Stars"],
    ["moons", "Moons"],
    ["asteroids", "Asteroids"],
    ["galaxies", "Galaxies"],
    ["solar-neighborhood", "Systems"],
  ]) {
    assert.deepEqual(
      new Set(chartFor(map).map(([id]) => id)),
      new Set(groups[group]),
    );
  }
});
test("Hosts and planets are distinct, linked in both directions and reachable from their systems", () => {
  for (const id of groups.Systems) {
    const o = objects.get(id);
    const star = objects.get(o.starId);
    assert.ok(star.starType);
    assert.notEqual(displayName(star), displayName(o));
    assert.ok(relatedObjects(star).includes(id));
    for (const planet of o.system.planets) {
      const n = objects.get(planet.id);
      assert.ok(relatedObjects(n).includes(o.starId));
      assert.ok(relatedObjects(star).includes(n.id));
      assert.ok(relatedObjects(o).includes(n.id));
      assert.equal(pathTo(n.id).at(-2), o);
    }
    assert.equal(objects.get(defaultChild(id)).parent, id);
  }
  assert.equal(objects.get("moon").parent, "earth");
  assert.ok(relatedObjects(objects.get("earth")).includes("moon"));
  assert.equal(defaultChild("earth"), undefined);
});
test("Each allowed comparison has two complete columns with matching metrics", () => {
  for (const o of profiles) {
    const ids = groups[groupOf(o)];
    assert.ok(ids.includes(defaultPeer(o)) && defaultPeer(o) !== o.id);
    const rows = comparisonRows(o);
    assert.ok(rows.flat().every(hasText), o.id);
    for (const id of ids) {
      if (id === o.id) continue;
      const peer = objects.get(id);
      assert.ok(hasText(comparisonText(o, peer)), id);
      assert.deepEqual(
        rows.map(([label]) => label),
        comparisonRows(peer).map(([label]) => label),
        id,
      );
    }
  }
  assert.match(
    comparisonText(objects.get("betelgeuse"), objects.get("sirius")),
    /75.6 times/,
  );
  assert.match(
    comparisonText(objects.get("whirlpool"), objects.get("andromeda")),
    /12.4 times/,
  );
});
test("Light time follows the simulated epoch for planets and uses the tabulated axis for exoplanets", () => {
  const jan = Date.UTC(2026, 0, 3),
    jul = Date.UTC(2026, 6, 4);
  for (const n of profiles.filter((o) => o.body && !o.satellite)) {
    const a = orbitReading(n, jan),
      b = orbitReading(n, jul);
    assert.ok(
      a.km > 0 && a.seconds > 0 && Number.isFinite(a.au) && hasText(a.duration),
      n.id,
    );
    assert.ok(Math.abs(a.km / a.seconds - 299792.458) < 0.001, n.id);
    if (n.body.letter) assert.deepEqual(a, b);
    if (n.id === "earth")
      assert.ok(
        a.seconds > 490 &&
          a.seconds < 493 &&
          b.seconds > 505 &&
          b.seconds < 509,
      );
  }
});

test("satellite and asteroid destinations include attributed local spacecraft imagery and routes", () => {
  assert.deepEqual([groups.Moons.length, groups.Asteroids.length], [15, 6]);
  const hosts = new Set();
  for (const id of [...groups.Moons, ...groups.Asteroids]) {
    const record = objects.get(id);
    const parent = objects.get(record.parent);
    assert.ok(parent.children.includes(id));
    if (record.satellite) hosts.add(parent.id);
    assert.ok(record.sizeKm > 0 && record.period > 0);
    if (id === "moon") continue;
    assert.ok(
      record.mission &&
        record.credit &&
        record.imageSource.startsWith("https://"),
    );
    for (const [path, limit] of [
      [record.thumb, 64 * 1024],
      [record.image, 500000],
    ]) {
      const size = statSync(new URL("../dist/" + path, import.meta.url)).size;
      assert.ok(size > 1000 && size <= limit, id + " " + path + " " + size);
    }
  }
  assert.equal(hosts.size, 6);
});
