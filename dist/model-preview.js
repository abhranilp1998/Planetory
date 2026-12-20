// Reuse the actual model, projection and lighting in the catalog, profiles
// and comparisons. Small canvases are redrawn on demand, never by a
// permanently running loop for every catalog entry.
import { objects } from "./cosmic-objects.js";
import { systemArt, hostStyle } from "./identities.js";
import { homePose, turn, figure } from "./orientation.js";
import { bodyPose, systemPose } from "./orbit-camera.js";
import { drawMiniature, readyPlanetPreview } from "./globes.js";
import { drawSmall, prepareSmall, smallModel } from "./model-view.js";
import { drawStellarMini } from "./stellar-disc.js";
import { hasVolume, Volumes } from "./volumes.js";
import { redshiftAsset, redshiftCount } from "./redshift-field.js";

let volumes;
const bound = (x, min, max) => Math.min(max, Math.max(min, x));

export function previewOrbits(system, epoch, pose = systemPose(system)) {
  const tracks = systemArt(system, epoch, pose);
  const host = objects.get(system.id === "sol" ? "sun" : system.id + "-star");
  const bodies = [...tracks, { id: host.id, x: 0, y: 0, depth: 0 }].sort(
    (a, b) => a.depth - b.depth,
  );
  const initial = systemPose(system);
  return {
    tracks,
    bodies,
    pose,
    initial,
    epoch,
    host,
    style: hostStyle(system),
  };
}
export function paintOrbits(ctx, sample, x, y, width, height, t = 0) {
  const { pose, host, bodies, tracks, initial, style } = sample;
  const span = Math.max(
    0.49,
    Math.hypot(Math.sin(pose.lat), Math.sin(pose.roll)),
  );
  const size = Math.min(width, height / span);
  ctx.save();
  ctx.strokeStyle = "#cad6f060";
  ctx.lineWidth = Math.min(1.6, Math.max(0.75, height / 118));
  ctx.beginPath();
  for (const { path } of tracks) {
    ctx.moveTo(x + path[0].x * size, y + path[0].y * size);
    for (const p of path) ctx.lineTo(x + p.x * size, y + p.y * size);
  }
  ctx.stroke();
  const scale = Math.min(width, height);
  for (const p of bodies) {
    if (p.id === host.id) {
      drawStellarMini(
        ctx,
        host,
        x,
        y,
        bound(scale * (0.046 + 0.026 * Math.sqrt(style.radius)), 3, 22),
        bodyPose(host.id, pose, initial),
        t,
      );
      continue;
    }
    const b = objects.get(p.id).body;
    drawMiniature(
      ctx,
      b,
      x + p.x * size,
      y + p.y * size,
      bound(
        scale * (0.012 + 0.011 * Math.sqrt(b.diameterKm / 12756)),
        1.35,
        10,
      ),
      bodyPose(p.id, pose, initial),
    );
  }
  ctx.restore();
}
async function ready(n) {
  if (redshiftCount(n.id)) return redshiftAsset().ready;
  if (n.body) return readyPlanetPreview(n.body);
  if (n.system) return Promise.all(n.system.planets.map(readyPlanetPreview));
  if (smallModel(n)) return prepareSmall(n);
}

// Both chart and catalog portraits ease back to their exact resting pose.
// Retain the phase during a quick leave/re-entry. Time is in seconds.
export function previewMotion(state, now, active) {
  if (!active && !state.level) return null;
  const dt = bound(now - (state.last ?? now), 0, 0.064);
  state.last = now;
  const level = state.level = bound((state.level || 0) + dt / (active ? 0.14 : -0.28), 0, 1);
  if (!level && !active) {
    state.time = state.last = undefined;
    return null;
  }
  const weight = level * level * (3 - 2 * level);
  state.time = (state.time || 0) + dt * weight;
  return { time: state.time, weight };
}

export function bindPreview(canvas, n, epoch = Date.now()) {
  const c = canvas.getContext("2d");
  if (!c || !n) return;
  let frame = 0,
    hovered = false,
    focused = false,
    loading = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = {};
  const initial = n.system ? systemPose(n.system) : homePose(n.id);
  function request() {
    if (!frame && canvas.isConnected) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!canvas.isConnected || !canvas.clientWidth) return;
    const w = canvas.width,
      h = canvas.height,
      x = w / 2,
      y = h / 2,
      r = Math.min(x, y);
    const moving = !reduced.matches && previewMotion(motion, now / 1000, hovered || focused);
    if (reduced.matches) motion.level = motion.time = motion.last = undefined;
    const { time: t, weight } = moving || { time: 0, weight: 0 };
    const pose = moving
      ? turn(initial, Math.sin(t * 0.84) * 1.1 * weight, 0.42 * Math.sin(t * 1.17) * weight)
      : initial;
    c.clearRect(0, 0, w, h);
    if (n.system)
      paintOrbits(c, previewOrbits(n.system, epoch, pose), x, y, w, h);
    else if (n.body) {
      const { outer } = figure(n.id);
      drawMiniature(c, n.body, x, y, (r * 0.96) / (outer || 1), pose, 1, true, true);
    } else if (n.starType) {
      // The wide sky-map glow would clip against all four portrait edges.
      // Fade inside the canvas even at the equator of a tilted oblate star.
      drawStellarMini(c, n, x, y, r * 0.71, pose, 0, 1.31);
    } else if (smallModel(n)) drawSmall(c, n, x, y, r * 0.94, pose);
    else if (hasVolume(n)) {
      if (redshiftCount(n.id) && !redshiftAsset().value) return;
      volumes ??= new Volumes();
      if (!volumes.preview(c, n, x, y, r * 2, t ? pose : undefined)) request();
    }
    if (moving) request();
  }
  const observe = new ResizeObserver(() => {
    if (!canvas.isConnected) {
      observe.disconnect();
      return;
    }
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if (!loading) {
      loading = true;
      ready(n).then(request);
      const control = canvas.closest("a,button") || canvas.parentElement;
      control.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "touch") return;
        hovered = true;
        request();
      });
      control.addEventListener("pointerleave", () => {
        hovered = false;
        request();
      });
      control.addEventListener("focus", () => {
        focused = control.matches(":focus-visible");
        request();
      });
      control.addEventListener("blur", () => {
        focused = false;
        request();
      });
    }
    const density = Math.min(
      2,
      devicePixelRatio || 1,
      480 / canvas.clientWidth,
    );
    const w = Math.max(1, Math.round(canvas.clientWidth * density));
    const h = Math.max(1, Math.round(canvas.clientHeight * density));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    request();
  });
  observe.observe(canvas);
}
