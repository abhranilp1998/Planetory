import { icon } from "./icons.js";
const { min, max, PI } = Math;
function el(tag) {
  return document.createElement(tag);
}

// Both inspectors share one camera control surface. The model owns its
// orientation, projection and shading. Detaching a panel ends playback.
export function modelInspector({
  subject,
  credit,
  paint,
  prepare,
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
  credit(caption);
  root.append(canvas, bar, caption);

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    canvas.remove();
    bar.remove();
    return root;
  }
  const pose = { ...origin(), zoom: 1 };
  let running =
    autoplay && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let image,
    frame = 0,
    previous = null,
    clock = 0;
  const observer = new ResizeObserver(() => {
    if (!root.isConnected) {
      stop();
      return;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    const scale = min(1.7, devicePixelRatio || 1, 510 / w);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    image = ctx.createImageData(canvas.width, canvas.height);
    request();
  });
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    image = null;
  }
  function request() {
    if (!frame && root.isConnected && image)
      frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!root.isConnected) {
      stop();
      return;
    }
    if (running && previous !== null) clock += min(60, now - previous) / 1000;
    previous = now;
    paint(ctx, image, clock, pose);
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
  function reset() {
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
  const minus = control("Zoom out", "minus", () => setZoom(pose.zoom / 1.25));
  const plus = control("Zoom in", "plus", () => setZoom(pose.zoom * 1.25));
  control("Reset view", "scope", reset);
  const play = control(
    running ? "Pause motion" : "Play motion",
    running ? "pause" : "play",
    toggle,
  );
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
    if (e.ctrlKey || e.metaKey || e.altKey || !Object.hasOwn(keys, e.key))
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
    if (e.button !== 0 || fingers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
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
      (e) => fingers.delete(e.pointerId);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      setZoom(
        pose.zoom * Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.0026 : 0.06)),
      );
    },
    { passive: false },
  );
  observer.observe(canvas);
  if (prepare)
    prepare().then(() => {
      credit(caption);
      request();
    });
  return root;
}
