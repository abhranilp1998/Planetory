import test from "node:test";
import assert from "node:assert/strict";
import { installPreviews } from "../dist/preview.js";

// Model touch events without driving the user's device. The element doubles
// expose just the event and DOM contracts used by the preview.
test("Touch distinguishes a tap, a drag, a second finger and a held preview", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const listeners = new Map(),
    nodes = new Map(),
    classes = new Set();
  const node = () => ({ append() {}, replaceChildren() {} });
  const popup = {
    classList: {
      add: (k) => classes.add(k),
      remove: (...ks) => ks.forEach((k) => classes.delete(k)),
      toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)),
    },
    setAttribute() {},
    style: {},
    offsetWidth: 254,
    offsetHeight: 174,
    contains: (el) => el === nodes.get("button"),
    querySelector: (k) => {
      if (!nodes.has(k)) nodes.set(k, node());
      return nodes.get(k);
    },
  };
  const globals = {
    matchMedia: () => ({ matches: false }),
    innerWidth: 360,
    innerHeight: 667,
    window: { addEventListener() {} },
    document: {
      body: node(),
      createElement: (tag) => (tag === "aside" ? popup : node()),
      querySelector: () => null,
      querySelectorAll: () => [{
        getBoundingClientRect: () => ({top:435,bottom:500,left:0,right:360,width:360,height:65}),
      }],
      addEventListener: (k, fn) => listeners.set(k, fn),
    },
  };
  for (const [k, v] of Object.entries(globals)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: v, configurable: true });
    t.after(() =>
      before
        ? Object.defineProperty(globalThis, k, before)
        : delete globalThis[k],
    );
  }
  let opened;
  installPreviews((id) => {
    opened = id;
  });
  const target = {
    dataset: { planet: "saturn" },
    isConnected: true,
    closest: (s) => (s === ".flying" ? null : target),
  };
  function fire(type, options = {}) {
    let stopped = false;
    listeners.get(type)({
      target,
      isPrimary: true,
      pointerType: "touch",
      clientX: 350,
      clientY: 650,
      preventDefault() {
        stopped = true;
      },
      stopImmediatePropagation() {},
      ...options,
    });
    return stopped;
  }
  fire("pointerdown");
  assert.equal(fire("pointerup"), false);
  t.mock.timers.tick(500);
  assert.ok(!classes.has("shown"));
  fire("pointerdown");
  fire("pointermove", { clientX: 334 });
  t.mock.timers.tick(500);
  assert.ok(!classes.has("shown"));
  fire("pointerdown");
  fire("pointerdown", { isPrimary: false });
  t.mock.timers.tick(500);
  assert.ok(!classes.has("shown"));
  fire("pointerdown");
  t.mock.timers.tick(460);
  assert.ok(classes.has("pinned") && classes.has("shown"));
  assert.equal(nodes.get("strong").textContent, "Saturn");
  assert.match(popup.style.transform, /,10px,0\)/, "clear the protected controls");
  assert.ok(fire("pointerup"));
  assert.ok(fire("click"));
  assert.equal(opened, undefined);
  nodes.get("button").onclick();
  assert.equal(opened, "saturn");
  assert.ok(!classes.has("shown"));
  fire("pointerdown");
  fire("focusout", {target:nodes.get("button"),relatedTarget:null});
  t.mock.timers.tick(460);
  assert.ok(classes.has("pinned"), "dismissing the previous preview must not cancel a new hold");
  fire("pointerup");
  nodes.get(".peek-close").onclick();
  fire("pointermove",{pointerType:"mouse"});
  t.mock.timers.tick(210);
  assert.ok(classes.has("shown"));
  fire("focusout",{target:{},relatedTarget:null});
  assert.ok(classes.has("shown"), "unrelated toolbar blur before click");
  nodes.get("button").onclick();
  assert.ok(!classes.has("shown"));
});
