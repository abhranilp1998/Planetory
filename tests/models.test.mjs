import test from "node:test";
import assert from "node:assert/strict";
import { shadeCap, polarNote } from "../dist/polar-surface.js";
import { noise, surfaceLattice } from "../dist/surface-noise.js";
import { readFileSync } from "node:fs";
import { objects, moonIds, asteroidIds } from "../dist/cosmic-objects.js";
import { smallModel } from "../dist/model-view.js";
import { hasVolume } from "../dist/volumes.js";
import { referencesFor, notesFor } from "../dist/object-details.js";
import {
  basis,
  ellipsoid,
  unpackMimas,
  moonRadii,
} from "../dist/moon-geometry.js";
import { Globes } from "../dist/globes.js";
import { modelAsset } from "../dist/model-loading.js";
import { rasterMoon, loadSurface } from "../dist/moon-model.js";
import * as packed from "../dist/mimas-mesh.js";
import { turn, homePose } from "../dist/orientation.js";
import { viewVector } from "../dist/orbit-camera.js";
import { previewOrbits } from "../dist/model-preview.js";
const near = (x, y, eps = 1e-6) =>
  assert.ok(Math.abs(x - y) < eps, x + " vs " + y);
const all = [...objects.values()];
const moons = Object.keys(moonRadii);
const mimas = unpackMimas(packed);
test("Every photographic destination has a geometry renderer. All catalog bodies and stars have a model path", () => {
  const photos = all.filter((n) => n.image);
  assert.equal(photos.length, 49);
  assert.equal(photos.filter(smallModel).length, 20);
  assert.equal(photos.filter(hasVolume).length, 29);
  for (const n of all) {
    if (!n.children?.length)
      assert.ok(
        n.starType ||
          n.body ||
          n.cluster ||
          n.scaleFactor ||
          smallModel(n) ||
          hasVolume(n),
        n.id,
      );
    if (n.image) {
      assert.notEqual(smallModel(n), hasVolume(n), n.id);
      assert.ok(notesFor(n).length > 1, n.id);
      assert.ok(
        referencesFor(n).some(([, source]) => source === n.imageSource),
        n.id,
      );
    }
  }
  for (const id of [...moonIds, ...asteroidIds])
    assert.ok(objects.get(id).body || smallModel(objects.get(id)), id);
  assert.equal(all.filter((n) => n.body && !n.satellite).length, 82);
  assert.equal(all.filter((n) => n.starType).length, 123);
});
test("Every moon texture and small solar map ships in a browser-ready local asset", () => {
  const read = (key) =>
    readFileSync(
      new URL("../dist/assets/models/" + key + ".webp", import.meta.url),
    );
  assert.equal(moons.length, 12);
  for (const n of all.filter((n) => n.body && !n.body.letter))
    assert.ok(read(n.id + "-small").length < 16000, n.id);
  for (const id of [...moons, "mimas-normal"]) {
    const img = read(id);
    assert.equal(img.subarray(8, 12).toString(), "WEBP");
    assert.ok(img.length < 1024 * 1024);
    if (id !== "mimas-normal") {
      assert.ok(read(id + "-small").length < 16000);
      assert.ok(
        referencesFor(objects.get(id)).some(([, url]) =>
          url.endsWith("/" + id + "-3d-model/"),
        ),
        id,
      );
    }
  }
});
test("Dimension metadata cannot swap the active texture before decoding finishes", async () => {
  let release;
  const wait = new Promise((done) => {
    release = done;
  });
  const image = {
    naturalWidth: 2048,
    naturalHeight: 1024,
    complete: false,
    decode: () => wait,
  };
  const map = loadSurface("triton", image);
  assert.equal(map.image, null);
  assert.equal(map.state, "loading");
  image.complete = true;
  image.onload();
  assert.equal(map.image, null);
  release();
  assert.equal(await map.ready, image);
  assert.equal(map.state, "ready");
  assert.equal(map.image.src, "./assets/models/triton.webp");
  const failed = {};
  const broken = loadSurface("io", failed);
  failed.onerror();
  assert.equal(await broken.ready, null);
  assert.equal(broken.image, null);
  assert.equal(broken.state, "unavailable");
});
test("An explicit retry bypasses failed URLs and shares each in-flight attempt", async () => {
  const paths = [];
  let settle;
  const mesh = { faceCount: 8 };
  const asset = modelAsset("./mesh.js?v=atlas", (path) => {
    paths.push(path);
    return new Promise((resolve) => {
      settle = resolve;
    });
  });
  assert.equal(asset.retry(), asset.ready);
  settle(null);
  assert.equal(await asset.ready, null);
  assert.equal(asset.state, "unavailable");
  const first = asset.retry();
  assert.equal(first, asset.retry());
  assert.equal(asset.state, "loading");
  settle(null);
  assert.equal(await first, null);
  const second = asset.retry();
  settle(mesh);
  assert.equal(await second, mesh);
  assert.equal(asset.retry(), second);
  assert.equal(asset.state, "ready");
  assert.equal(asset.value, mesh);
  assert.equal(paths.length, 3);
  assert.equal(paths[0], "./mesh.js?v=atlas");
  for (const path of paths.slice(1))
    assert.match(path, /[?]v=atlas&retry=[\d-]+$/);
  assert.notEqual(paths[1], paths[2]);
});
test("A stalled asset times out and any late result stays out of the new attempt", async () => {
  const attempts = [];
  const asset = modelAsset(
    "./first.js",
    (url, signal) =>
      new Promise((resolve) => attempts.push({ resolve, signal })),
    30,
  );
  assert.equal(await asset.ready, null);
  assert.equal(asset.state, "unavailable");
  assert.equal(attempts[0].signal.aborted, true);
  const fresh = asset.retry();
  assert.equal(asset.retrying, true);
  attempts[0].resolve("Stale");
  await Promise.resolve();
  assert.equal(asset.state, "loading");
  assert.equal(asset.value, null);
  attempts[1].resolve("Fresh");
  assert.equal(await fresh, "Fresh");
  assert.equal(asset.value, "Fresh");
  assert.equal(asset.retrying, false);
});
test("NASA Mimas topology and JPL triaxial ellipsoids have indexed, normalized vertices and complete UVs", () => {
  assert.equal(mimas.vertex.length, 5559 * 8);
  assert.equal(mimas.index.length, 10930 * 3);
  for (const id of moons) {
    const { vertex: v, index: idx } = id === "mimas" ? mimas : ellipsoid(id);
    const [a, b, c] = moonRadii[id];
    assert.ok(idx.every((i) => i < v.length / 8));
    assert.ok(v.every(Number.isFinite));
    for (let i = 0; i < v.length; i += 8) {
      if (id !== "mimas")
        near(Math.hypot((v[i] * a) / b, (v[i + 1] * a) / c, v[i + 2]), 1);
      near(
        Math.hypot(v[i + 3], v[i + 4], v[i + 5]),
        1,
        id === "mimas" ? 0.008 : 1e-6,
      );
      assert.ok(
        v[i + 6] >= 0 && v[i + 6] <= 1 && v[i + 7] >= 0 && v[i + 7] <= 1,
      );
    }
  }
});
test("Surface vertices move in the same directions as an orbit through yaw, tilt, and roll", () => {
  for (const id of moons) {
    let pose = homePose(id);
    for (const [dx, dy] of [
      [0, 0],
      [0.31, 1.22],
      [-1.4, 1.71],
      [2.23, -0.71],
    ]) {
      pose = turn(pose, dx, dy);
      const v = basis(pose);
      const x = 0.21,
        y = -0.78,
        z = 0.47;
      const p = viewVector(pose, { x, y: -z, z: y });
      for (const [i, expected] of [p.x, -p.y, p.depth].entries()) {
        near(v[i * 3] * x + v[i * 3 + 1] * y + v[i * 3 + 2] * z, expected);
      }
    }
  }
});
test("Depth-buffer fallback occludes the back surface, rotates every moon and preserves the supplied polar colours", () => {
  const tex = {
    width: 128,
    height: 64,
    data: new Uint8ClampedArray(128 * 64 * 4),
  };
  for (let i = 0; i < 128 * 64; i++)
    tex.data.set(
      [i % 128 < 64 ? 225 : 10, 29 + Math.floor(i / 128) * 3, 9, 255],
      4 * i,
    );
  for (const id of moons) {
    const mesh = id === "mimas" ? mimas : ellipsoid(id, 48);
    const draw = (pose) =>
      rasterMoon(
        mesh,
        basis(pose),
        tex,
        id,
        72,
        new Uint8ClampedArray(72 * 72 * 4),
      );
    const initial = homePose(id),
      a = draw(initial),
      b = draw(turn(initial, 1.83, 0.97));
    const opaque = a.filter((n, i) => i % 4 === 3 && n > 0).length;
    assert.ok(opaque > 2900 && opaque < 4100, id + " " + opaque);
    assert.ok(
      a.some((v, i) => v !== b[i]),
      id,
    );
    const center = 4 * (36 * 72 + 36);
    if (id === "miranda") {
      const north = draw({ lat: Math.PI / 2, roll: 0, yaw: 0 });
      assert.ok(north[center + 2] < north[center + 1]);
      assert.ok(a[center + 2] < a[center + 1]);
    }
    if (id === "europa") {
      const red = (yaw) => draw({ lat: 0, roll: 0, yaw })[center];
      assert.ok(red(-Math.PI / 2) > red(Math.PI / 2) * 5);
    }
  }
});
test("Small system cards sort all hosts and planets by depth and change their projection on turn", () => {
  const systems = all.filter((n) => n.system);
  assert.equal(systems.length, 15);
  for (const { system } of systems) {
    const a = previewOrbits(system, 1789700000000),
      b = previewOrbits(system, a.epoch, turn(a.pose, 1.77, -0.93));
    assert.equal(a.bodies.length, system.planets.length + 1);
    assert.ok(a.bodies.every((p, i) => !i || p.depth >= a.bodies[i - 1].depth));
    assert.ok(
      a.tracks.every((p, i) => p.depth !== b.tracks[i].depth),
      system.id,
    );
  }
});

test("Every mapped moon keeps the same projection in a shifted rectangular crop", () => {
  const tex = { width: 64, height: 32, data: new Uint8ClampedArray(64 * 32 * 4) };
  for (let i = 0; i < tex.data.length; i++) tex.data[i] = (i * 17) & 255;
  const width = 86, height = 52, x = 91, y = 51;
  const area = { u: x / 128 - 1, v: 1 - y / 128, du: width / 128, dv: height / 128, height };
  for (const id of moons) {
    const mesh = id === "mimas" ? mimas : ellipsoid(id);
    const m = basis(turn(homePose(id), 0.79, -0.45));
    const full = rasterMoon(mesh, m, tex, id, 256, new Uint8ClampedArray(256 * 256 * 4));
    const crop = rasterMoon(mesh, m, tex, id, width, new Uint8ClampedArray(width * height * 4), 1, area);
    let difference = 0;
    for (let row = 0; row < height; row++) {
      const offset = ((y + row) * 256 + x) * 4;
      for (let col = 0; col < width * 4; col++)
        difference += Math.abs(crop[row * width * 4 + col] - full[offset + col]);
    }
    assert.ok(difference / crop.length < 0.05, id + " crop shifted");
    assert.ok(crop.every((v, i) => i % 4 !== 3 || v === 255), id + " holes");
  }
});

test("Moon surface filtering blends four texels and wraps longitude across the seam", () => {
  const tex = {
    width: 2,
    height: 2,
    data: new Uint8ClampedArray([0,0,0,255, 80,0,0,255, 120,0,0,255, 200,0,0,255]),
  };
  const camera = basis({ lat: 0, yaw: 0, roll: 0 });
  for (const [u, v, expected] of [[0.5,0.5,100], [1,0.5,100], [0,0,40], [0.75,1,200]]) {
    const mesh = {
      vertex: [-1, -1, 0, 0, 0, 1, u, v,
               1, -1, 0, 0, 0, 1, u, v,
               0, 1, 0, 0, 0, 1, u, v],
      index: [0, 1, 2],
    };
    const out = rasterMoon(mesh, camera, tex, "io", 3, new Uint8ClampedArray(36),
      1 / (.093 + 1.08 * (.68 / Math.hypot(.61, .49, .68)) ** .59));
    assert.equal(out[16], expected);
  }
});

test("Mimas tangent shading follows camera orientation and is independent of triangle winding", () => {
  const texture = {width: 1, height: 1, data: [110,110,110,255]};
  const relief = {width: 2, height: 1, data: [218,128,218,255,218,128,218,255]};
  const mesh = {
    vertex: [-1,-1,0, 0,0,1, 0,1,
              1,-1,0, 0,0,1, 1,1,
              0, 1,0, 0,0,1, .5,0],
    index: [0,1,2],
  };
  const sample = roll => rasterMoon(mesh, basis({lat:0, yaw:0, roll}), texture, "mimas",
    3, new Uint8ClampedArray(36), 1, {}, relief)[16];
  const east = sample(0), west = sample(Math.PI);
  assert.ok(west > east + 50);
  mesh.index.reverse();
  assert.equal(sample(0),east);
  assert.equal(sample(Math.PI),west);
});

test("Solar System and exoplanet renderers wait for decoded surfaces and essential rings", async () => {
  const requests = new Map();
  let frames = 0;
  class Photo {
    set src(url) {
      requests.set(url, this);
    }
  }
  class Canvas {
    constructor() {
      this.ctx = {
        createImageData: (width, height) => ({
          width,
          height,
          data: new Uint8ClampedArray(4 * width * height),
        }),
        getImageData: (x, y, w, h) => this.ctx.createImageData(w, h),
        drawImage() {},
        clearRect() {},
        fillRect() {},
        putImageData() {},
      };
    }
    getContext(kind) {
      return kind === "2d" ? this.ctx : null;
    }
    addEventListener() {}
  }
  const output = {
    globalAlpha: 1,
    save() {},
    restore() {},
    drawImage() {
      frames++;
    },
  };
  const globals = {
    Image: Photo,
    HTMLCanvasElement: Canvas,
    document: { createElement: () => new Canvas() },
  };
  const original = Object.fromEntries(
    Object.keys(globals).map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  Object.assign(globalThis, globals);
  const file = (url) =>
    readFileSync(new URL("../dist/" + url.split("?")[0], import.meta.url));
  const decode = async (url) => {
    const img = requests.get(url);
    assert.ok(img, url);
    assert.equal(file(url).subarray(8, 12).toString(), "WEBP", url);
    Object.assign(img, {
      width: 16,
      height: 8,
      naturalWidth: 16,
      naturalHeight: 8,
      complete: true,
    });
    await img.onload();
  };
  try {
    const engine = new Globes(new Canvas());
    const paint = (body, size = 70, force = true) =>
      engine.render(output, body, 90, 90, size, 0.28, 0.58, 1, 0.12, force);
    const solar = all
      .filter((n) => n.body && !n.body.letter)
      .map((n) => n.body);
    assert.equal(solar.length, 9);
    for (const body of solar) {
      const before = frames;
      const { id } = body;
      assert.equal(paint(body), "loading", id);
      assert.equal(frames, before, id);
      await decode("./assets/models/" + id + "-small.webp");
      if (id === "saturn") {
        assert.equal(
          paint(body),
          "loading",
          "The ringless frame must stay hidden",
        );
        assert.equal(frames, before);
        await decode("./assets/textures/saturn-ring.webp");
      }
      assert.equal(paint(body), "ready", id);
      assert.equal(engine.detailStatus(body), "loading", id+" preview is not HD");
      const full = "./assets/textures/" + id + ".webp";
      if (id === "neptune") {
        requests.get(full).onerror();
        await Promise.resolve();
        assert.equal(engine.detailStatus(body), "unavailable");
        assert.equal(paint(body), "ready", "Keep the preview interactive");
        assert.equal(frames, before + 2);
        engine.retry(body, true);
        assert.equal(engine.detailStatus(body), "loading");
        assert.equal(paint(body), "ready", "Keep the preview during retry");
        const retry = [...requests.keys()].filter((url) =>
          url.includes("?retry="),
        );
        assert.equal(retry.length, 1, "Only retry the failing HD texture");
        assert.ok(retry[0].startsWith(full + "?retry="));
        await decode(retry[0]);
        assert.equal(engine.detailStatus(body), "ready");
        continue;
      }
      await decode(full);
      if (id === "earth") {
        await decode("./assets/textures/earth-clouds.webp");
        await decode("./assets/textures/earth-night.webp");
      }
      assert.equal(paint(body), "ready");
      assert.equal(frames, before + 2, id);
    }
    for (const body of all.filter((n) => n.body?.letter).map((n) => n.body)) {
      const before = frames;
      assert.equal(paint(body, 8, false), "ready", body.id);
      assert.equal(frames, before + 1, body.id);
    }
  } finally {
    for (const [key, descriptor] of Object.entries(original))
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
  }
});


test("Polar illustrations preserve the observed southern terrain and remain labelled", () => {
  const w = 240, h = 120;
  for (const id of ["miranda", "triton"]) {
    const edge = id === "miranda" ? 69 : 31;
    const raw = new Uint8ClampedArray(w*h*4);
    for(let i=0;i<w*h;i++){
      const value=i<edge*w?128:50+(i%44);
      raw.set([value,value,value,255],i*4);
    }
    const a=raw.slice(), b=raw.slice();
    shadeCap(id,a,w,h);
    shadeCap(id,b,w,h);
    assert.deepEqual(a,b);
    const measured=4*w*(edge+3);
    assert.deepEqual(a.subarray(measured),raw.subarray(measured));
    assert.notDeepEqual(a.subarray(0,w*edge),raw.subarray(0,w*edge));
    assert.match(polarNote(id), /illustrative/);
    assert.ok(homePose(id).lat < -.75);
  }
  assert.equal(polarNote("io"),"");
});

test("WebGL stellar cells match the CPU field across all wrapped slice edges", () => {
  const map=surfaceLattice();
  assert.equal(map.length,33*33*32);
  for(let z=0;z<32;z++)
    for(let y=0;y<=32;y++)
      for(let x=0;x<=32;x++){
        const offset=33*(33*z+y)+x;
        assert.ok(Math.abs(map[offset]/255-noise(x,y,z))<=.5/255);
      }
});

test("A late uncancellable download restores detail when no retry has superseded it", async () => {
  let complete;
  const asset = modelAsset("./late.js", () => new Promise(resolve => { complete = resolve; }), 20);
  assert.equal(await asset.ready, null);
  assert.equal(asset.state, "unavailable");
  const mesh = { samples: 42000 };
  complete(mesh);
  await Promise.resolve();
  assert.equal(asset.state, "ready");
  assert.equal(await asset.ready, mesh);
  assert.equal(asset.value, mesh);
  assert.equal(await asset.retry(), mesh);
});
