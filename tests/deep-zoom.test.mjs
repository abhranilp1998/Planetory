import test from "node:test";
import assert from "node:assert/strict";
import { objects } from "../dist/cosmic-objects.js";
import { Volumes } from "../dist/volumes.js";
import { CosmicScene } from "../dist/cosmic-scene.js";
import { turn } from "../dist/orientation.js";
import { viewVector } from "../dist/orbit-camera.js";

// Exercise the real layout, route, camera and gesture logic without a GPU.
function view(id, w = 390, h = 844) {
  const scene = Object.assign(Object.create(CosmicScene.prototype), {
    w,
    h,
    stage: { querySelector() { return null; }, classList: { toggle() {} }, dataset: {}, style: {} },
    canvas: {},
    glCanvas: {},
    clusters: {},
    volumes: new Volumes(),
    front: { canvas: {}, setTransform() {} },
    subjectTarget: { setAttribute() {} },
    points: new Map(),
    previews: new Map(),
    returnViews: new Map(),
    reduced: { matches: true },
    zoomState() {},
    prepare() {},
    buildPins() {},
    draw() {
      this.zoom = this.goalZoom;
      this.panX = this.goalX;
      this.panY = this.goalY;
      this.x = this.focus.x + this.panX;
      this.y = this.focus.y + this.panY;
      this.width = this.focus.width * this.zoom;
      this.updateOrbits();
      for (const p of this.points.values()) {
        p.px = this.x + (p.x - this.focus.x) * this.zoom;
        p.py = this.y + (p.y - this.focus.y) * this.zoom;
        p.size = p.width * this.zoom;
        p.drawRadius = p.size / 2;
      }
    },
    travel(sign, target) {
      this.set(objects.get(sign > 0 ? target : this.node.parent));
    },
  });
  scene.set(objects.get(id));
  return scene;
}

function samePose(a, b) {
  for (const axis of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
  ]) {
    const x = viewVector(a, axis),
      y = viewVector(b, axis);
    assert.ok(Math.hypot(x.x - y.x, x.y - y.y, x.depth - y.depth) < 0.001);
  }
}

function enter(scene, child, pinch = false) {
  const source = scene.node;
  const { px: x, py: y } = scene.points.get(child);
  for (let i = 0; i < 6 && source === scene.node; i++) {
    scene.changeZoom(1.4, x, y, true, pinch ? { x, y } : undefined);
    scene.draw();
    if (i === 0) assert.equal(scene.node.id, source.id);
  }
  assert.equal(scene.node.id, child);
}

test("wheel enters Earth and a pinch continues to the Moon, then reverses without losing the camera", () => {
  for (const dims of [
    [390, 844],
    [1366, 850],
  ]) {
    const scene = view("sol", ...dims);
    enter(scene, "earth");
    const moon = scene.points.get("moon");
    enter(scene, "moon", true);
    samePose(scene, moon.pose);
    const pose = turn(scene, 0.28, -0.11);
    Object.assign(scene, pose);
    scene.changeZoom(0.5);
    assert.equal(scene.node.id, "earth");
    samePose(scene.points.get("moon").pose, pose);
    scene.changeZoom(0.1);
    assert.equal(scene.node.id, "sol");
  }
});

test("zoom controls open the host star with the same system and orientation", () => {
  for (const id of objects.get("solar-neighborhood").children) {
    const scene = view(id);
    const host = scene.node.starId;
    const planets = scene.node.system.planets;
    const before = new Map(scene.points);
    for (let i = 0; i < 6 && scene.node.id === id; i++) {
      scene.changeZoom(1.38);
      scene.draw();
    }
    assert.equal(scene.node.id, host);
    assert.equal(scene.orbits.length, planets.length);
    samePose(scene, before.get(host).pose);
    for (const planet of planets) {
      const p = scene.points.get(planet.id),
        old = before.get(planet.id);
      samePose(p.pose, old.pose);
      const a = Math.atan2(p.y - scene.focus.y, p.x - scene.focus.x);
      const b = Math.atan2(old.y - scene.focus.y, old.x - scene.focus.x);
      assert.ok(Math.cos(a - b) > 0.99999);
    }
  }
});

test("a displaced label can zoom to a planet while an empty or ambiguous spot only magnifies", () => {
  const scene = view("sol");
  scene.changeZoom(1.5, 10, 10, true, undefined, 0, "saturn");
  scene.draw();
  scene.changeZoom(3, 10, 10);
  assert.equal(scene.node.id, "saturn");
  scene.changeZoom(3, 10, 10);
  scene.changeZoom(2, 10, 10);
  assert.equal(scene.node.id, "saturn");
  assert.equal(scene.goalZoom, 6);
  scene.points = new Map(
    ["titan", "rhea"].map((id, i) => [
      id,
      { px: 20 + i * 20, py: 40, drawRadius: 4, z: 1 },
    ]),
  );
  assert.equal(scene.zoomTarget({ x: 30, y: 40 }), undefined);
});

test("polar charts and full-image inspection retain their independent zoom", () => {
  for (const mode of ["inspecting", "polar"]) {
    const scene = view("sol");
    scene[mode] = true;
    for (let i = 0; i < 6; i++) scene.changeZoom(1.6);
    assert.equal(scene.node.id, "sol");
    assert.equal(scene.goalZoom, 6);
  }
});

test("Zoom buttons reach the Earth and Sun guides and continue on the same body", () => {
  for (const [id,limit] of [["earth",12],["sun",16]]) {
    const scene=view(id);
    const steps = [];
    for(let i=0;i<14;i++){
      scene.changeZoom(1.38);
      scene.draw();
      steps.push(scene.goalZoom);
    }
    assert.equal(scene.node.id,id);
    assert.ok(steps.includes(limit));
    assert.ok(steps.every((z,i) => !i || z > steps[i-1]));
    assert.ok(scene.goalZoom > limit);
    scene.center();
    assert.equal(scene.goalZoom,1);
  }
});

test("Deep Sky paints wheel and pinch updates on each available frame and idles afterwards", t => {
  const target = { addEventListener() {} };
  for (const [name, value] of Object.entries({
    document: { ...target, hidden: false },
    window: target,
    // Deliver each wheel step synchronously to isolate the paint scheduler.
    matchMedia: () => ({ matches: true }),
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  const counts = [];
  for (const hz of [60, 90, 120, 144]) {
    for (const kind of ["wheel", "pinch"]) {
      const scene = view("venus");
      const samples = [];
      Object.assign(scene, {
        tick: 0, clock: 0, reduced: { matches: false }, dragging: kind === "pinch",
        resume() {}, showApproach() {}, draw() { samples.push(this.zoom); },
      });
      scene.stage.addEventListener = target.addEventListener;
      scene.bindGestures();
      const { x, y } = scene.focus;
      for (let i = 1; i <= 12; i++) {
        if (kind === "wheel") scene.wheel.push(-4, { x, y });
        else scene.changeZoom(1.01, x, y, false, { x, y });
        scene.frame(i * 1000 / hz);
      }
      counts.push([hz, kind, samples.length]);
      assert.ok(samples.every((z, i) => z > (samples[i - 1] ?? 1)));
      scene.dragging = false;
      const last = scene.tick;
      scene.frame(last + 10);
      assert.equal(scene.tick, last, "idle render loop stayed at input speed");
      scene.frame(last + 33);
      assert.equal(scene.tick, last + 33);
    }
  }
  assert.deepEqual(counts, counts.map(([hz, kind]) => [hz, kind, 12]));
});

test("manual drag, flight, auto-rotation and replay draw every refresh, with idle throttling", async t => {
  const { Scene } = await import("../dist/scene.js");
  let modal = false;
  const originalDoc = globalThis.document, originalFrame = globalThis.requestAnimationFrame;
  globalThis.document = {hidden:false, querySelector:()=>modal};
  globalThis.requestAnimationFrame = () => 1;
  t.after(()=>{
    if (originalDoc) globalThis.document = originalDoc;
    else delete globalThis.document;
    if (originalFrame) globalThis.requestAnimationFrame = originalFrame;
    else delete globalThis.requestAnimationFrame;
  });
  for (const hz of [60,90,120,144]) {
    const times = Array.from({length:12},(_,i)=>1000*(i+1)/hz);
    for (const mode of [{dragging:true},{flight:{}},{autoOrbit:true},{blast:{playing:true}},
      {goalX:4},{goalZoom:1.5},{touring:true}]) {
      const scene = view("earth");
      let draws = 0;
      Object.assign(scene,{tick:0, clock:0, reduced:{matches:false},
        resume(){}, showApproach(){}, draw(){draws++}},mode);
      const yaw = scene.yaw;
      for (const time of times) scene.frame(time);
      assert.equal(draws,12,JSON.stringify({hz,mode}));
      if (mode.autoOrbit) {
        assert.notEqual(scene.yaw,yaw);
        const stopped = scene.yaw;
        modal = true;
        scene.frame(times.at(-1)+8);
        scene.frame(times.at(-1)+35);
        assert.equal(draws,13);
        assert.equal(scene.yaw,stopped);
        modal = false;
      }
    }
    for (const mode of [{target:1},{targetClose:2},{entry:0},{pan:{x:5,y:0}},
      {pointers:new Set([1]),dragged:true}]) {
      const timesDrawn = [];
      const scene = Object.assign(Object.create(Scene.prototype),{
        w:800,h:600, prevFrame:0,z:0,target:0,entry:1,close:1,targetClose:1,pointers:new Set(),
        reduced:{matches:false},shift:{x:0,y:0},pan:{x:0,y:0},
        paintFrame(now,dt,moving){timesDrawn.push(now);assert.ok(moving)},
      },mode);
      for (const time of times) scene.frame(time);
      assert.deepEqual(timesDrawn,times);
    }
  }
});

test("recenter paints home on the next callback even before the passive interval", t => {
  const original=globalThis.document;
  globalThis.document={hidden:false};
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
  for(const matches of [false,true]) {
    const scene=view("andromeda"), draws=[];
    Object.assign(scene,{tick:100,clock:0,zoom:3.44,goalZoom:3.44,panX:20,
      zoomChanged:false,reduced:{matches},resume(){},showApproach(){},
      draw(){draws.push([this.zoom,this.panX])}});
    scene.volumes.detail={};
    scene.center();
    assert.equal(scene.volumes.detail,null);
    scene.frame(108);
    scene.frame(116);
    assert.deepEqual(draws,[[1,0]]);
  }
});

test("resting galaxies slow passive painting and wake on detail, drag and rotation", t => {
  const original=globalThis.document;
  globalThis.document={hidden:false,querySelector:()=>null};
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
  for(const matches of [false,true]){
    const scene=view("andromeda"), draws=[];
    Object.assign(scene,{tick:0,clock:0,zoomChanged:false,reduced:{matches},
      resume(){},showApproach(){},draw(t){draws.push(t)}});
    for(let i=1;i<=60;i++)scene.frame(i*1000/60);
    assert.equal(draws.length,matches?5:12);
    assert.ok(matches?scene.clock===0:scene.clock>.98);
    scene.volumes.detail={image:{}};
    scene.frame(1008);
    scene.volumes.cancelDetail();
    scene.dragging=true;
    scene.frame(1016);
    scene.dragging=false;
    scene.autoOrbit=true;
    scene.frame(1024);
    assert.deepEqual(draws.slice(-3),[1008,1016,1024]);
  }
});
