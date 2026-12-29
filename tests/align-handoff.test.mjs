import test from "node:test";
import assert from "node:assert/strict";
import { cities } from "../dist/night-guide.js";
import { openNightSky, takeNightSky, sendAlignment, takeAlignment } from "../dist/align-handoff.js";

function setup(t) {
  const store = new Map();
  const history = [];
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    setItem: (key, value) => store.set(key, value),
    getItem: key => store.get(key),
    removeItem: key => store.delete(key),
  }});
  globalThis.location = {assign: url => history.push(url)};
  t.after(() => {
    delete globalThis.location;
    if (descriptor) Object.defineProperty(globalThis, "sessionStorage", descriptor);
    else delete globalThis.sessionStorage;
  });
  return {store, history};
}

test("Atlas transfers one precise preview in each direction without putting coordinates in URLs", t => {
  const {store, history} = setup(t);
  const place = ["Custom", 32.725, -97.321];
  const date = new Date("2024-04-08T18:41:36.700Z");
  const participants = ["moon", "sun"];
  assert.equal(openNightSky(place, date, "moon", participants), true);
  assert.deepEqual(history, ["./cosmos.html#night-sky"]);
  assert.equal(takeAlignment(), null);
  assert.deepEqual(takeNightSky(), {place, time: +date, target: "moon", participants});
  assert.equal(takeNightSky(), null);
  assert.equal(sendAlignment(cities[4], +date), true);
  const inbound = takeAlignment();
  assert.equal(inbound.place, cities[4]);
  assert.equal(inbound.target, null);
  assert.equal(inbound.time, +date);
  assert.equal(takeAlignment(), null);
  assert.equal(store.size, 0);
});

test("invalid or stale transfers cannot select another sky, and blocked storage prevents preview", t => {
  const {store, history} = setup(t);
  assert.equal(openNightSky(["Custom", 91, 0], Date.now()), false);
  assert.equal(openNightSky(["London", 0, 0], Date.now()), false);
  assert.equal(openNightSky(cities[0], Infinity), false);
  sendAlignment(cities[0], Date.now());
  const [[key, value]] = store;
  store.set(key, "bad");
  assert.equal(takeAlignment(), null);
  store.set(key, JSON.stringify({...JSON.parse(value), sent: Date.now() - 600000}));
  assert.equal(takeAlignment(), null);
  assert.equal(store.size, 0);
  Object.defineProperty(globalThis, "sessionStorage", { get() { throw new Error("disabled"); } });
  assert.equal(openNightSky(cities[0], Date.now()), false);
  assert.equal(takeAlignment(), null);
  assert.deepEqual(history, []);
});
