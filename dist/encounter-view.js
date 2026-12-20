import { wheelMotion, wheelPixels, fineWheel } from "./wheel.js";
import { icon } from "./icons.js";
import { modelNotice, showModelNotice } from "./model-loading.js";
const { min, max, PI } = Math;
function el(tag) {
  return document.createElement(tag);
}

// Both inspectors share one camera control surface. The model owns its
// orientation, projection and shading. Detaching a panel ends playback.
export function modelInspector({
  subject,
  controls,
  credit,
  paint,
  prepare,
  retry,
  origin = () => ({ yaw: 0, lat: 0 }),
  turn,
  autoplay = true,
}) {
  const root = el("figure");
  root.className = "enc-model";
  const canvas = el("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute(
    "aria-label",
    subject +
      ". Drag or use the arrow keys to rotate. Pinch or use plus and minus to zoom. Space toggles motion. Home resets the view.",
  );
  const bar = el("div");
  bar.className = "enc-tools";
  const hint = el("span");
  hint.innerHTML = icon("drag");
  hint.append("Drag to rotate");
  bar.append(hint);
  const caption = el("figcaption");
  const viewport = el("div");
  viewport.className = "enc-model-viewport";
  viewport.append(canvas);
  if (controls) {
    root.classList.add("enc-rock");
    const expand = el("button");
    expand.type = "button";
    expand.className = "enc-enlarge";
    expand.setAttribute("aria-expanded", "false");
    label(expand, "Expand 3D view", "expand");
    let previousScroll = 0;
    expand.onclick = () => {
      wheel.cancel();
      const view = root.closest(".enc-view");
      const opening = !root.classList.contains("enc-expanded");
      if (opening && view) previousScroll = view.scrollTop;
      root.classList.toggle("enc-expanded", opening);
      expand.setAttribute("aria-expanded", String(opening));
      label(expand, opening ? "Restore 3D view" : "Expand 3D view", opening ? "collapse" : "expand");
      if (view) view.scrollTop = opening ? 0 : previousScroll;
      expand.focus({ preventScroll: true });
    };
    viewport.append(expand);
  }
  const ctx = canvas.getContext("2d", { alpha: !!controls });
  const notice = modelNotice(
    viewport,
    ctx && retry ? () => load(retry) : null,
    canvas,
  );
  root.append(viewport, bar, caption);
  let available = !!ctx && !prepare;
  let state = ctx ? (prepare ? "loading" : "ready") : "unavailable";
  const pose = { ...origin(), zoom: 1 };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = false;
  try { paused = controls && sessionStorage.getItem("atlas.camera.motion") === "paused"; } catch {}
  let running = autoplay && !paused && !reduced.matches;
  let reducedLast = reduced.matches;
  let image,
    width,
    height,
    frame = 0,
    previous = null,
    clock = 0;
  let previewTimer = null;
  function finishPreview() {
    if (previewTimer === null) return;
    clearTimeout(previewTimer);
    previewTimer = null;
    request();
  }
  function preview() {
    if (!controls) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(finishPreview, 130);
  }
  const observer = new ResizeObserver(() => {
    if (!root.isConnected) {
      stop();
      return;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    // Supersample the silhouettes on desktop and retain enough pixels
    // on HiDPI screens. The independent meteor renderer keeps its budget.
    const scale = controls
      ? min(2, max(1.3, devicePixelRatio || 1), (root.classList.contains("enc-expanded") ? 1160 : 860) / w, 760 / h)
      : min(1.7, devicePixelRatio || 1, 510 / w);
    width = Math.round(w * scale);
    height = Math.round(h * scale);
    request();
  });
  function stop() {
    wheel.cancel();
    clearTimeout(previewTimer);
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    image = null;
  }
  function request() {
    if (!frame && root.isConnected && width && height && available)
      frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!root.isConnected) {
      stop();
      return;
    }
    // Resize and repaint together. A ResizeObserver must not clear a live
    // canvas one frame before its replacement can be drawn.
    if (!image || image.width !== width || image.height !== height) {
      canvas.width = width;
      canvas.height = height;
      image = ctx.createImageData(width, height);
    }
    if (running && !reducedLast && reduced.matches) toggle();
    reducedLast = reduced.matches;
    if (running && previous !== null) clock += min(60, now - previous) / 1000;
    previous = now;
    const painted = paint(ctx, image, clock, pose, previewTimer !== null || running);
    if (painted === false) {
      available = false;
      updateState("unavailable");
      return;
    }
    if (state !== "ready") updateState("ready");
    if (running) request();
  }
  function label(button, text, key) {
    button.setAttribute("aria-label", text);
    button.title = text;
    button.innerHTML = icon(key);
  }
  function control(name, key, action) {
    const button = el("button");
    button.type = "button";
    label(button, name, key);
    button.onclick = action;
    bar.append(button);
    return button;
  }
  const wheel = wheelMotion((delta) => {
    if (state !== "ready" || !root.isConnected) return wheel.cancel();
    preview();
    setZoom(pose.zoom * Math.exp(-delta * 0.0026));
    if (minus.disabled || plus.disabled) wheel.cancel();
  });
  function reset() {
    wheel.cancel();
    finishPreview();
    Object.assign(pose, origin());
    clock = 0;
    setZoom(1);
  }
  function setZoom(z) {
    pose.zoom = min(2.4, max(0.65, z));
    minus.disabled = pose.zoom <= 0.65;
    plus.disabled = pose.zoom >= 2.4;
    request();
  }
  function rotate(horizontal, vertical) {
    if (running && controls) toggle();
    if (turn) Object.assign(pose, turn(pose, horizontal, vertical));
    else {
      pose.yaw += horizontal;
      pose.lat = max(-PI / 2, min(PI / 2, pose.lat + vertical));
    }
    request();
  }
  function toggle() {
    running = !running;
    previous = null;
    label(
      play,
      running ? "Pause motion" : "Play motion",
      running ? "pause" : "play",
    );
    request();
  }
  function increment(factor) {
    wheel.push(-Math.log(factor) / 0.0026);
  }
  const minus = control("Zoom out", "minus", () => increment(1 / 1.25));
  const plus = control("Zoom in", "plus", () => increment(1.25));
  const resetButton = control("Reset view", "scope", reset);
  const play = control(
    running ? "Pause motion" : "Play motion",
    running ? "pause" : "play",
    toggle,
  );
  function updateState(next) {
    if (next !== "ready") wheel.cancel();
    state = next;
    canvas.setAttribute("aria-busy", String(next === "loading"));
    canvas.style.visibility = next === "ready" ? "visible" : "hidden";
    canvas.tabIndex = next === "ready" ? 0 : -1;
    minus.disabled = next !== "ready" || pose.zoom <= 0.65;
    plus.disabled = next !== "ready" || pose.zoom >= 2.4;
    play.disabled = resetButton.disabled = next !== "ready";
    caption.hidden = next === "loading";
    if (!caption.hidden) credit(caption);
    showModelNotice(notice, next, "3D model");
  }
  if (controls) {
    const panel = el("div");
    panel.className = "enc-options";
    controls(panel, ({ lightingOnly = false } = {}) => {
      if (state !== "ready") return;
      // Continuous relighting changes neither the model nor its sources.
      // Reuse the gesture budget and settle back to full detail on idle.
      if (lightingOnly) preview();
      else {
        finishPreview();
        credit(caption);
      }
      request();
    });
    if (panel.childElementCount) caption.before(panel);
  }
  updateState(state);
  if (!ctx) return root;
  const keys = {
    ArrowLeft: () => rotate(-0.18, 0),
    ArrowRight: () => rotate(0.18, 0),
    ArrowUp: () => rotate(0, -0.18),
    ArrowDown: () => rotate(0, 0.18),
    "+": plus.onclick,
    "=": plus.onclick,
    "-": minus.onclick,
    Home: reset,
    " ": toggle,
  };
  canvas.onkeydown = (e) => {
    if (
      state !== "ready" ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !Object.hasOwn(keys, e.key)
    )
      return;
    e.stopPropagation();
    e.preventDefault();
    keys[e.key]();
  };
  const fingers = new Map();
  const span = () => {
    const [a, b] = fingers.values();
    return max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  };
  canvas.onpointerdown = (e) => {
    if (state !== "ready" || e.button !== 0 || fingers.size >= 2) return;
    wheel.cancel();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    preview();
    const distance = fingers.size === 2 ? span() : null;
    fingers.set(e.pointerId, e);
    if (distance) setZoom((pose.zoom * span()) / distance);
    else
      rotate(
        (e.clientX - last.clientX) * 0.017,
        (e.clientY - last.clientY) * 0.017,
      );
  };
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      (e) => {
        fingers.delete(e.pointerId);
        if (!fingers.size) finishPreview();
      };
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state !== "ready" || fingers.size) return;
      const delta = wheelPixels(e, canvas.clientHeight);
      if (!delta) return;
      // At either zoom limit, allow the inspector to scroll its text.
      if (delta > 0 ? minus.disabled : plus.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      wheel.push(delta, undefined, fineWheel(e));
    },
    { passive: false },
  );
  observer.observe(canvas);
  if (prepare) load(prepare);
  function load(start) {
    available = false;
    updateState("loading");
    Promise.resolve()
      .then(start)
      .then(
        (result) => {
          if (!root.isConnected) return;
          if (result !== "ready") {
            updateState("unavailable");
            return;
          }
          available = true;
          previous = null;
          request();
        },
        () => {
          if (root.isConnected) updateState("unavailable");
        },
      );
  }
  return root;
}
