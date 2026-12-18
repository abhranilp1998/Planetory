import assert from "node:assert/strict";
import test from "node:test";
import { wheelMotion, wheelPixels, fineWheel, approach } from "../dist/wheel.js";

test("wheel units, fractional trackpad travel and browser shortcuts", () => {
  const delta = (args) => wheelPixels({ deltaY: -2, ...args }, 780);
  assert.equal(delta({deltaMode: 0, deltaY: 0.125}), 0.125);
  assert.equal(delta({deltaMode: 1}), -32);
  assert.equal(delta({deltaMode: 2}), -1560);
  assert.equal(delta({deltaX: 70, deltaY: -1}), 0);
  for (const key of ["defaultPrevented", "ctrlKey", "metaKey", "shiftKey"])
    assert.equal(delta({[key]: true}), 0);
  assert.equal(delta({deltaY: Infinity}), 0);
});

function animate(t, apply, options) {
  const frames = new Map(), media = {matches:false};
  let time = 0, id = 0;
  const defaults = {
    document: { hidden: false },
    performance: { now: () => time },
    matchMedia: () => media,
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); },
  };
  for (const [key, value] of Object.entries(defaults)) {
    const desc = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable:true});
    t.after(() => {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    });
  }
  const move = wheelMotion(apply, options);
  const tick = ms => {
    time += ms;
    for (const [key, fn] of [...frames]) {
      frames.delete(key);
      fn(time);
    }
    assert.ok(frames.size <= 1);
  };
  return {move, tick, frames, media};
}

test("wheel distance is refresh-independent, bounded and exactly settled", t => {
  let values = [];
  const {move,tick,frames} = animate(t, v => values.push(v));
  for (const hz of [30,60,90,120,144]) {
    values = [];
    move.push(120);
    tick(0);
    for (let i = 0; i < hz; i++) tick(1000/hz);
    assert.equal(frames.size,0);
    assert.ok(values.length >= 4 && values.length <= Math.ceil(0.14 * hz)+1);
    assert.ok(values.every((v,i) => v > 0 && (!i || v <= values[i-1])));
    assert.ok(Math.abs(values.reduce((a,b)=>a+b,0)-120) < 1e-9);
  }
});

test("a burst preserves distance, a reversal discards inertia, a route change stops work", t => {
  let distance = 0, target;
  const {move,tick,frames,media} = animate(t, (d,m) => {
    distance += d;
    target = m;
    if (m === "exit") move.cancel();
  });
  for (let i=0;i<10;i++) move.push(0.6,i);
  assert.equal(frames.size,1);
  tick(14);
  assert.equal(target,9);
  move.flush();
  assert.ok(Math.abs(distance-6)<1e-9);
  assert.equal(frames.size,0);
  move.push(200);
  tick(20);
  const at = distance;
  move.push(-10);
  tick(16);
  assert.ok(distance < at);
  move.cancel();
  move.push(15,"exit");
  tick(16);
  assert.equal(frames.size,0);
  media.matches = true;
  const before = distance;
  move.push(70);
  assert.equal(distance, before+70);
  assert.equal(frames.size,0);
});

test("fine pixel bursts are consumed on the scene frame, with no extra callback or tail", t => {
  const steps = [];
  const {move, frames} = animate(t, (d, m) => steps.push([d, m]), {scene: true});
  assert.ok(fineWheel({ deltaMode:0, deltaY:-0.125 }));
  assert.ok(!fineWheel({ deltaMode:1, deltaY:-1 }));
  assert.ok(!fineWheel({ deltaMode:0, deltaY:100 }));
  move.push(-2.5, "a", true);
  move.push(-3.25, "b", true);
  assert.equal(frames.size, 0);
  assert.equal(move.advance(7), true);
  assert.equal(move.advance(14), false);
  move.push(100);
  move.advance(21);
  assert.ok(steps.pop()[0] > 0);
  move.push(-2.75, "c", true);
  move.advance(28);
  assert.deepEqual(steps, [[-5.75, "b"], [-2.75, "c"]]);
  assert.equal(move.advance(35), false);
  assert.equal(frames.size, 0);
  assert.equal(approach(1, 1.00001, 0.3, 1280), 1.00001);
  assert.ok(approach(1, 1.02, 0.3, 1280) < 1.02);
});
