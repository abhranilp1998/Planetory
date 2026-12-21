import test from "node:test";
import assert from "node:assert/strict";
import { activeShowers, METEOR_SHOWERS } from "../dist/astronomy.js";
import { figures } from "../dist/constellation-data.js";
import { drawTrails, radiantPlane, showerFinder, trailAt } from "../dist/explorer-sky.js";
import { createMeteorRenderer } from "../dist/meteor-model.js";

// Class I, American Meteor Society 2026 table. Check conversion from
// sexagesimal right ascension independently of the catalog decimal values.
const guide = [
  ["QUA", "15:20", 49.7, 40.4, 120], ["LYR", "18:08", 33.3, 46.6, 18],
  ["ETA", "22:28", -1.4, 65.4, 60], ["SDA", "22:40", -16.4, 40.4, 25],
  ["PER", "03:17", 58.1, 58.8, 100], ["ORI", "06:25", 15.8, 65.5, 20],
  ["LEO", "10:16", 21.8, 69.7, 15], ["GEM", "07:33", 32.4, 33.8, 120],
  ["URS", "14:38", 75.3, 33.1, 10],
];

test("AMS shower values, inclusive UTC windows and the December rollover", () => {
  assert.equal(METEOR_SHOWERS.length, guide.length);
  for (const [code, hhmm, dec, speed, rate] of guide) {
    const shower = METEOR_SHOWERS.find(s => s.code === code);
    const [hh, mm] = hhmm.split(":").map(Number);
    assert.deepEqual([shower.ra, shower.dec, shower.speedKmS, shower.zhr],
      [15 * hh + mm / 4, dec, speed, rate]);
    const date = ([m, d]) => Date.UTC(code==="QUA" && m===12 ? 2025 : 2026, m - 1, d);
    const active = time => activeShowers(time).includes(shower);
    assert.ok(active(date([shower.month, shower.day])));
    assert.ok(active(date(shower.start)) && active(date(shower.end) + 86399999));
    assert.ok(!active(date(shower.start) - 1) && !active(date(shower.end) + 86400000));
  }
  assert.equal(activeShowers(Date.UTC(2027, 0, 1))[0].code, "QUA");
});

test("each peak has a distinct tangent plane, including both Aquarius radiants", () => {
  const offsets = new Set();
  for (const s of METEOR_SHOWERS) {
    const pattern = figures.filter(([code]) => code === s.pattern);
    assert.ok(pattern.length > 0, s.code);
    assert.ok(radiantPlane(s, s.ra + 1, s.dec).x < 0);
    assert.ok(radiantPlane(s, s.ra, s.dec + 1).y < 0);
    assert.equal(radiantPlane(s, s.ra + 180, -s.dec), null);
    const origin = radiantPlane(s, s.ra, s.dec);
    assert.ok(Math.hypot(origin.x, origin.y) < 1e-12);
    const points = pattern.map(([, , a, d]) => radiantPlane(s, a, d));
    assert.ok(points.every(p => Number.isFinite(p.x + p.y)));
    offsets.add(JSON.stringify(points));
  }
  assert.equal(offsets.size, 9);
});

function sceneFor(shower) {
  const gradient = { addColorStop() {} };
  return {
    ctx: new Proxy({}, { get: () => () => gradient }),
    shower, simulation: { rate: 0 }, reduced: { matches: false },
    w: 320, h: 365, shift: { x: 0, y: 0 }, yaw: .3, lat: .4, roll: 0,
    close: 1, nextMeteor: 5000, sequence: 0, events: [], meteors: [],
  };
}

test("pause opens a selectable sample, roll moves stars and trails together, resume preserves the sample", () => {
  for (const shower of METEOR_SHOWERS) {
    const scene = sceneFor(shower);
    const frame = time => drawTrails(scene, time, 0, Date.UTC(2026, 0, 1));
    frame(0);
    const origin = showerFinder(scene);
    assert.ok(origin.y >= 68 && origin.x + 154 <= scene.w);
    const trail = scene.trails[0];
    const dx = trail.x - origin.x, dy = trail.y - origin.y;
    const selected = trailAt(scene.trails, trail, 4);
    assert.equal(selected.shower, shower);
    frame(0);
    assert.equal(scene.events.length, 1);
    assert.equal(scene.trails[0].x, trail.x);
    scene.roll = Math.PI / 2;
    frame(0);
    const rotated = showerFinder(scene);
    assert.ok(Math.abs(scene.trails[0].x - rotated.x - dy) < 1e-6);
    assert.ok(Math.abs(scene.trails[0].y - rotated.y + dx) < 1e-6);
    scene.simulation.rate = 1;
    frame(17);
    assert.equal(scene.trails[0].event, selected);
    frame(2800);
    assert.equal(scene.events.length, 2);
    const { x, y, tailX, tailY } = scene.trails[0];
    assert.ok((x - rotated.x) * (tailX - rotated.x) + (y - rotated.y) * (tailY - rotated.y) > 0);
  }
});

test("faster illustrated flows light more of the far wake with identical seed and camera", () => {
  function lit(speedKmS) {
    const bytes = new Uint8ClampedArray(400 * 200 * 4);
    createMeteorRenderer({ number: 42, epoch: 33, shower: { speedKmS }, dx: 1, dy: 0 })(
      bytes, 400, 200, 0);
    let total = 0;
    for (let i = 0; i < bytes.length; i += 4)
      if ((i / 4) % 400 < 135 && bytes[i] > 32) total++;
    return total;
  }
  const slow = lit(33.8), fast = lit(69.7);
  assert.ok(slow > 1000 && fast > 1.5 * slow, [slow, fast]);
});

test("IMO 2027 peak days, inclusive windows, rollover and annual fallback", async () => {
  const {showerCalendar} = await import("../dist/astronomy.js");
  const year = showerCalendar(Date.UTC(2027,0,1));
  assert.deepEqual(year.map(s=>s.day),[4,23,6,31,13,22,18,14,23]);
  assert.equal(showerCalendar(Date.UTC(2028,0,1)),METEOR_SHOWERS);
  const quad=year.find(s=>s.code==="QUA");
  assert.ok(showerCalendar(Date.UTC(2026,11,1)).includes(quad));
  assert.ok(!activeShowers(Date.UTC(2026,11,26)).some(s=>s.code==="QUA"));
  assert.ok(activeShowers(Date.UTC(2026,11,28)).includes(quad));
  assert.equal(activeShowers(Date.UTC(2027,11,26)).find(s=>s.code==="QUA"),METEOR_SHOWERS[0]);
  assert.equal(showerCalendar(Date.UTC(2027,11,1)).filter(s=>s.peakYear).length,8);
  assert.equal(showerCalendar(Date.UTC(2026,11,1)).filter(s=>s.peakYear).length,1);
  for (const s of year) {
    const stamp = ([m,d])=>Date.UTC(s.code==="QUA" && m===12 ? 2026 : 2027,m-1,d);
    const active = t=>activeShowers(t).includes(s);
    assert.ok(active(stamp([s.month,s.day])));
    assert.ok(active(stamp(s.start)) && active(stamp(s.end)+86399999));
    assert.ok(!active(stamp(s.start)-1) && !active(stamp(s.end)+86400000));
  }
});
