import test from "node:test";
import assert from "node:assert/strict";
import { modelInspector } from "../dist/encounter-view.js";
import { createHash } from "node:crypto";
import { createMeteorRenderer, meteorModel } from "../dist/meteor-model.js";

const event = {
  epoch: Date.UTC(2026, 11, 13),
  number: 17,
  dx: 0.87,
  dy: 0.4,
  shower: { speedKmS: 35 },
};
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const w = 180,
  h = 94;

test("Each simulated meteoroid has repeatable geometry and a moving, camera-dependent wake", () => {
  const render = createMeteorRenderer(event);
  function frame(pose, time = 0, painter = render) {
    const bytes = new Uint8ClampedArray(w * h * 4);
    painter(bytes, w, h, time, pose);
    assert.ok(bytes.every((v, k) => k % 4 !== 3 || v === 255));
    return hash(bytes);
  }
  const start = frame();
  assert.equal(start, frame({}, 0, createMeteorRenderer(event)));
  assert.notEqual(start, frame({ yaw: 0.7 }));
  assert.notEqual(start, frame({ lat: 1.05 }));
  assert.notEqual(start, frame({ zoom: 1.4 }));
  assert.notEqual(start, frame({}, 1.5));
  assert.notEqual(
    start,
    frame({}, 0, createMeteorRenderer({ ...event, number: 18 })),
  );
  // Rendering a new pose cannot leak old light or stale depth into the next frame.
  assert.equal(start, frame());
});

test("Rotating around the meteor moves the heated nose and trailing material to opposite sides", () => {
  const render = createMeteorRenderer({ ...event, dx: 1, dy: 0 });
  function centroid(yaw) {
    const pixels = new Uint8ClampedArray(w * h * 4);
    render(pixels, w, h, 0, { yaw });
    let total = 0,
      position = 0;
    for (let k = 0; k < w * h; k++) {
      const weight = Math.max(0, pixels[k * 4] - 140);
      position += weight * (k % w);
      total += weight;
    }
    return position / total;
  }
  assert.ok(centroid(0) > w * 0.56);
  assert.ok(centroid(Math.PI) < w * 0.44);
});

test("Inspector gestures, loading, first paint, and failures remain distinct", async () => {
  let resize,
    callback,
    closed = false,
    last;
  const ctx = {
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(image) {
      last = hash(image.data);
    },
  };
  const globals = {
    document: {
      createElement() {
        return {
          children: [],
          style: {},
          dataset: {},
          clientWidth: w,
          clientHeight: h,
          append(...nodes) {
            this.children.push(...nodes);
          },
          setAttribute() {},
          setPointerCapture() {},
          getContext() {
            return ctx;
          },
          addEventListener(name, fn) {
            this[name] = fn;
          },
        };
      },
    },
    matchMedia: () => ({ matches: true }),
    devicePixelRatio: 1,
    ResizeObserver: class {
      constructor(fn) {
        resize = fn;
      }
      observe() {}
      disconnect() {
        closed = true;
      }
    },
    requestAnimationFrame(fn) {
      assert.equal(callback, undefined);
      callback = fn;
      return 1;
    },
    cancelAnimationFrame() {
      callback = undefined;
    },
  };
  const names = Object.keys(globals);
  const prior = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, globals);
  try {
    const root = meteorModel(event);
    const [viewport, controls] = root.children;
    const [canvas] = viewport.children;
    const [hint, minus, plus, reset, play] = controls.children;
    assert.equal(callback, undefined);
    let now = 0;
    function draw() {
      const fn = callback;
      callback = undefined;
      fn((now += 22));
      return last;
    }
    root.isConnected = true;
    resize();
    const start = draw();
    assert.equal(callback, undefined);
    assert.equal(play.title, "Play motion");
    const e = {
      button: 0,
      pointerId: 1,
      clientX: 25,
      clientY: 24,
      preventDefault() {},
      stopPropagation() {},
    };
    canvas.onpointerdown(e);
    canvas.onpointermove({ ...e, clientX: 41 });
    const drag = draw();
    assert.notEqual(start, drag);
    canvas.onpointerdown({ ...e, pointerId: 2, clientX: 70 });
    canvas.onpointermove({ ...e, pointerId: 2, clientX: 92 });
    assert.notEqual(drag, draw());
    canvas.onpointerup(e);
    canvas.onpointercancel({ ...e, pointerId: 2 });
    reset.onclick();
    assert.equal(start, draw());
    canvas.wheel({ ...e, deltaMode: 0, deltaY: 66 });
    assert.notEqual(start, draw());
    canvas.onkeydown({ ...e, key: "Home" });
    assert.equal(start, draw());
    plus.onclick();
    assert.notEqual(start, draw());
    minus.onclick();
    assert.equal(start, draw());
    canvas.onkeydown({ ...e, key: "ArrowUp" });
    assert.notEqual(start, draw());
    play.onclick();
    assert.equal(play.title, "Pause motion");
    draw();
    assert.equal(typeof callback, "function");
    canvas.onkeydown({ ...e, key: " " });
    draw();
    assert.equal(callback, undefined);
    play.onclick();
    draw();
    root.isConnected = false;
    draw();
    assert.equal(closed, true);
    assert.equal(callback, undefined);

    const nextTask = () => new Promise((resolve) => setImmediate(resolve));
    let finish,
      paints = 0;
    const delayed = modelInspector({
      subject: "Pallas",
      credit(node) {
        node.textContent = "Published mesh";
      },
      paint() {
        paints++;
        return true;
      },
      prepare: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    delayed.isConnected = true;
    const [loadViewport, loadTools, caption] = delayed.children;
    const [loadCanvas, notice] = loadViewport.children;
    const [message, noRetry] = notice.children;
    assert.equal(noRetry, undefined);
    resize();
    await nextTask();
    assert.match(message.textContent, /Loading 3D model/);
    assert.equal(loadCanvas.style.visibility, "hidden");
    assert.equal(loadTools.children[2].disabled, true);
    assert.equal(caption.hidden, true);
    assert.equal(callback, undefined);
    finish("ready");
    await nextTask();
    assert.equal(paints, 0);
    assert.equal(notice.hidden, false);
    assert.equal(caption.hidden, true);
    draw();
    assert.equal(paints, 1);
    assert.equal(notice.hidden, true);
    assert.equal(loadCanvas.style.visibility, "visible");
    assert.equal(loadTools.children[2].disabled, false);
    assert.equal(caption.textContent, "Published mesh");

    let finishRetry,
      retries = 0,
      recoveredPaints = 0;
    const failure = modelInspector({
      subject: "Psyche",
      credit(node) {
        node.textContent = "Archive mesh";
      },
      paint() {
        recoveredPaints++;
        return true;
      },
      prepare: () => Promise.reject(new Error("Network failure")),
      retry: () =>
        new Promise((resolve) => {
          retries++;
          finishRetry = resolve;
        }),
    });
    failure.isConnected = true;
    resize();
    await nextTask();
    const [failedViewport, failedTools, recoveredCaption] = failure.children;
    const [recoveredCanvas, failedNotice] = failedViewport.children;
    const [status, retry] = failedNotice.children;
    assert.match(status.textContent, /unavailable/);
    assert.equal(retry.hidden, false);
    assert.equal(failedTools.children[2].disabled, true);
    assert.equal(callback, undefined);
    retry.onclick();
    retry.onclick();
    await nextTask();
    assert.equal(retries, 1);
    assert.equal(retry.hidden, true);
    assert.match(status.textContent, /Loading/);
    assert.equal(recoveredCanvas.style.visibility, "hidden");
    finishRetry("ready");
    await nextTask();
    assert.equal(recoveredPaints, 0);
    draw();
    assert.equal(recoveredPaints, 1);
    assert.equal(failedNotice.hidden, true);
    assert.equal(failedTools.children[2].disabled, false);
    assert.equal(recoveredCaption.textContent, "Archive mesh");
  } finally {
    for (const name of names) {
      if (prior[name]) Object.defineProperty(globalThis, name, prior[name]);
      else delete globalThis[name];
    }
  }
});
