import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Scene, localSystem } from "../dist/scene.js";
import { objects } from "../dist/cosmic-objects.js";
import { turn, homePose } from "../dist/orientation.js";
import { satelliteTracks, viewVector } from "../dist/orbit-camera.js";
import { zoomTarget, approachGeometry } from "../dist/explorer-zoom.js";

const epoch = Date.UTC(2026, 11, 15);
function explorer(width) {
  const scene = Object.assign(Object.create(Scene.prototype), {
    w: width,
    h: 510,
    system: localSystem,
    target: 0,
    centers: [],
    simulation: { now: () => epoch },
    reduced: { matches: true },
    body: localSystem.planets[2],
    ...homePose("earth"),
    onZoom(amount, id) {
      assert.equal(amount, 0);
      const body =
        localSystem.planets.find((p) => p.id === id) ?? objects.get(id);
      this.setView(localSystem, body, false, false);
    },
  });
  scene.centerLens();
  return scene;
}
function comparePose(a, b) {
  for (const axis of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
  ]) {
    const p = viewVector(a, axis),
      q = viewVector(b, axis);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.depth - q.depth) < 1e-6);
  }
}
function zoomAt(scene, id, x = 250, y = 150, r = 9) {
  scene.centers = [{ id, x, y, r, area: 20, order: 3 }];
  for (let i = 0; i < 2; i++) {
    scene.zoom(-0.32, { x, y });
    scene.close = scene.targetClose;
  }
  assert.equal(scene.body.id, id);
  assert.equal(scene.target, 0);
}
test("Explorer wheel enters every planet and the Sun, retaining the rotated system frame", () => {
  for (const width of [402, 1280]) {
    for (const { id } of [...localSystem.planets, objects.get("sun")]) {
      const scene = explorer(width);
      scene.setView(localSystem, scene.body, true, false);
      const start = (scene.mapPose = turn(scene.mapPose, 0.86, -0.28));
      zoomAt(scene, id);
      assert.ok(scene.mapExit.scale > 1);
      scene.alignSystem();
      comparePose(scene.mapPose, start);
    }
  }
});
test("Explorer can enter each modeled satellite and return to its parent", () => {
  const visited = new Set();
  for (const body of localSystem.planets) {
    const pose = turn(homePose(body.id), -0.45, 0.16);
    const tracks = satelliteTracks(
      body.id,
      pose,
      { x: 180, y: 160, r: 67 },
      epoch,
    );
    for (const moon of tracks) {
      const scene = Object.assign(explorer(390), pose, { body, tracks });
      zoomAt(scene, moon.id, moon.x, moon.y, moon.radius);
      comparePose(scene, moon.pose);
      scene.zoom(0.2);
      assert.equal(scene.body.id, body.id);
      comparePose(scene, pose);
      visited.add(moon.id);
    }
  }
  assert.equal(visited.size, 15);
});
test("Explorer zoom follows the visible disk and never jumps from empty space at the limit", () => {
  const anchor = { x: 90, y: 90 };
  const points = [
    { id: "sun", x: 90, y: 90, r: 20, order: 2, area: 20 },
    { id: "mercury", x: 91, y: 92, r: 5, order: 3, area: 20 },
  ];
  assert.equal(zoomTarget(points, anchor, "", true, 1.7).id, "mercury");
  assert.equal(zoomTarget(points, { x: 200, y: 220 }, "", true, 6), null);
  const scene = explorer(402);
  scene.setView(localSystem, scene.body, true, false);
  scene.centers = points;
  scene.zoom(-3, { x: 200, y: 220 });
  assert.equal(scene.target, 1);
  assert.equal(scene.targetClose, 6);
  const a = { x: 10, y: 0, r: 4 },
    b = { x: 60, y: 20, r: 100 };
  assert.deepEqual(approachGeometry(a, b, 0.5), { x: 35, y: 10, r: 20 });
});
test("Transparent planet and stellar pixels never send undimmed RGB to a premultiplied canvas", () => {
  for (const file of ["globes", "stellar-disc"]) {
    const source = readFileSync(
      new URL("../dist/" + file + ".js", import.meta.url),
      "utf8",
    );
    assert.match(source, /premultipliedAlpha:\s*true/);
    if (file === "globes") {
      assert.match(source, /return vec4\(clamp\(color,0\.,1\.\)\*a,a\)/);
      assert.match(source, /gl_FragColor=composite\(air,haze\)/);
      assert.doesNotMatch(source, /gl_FragColor\s*=\s*(?!composite\()/);
    } else assert.match(source, /gl_FragColor=vec4\(limb\*coverage,coverage\)/);
  }
});
