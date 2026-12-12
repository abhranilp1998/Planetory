import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { homePose, turn } from "../dist/orientation.js";
import { Rocks, isRock, rockNote, rockSource } from "../dist/rocks.js";
import { satellites, asteroids } from "../dist/small-bodies.js";
import { belt } from "../dist/small-encounters.js";

const catalog = [...satellites, ...asteroids];
const selected = catalog.filter(isRock);
const dimensions = new Map([
  ["ida", [59.8, 25.4, 18.6]],
  ["mathilde", [66, 48, 46]],
  ["gaspra", [18.2, 10.5, 8.9]],
]);
const digest = (data) => createHash("sha256").update(data).digest("hex");
function silhouette(frame) {
  const alpha = new Uint8Array(frame.z.length);
  for (let i = 0; i < alpha.length; i++) alpha[i] = frame.pixels[4 * i + 3];
  return digest(alpha);
}
test("Only irregular catalog bodies and numbered asteroids use the rock renderer", () => {
  assert.deepEqual(selected.map((o) => o.id).sort(), [
    "bennu",
    "deimos",
    "eros",
    "gaspra",
    "ida",
    "mathilde",
    "phobos",
    "vesta",
  ]);
  for (const name of [
    "Moon",
    "Io",
    "Titan",
    "Mars",
    "Sun",
    "Saturn",
    "constructor",
    "__proto__",
  ]) {
    assert.equal(isRock({ name }), false);
  }
  assert.equal(isRock({ id: "Phobos" }), true);
  assert.equal(isRock({ number: 0 }), false);
  assert.equal(isRock(null), false);
  for (const asteroid of asteroids) {
    assert.deepEqual(
      rockSource(asteroid),
      rockSource({ number: asteroid.number }),
    );
    assert.deepEqual(rockSource(asteroid), rockSource({ name: asteroid.name }));
  }
});

test("Seven real shape products load locally and preserve distinct silhouettes and measured surface coverage", async () => {
  const names = [
    "eros",
    "vesta",
    "phobos",
    "deimos",
    "bennu",
    "ceres",
    "lutetia",
  ];
  const unique = new Set();
  for (const id of names) {
    const engine = new Rocks(),
      obj = { id };
    await engine.prepare(obj);
    const pose = homePose(id);
    const frame = engine.render(obj, pose, 0, 320);
    const model = engine.cache.values().next().value;
    assert.equal(model.count, 24578, id);
    assert.equal(model.faces.length, 49152 * 3, id);
    assert.ok(model.p.every(Number.isFinite), id);
    const lunar = id === "phobos" || id === "deimos";
    assert.equal(
      model.tone.some((x) => Math.abs(1 - x) > 0.02),
      lunar,
      id,
    );
    assert.match(rockNote(obj), lunar ? /Ernst/ : /NASA PDS/);
    assert.match(
      rockSource(obj)[1],
      /^https:\/\/(?:sbmt\.jhuapl\.edu|sbn\.psi\.edu)\//,
    );
    const original = silhouette(frame);
    unique.add(original);
    const angles = turn(pose, 1.1, 0.76);
    assert.notEqual(
      original,
      silhouette(engine.render(obj, angles, 0, 320)),
      id,
    );
    const restored = engine.render(obj, pose, 0, 320);
    assert.equal(silhouette(restored), original, id);
  }
  assert.equal(unique.size, names.length);
});

test("Reconstructed mission targets retain all three published proportions and disclose the approximation", () => {
  for (const [id, axes] of dimensions) {
    const engine = new Rocks();
    engine.render({ id }, homePose(id), 0, 320);
    const model = engine.cache.values().next().value;
    const measured = axes.map((_, i) => {
      const values = model.p.filter((_, k) => k % 3 === i);
      return Math.max(...values) - Math.min(...values);
    });
    for (let i = 0; i < 3; i++) {
      assert.ok(
        Math.abs(measured[i] / measured[0] - axes[i] / axes[0]) < 1e-6,
        id,
      );
    }
    assert.match(rockNote({ id }), /Approximate/);
    assert.ok(rockNote({ id }).includes(axes.join(" × ")));
  }
});

test("A camera drag changes the actual 3D outline of every one of the 480 belt previews", async () => {
  assert.equal(belt.length, 480);
  const engine = new Rocks();
  const pose = homePose("rock"),
    moved = turn(pose, 0.83, -0.86);
  const unique = new Set(),
    sources = [0, 0, 0];
  for (const body of belt) {
    assert.ok(isRock(body));
    await engine.prepare(body);
    const thumbnail = engine.render(body, pose, 0, 64);
    const first = silhouette(thumbnail);
    assert.ok(thumbnail.z.some((x) => x > 0));
    assert.ok(thumbnail.z.some((x) => x === -Infinity));
    assert.notEqual(
      first,
      silhouette(engine.render(body, moved, 0, 64)),
      body.name,
    );
    unique.add(first);
    const note = rockNote(body);
    sources[note.includes("PDS") ? 0 : note.includes("Approximate") ? 1 : 2]++;
  }
  assert.equal(unique.size, 480);
  assert.deepEqual(sources, [3, 3, 474]);
  assert.ok(engine.cache.size <= 12);
});

test("Thumbnail collection reuses its six bitmaps, updates each after drag and leaves room for detail", async () => {
  let writes = 0,
    bitmaps = 0;
  const engine = new Rocks(() => {
    bitmaps++;
    return {
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => writes++,
      }),
    };
  });
  const ctx = { drawImage() {} };
  await Promise.all(asteroids.map((obj) => engine.prepare(obj)));
  const pose = homePose("eros");
  const draw = (angle) =>
    asteroids.forEach((obj) => engine.draw(ctx, obj, 112, 117, 38, angle, 0));
  draw(pose);
  assert.equal(writes, 6);
  draw(pose);
  assert.equal(writes, 6);
  draw(turn(pose, 0.4, 0.3));
  assert.equal(writes, 12);
  assert.equal(bitmaps, 6);
  engine.draw(ctx, asteroids[0], 300, 300, 243, pose, 0);
  draw(turn(pose, 0.4, 0.3));
  assert.equal(writes, 13);
  assert.equal(bitmaps, 7);
});
