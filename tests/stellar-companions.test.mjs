import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { objects } from "../dist/cosmic-objects.js";
import { volumeCamera } from "../dist/volume-raster.js";
import { homePose } from "../dist/orientation.js";
import { skyPairs, projectDisks } from "../dist/stellar-companions.js";
import { factsFor, referencesFor, notesFor } from "../dist/object-details.js";

test("Hipparcos angular projections retain letters, flux and errors independently of radii", () => {
  const csv = readFileSync(new URL("../research/audit/stellar-pairs.csv", import.meta.url), "utf8");
  const stars = new Map([...objects.values()].filter(n => n.hip).map(n => [n.hip, n]));
  const rows = csv.trim().split("\n").slice(1);
  assert.equal(rows.length, 17);
  assert.equal(Object.keys(skyPairs).length, 16);
  for (const row of rows) {
    const [hip, count, quality, letters, theta, rho, error, delta, sigma] = row.split(",");
    const n = stars.get(Number(hip));
    assert.equal(count, "2");
    if (n.id === "arcturus") {
      assert.equal(n.skyPair, undefined);
      assert.equal(n.radiusPair, undefined);
      continue;
    }
    const p = n.skyPair;
    assert.deepEqual([p.labels, p.quality], [letters, quality]);
    assert.deepEqual([p.angle, p.separation, p.error, p.delta, p.sigma],
      [theta, rho, error, delta, sigma].map(Number));
    const angle = (Math.atan2(-p.dx, -p.dy) * 180 / Math.PI + 360) % 360;
    assert.ok(Math.abs(angle - Number(theta)) < 1e-6);
    assert.ok(Math.abs(2.5 * Math.log10(p.fluxRatio) - Number(delta)) < 1e-6);
    assert.ok(referencesFor(n).some(([,url]) => url.includes("#page=28")), n.name);
    assert.match(notesFor(n), /does not establish a bound pair/);
  }
});

test("Orthographic pairs preserve measured ratios through roll and exchange depth on a reverse drag", () => {
  for (const [id, ratio, source] of [
    ["castor", 1.648 / 2.089, "2210.16322"],
    ["capella", 8.83 / 11.98, "1505.07461"],
    ["menkalinan", 2.568 / 2.762, "0703634"],
  ]) {
    const n = objects.get(id);
    assert.match(notesFor(n), /radius ratio/);
    assert.ok(referencesFor(n).some(([, url]) => url.includes(source)));
    const { first, second } = n.radiusPair;
    for (const star of [first, second]) {
      assert.ok(!objects.has(star.id));
      assert.ok(new Map(factsFor(n)).get(star.label + " radius").includes("±"));
    }
    const home = homePose(id);
    function proj(yaw, roll) {
      const m = volumeCamera(id, { ...home, yaw: home.yaw + yaw, roll });
      const disks = projectDisks(n, m, 130);
      const a = disks.find(p => p.star === first), b = disks.find(p => p.star === second);
      assert.ok(Math.abs(b.r / a.r - ratio) < 1e-7);
      if (!yaw) {
        for (const p of disks) assert.ok(Math.abs(Math.hypot(p.x,p.y) + p.r - 130) < 1e-6);
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r);
      }
      return disks;
    }
    proj(0, 0); proj(0, Math.PI / 2);
    assert.notEqual(proj(0.78, 0)[0].star, proj(-0.78, 0)[0].star);
  }
});
