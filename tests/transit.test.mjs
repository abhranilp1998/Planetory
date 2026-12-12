import test from "node:test";
import assert from "node:assert/strict";
import { objects } from "../dist/cosmic-objects.js";
import { radiusRatio, blocked } from "../dist/transit.js";
test("transit models use each catalog radius and cover partial crossings", () => {
  let count = 0;
  for (const n of objects.values()) {
    if (!n.body?.letter) continue;
    count++;
    const r = radiusRatio(n.body, objects.get(n.parent).system);
    assert.ok(r > 0 && r < 1);
    assert.equal(blocked(r, 0), r ** 2);
    assert.equal(blocked(r, 1 + r), 0);
    assert.ok(blocked(r, 1) > 0 && blocked(r, 1) < r ** 2);
    let last = Infinity;
    for (let i = 0; i <= 20; i++) {
      const d = 1 - r + (2 * r * i) / 20;
      const f = blocked(r, d);
      assert.equal(blocked(r, -d), f);
      assert.ok(f <= last + 1e-10 && f >= 0);
      last = f;
    }
  }
  assert.equal(count, 74);
  assert.equal(
    Math.round(
      blocked(radiusRatio({ radiusEarth: 1 }, { radius: 1 }), 0) * 1e6,
    ),
    84,
  );
});
