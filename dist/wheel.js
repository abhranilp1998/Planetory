// Wheel deltas arrive in CSS pixels, lines or pages. Leave browser zoom,
// horizontal swipes and gestures already consumed by nested controls alone.
export function wheelPixels(event, pageHeight) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageHeight : 1;
  if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return 0;
  const pixels = event.deltaY * unit;
  return Number.isFinite(pixels) ? pixels : 0;
}

// For controls without their own camera interpolation. Integrate a quadratic
// ease-out over elapsed time so a notch travels the same distance at any Hz.
// Continuous input retargets the unspent distance. Never run a permanent loop.
export function wheelMotion(apply) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 140;
  let frame = null, remaining = 0, pending = 0, previous, meta;

  function cancel() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    remaining = pending = 0;
    meta = undefined;
  }
  function flush() {
    const delta = pending, target = meta;
    cancel();
    if (delta) apply(delta, target);
  }
  function step(now) {
    frame = null;
    if (document.hidden) return cancel();
    const dt = Math.max(0, Math.min(34, now - previous));
    if (reduced.matches || dt >= remaining) return flush();
    previous = Math.max(previous, now);
    const delta = pending * (1 - (1 - dt / remaining) ** 2);
    remaining -= dt;
    pending -= delta;
    // apply may change routes, close a panel or cancel this animation.
    frame = requestAnimationFrame(step);
    if (delta) apply(delta, meta);
  }
  function push(delta, target) {
    if (!Number.isFinite(delta) || !delta) return;
    if (pending * delta < 0) cancel();
    pending += delta;
    meta = target;
    remaining = duration;
    if (reduced.matches) return flush();
    if (frame === null) {
      previous = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  return { push, cancel, flush };
}
