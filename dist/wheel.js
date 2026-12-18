// Wheel deltas arrive in CSS pixels, lines or pages. Leave browser zoom,
// horizontal swipes and gestures already consumed by nested controls alone.
export function wheelPixels(event, pageHeight) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageHeight : 1;
  if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return 0;
  const pixels = event.deltaY * unit;
  return Number.isFinite(pixels) ? pixels : 0;
}

// A high-resolution device already supplies a stream with its own velocity.
// Keep small pixel steps direct. A physical device cannot be inferred from
// deltaMode alone. Line/page and larger wheel steps retain the short ease.
export function fineWheel(event) {
  return event.deltaMode === 0 && Math.abs(event.deltaY) < 40;
}

// Snap subpixel tails to their target so a finished keyboard transition
// does not invalidate high-resolution caches indefinitely.
export function approach(current, target, blend, extent = 1) {
  const next = current + (target - current) * blend;
  return Math.abs(next - target) * extent < 0.05 ? target : next;
}

// Scenes call advance just before projecting their next frame. Independent
// controls schedule one callback on demand. Neither needs a second loop.
export function wheelMotion(apply, { scene = false } = {}) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 140;
  let frame = null, remaining = 0, pending = 0, direct = 0, previous, meta;

  function cancel() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    remaining = pending = direct = 0;
    meta = undefined;
  }
  function flush() {
    const delta = pending + direct, target = meta;
    cancel();
    if (delta) apply(delta, target);
  }
  function request() {
    if (!scene && frame === null) frame = requestAnimationFrame(advance);
  }
  function advance(now) {
    frame = null;
    if (!pending && !direct) return false;
    if (document.hidden) return cancel();
    const dt = pending ? Math.max(0, Math.min(34, now - previous)) : 0;
    if (reduced.matches || dt >= remaining) {
      flush();
      return true;
    }
    previous = Math.max(previous, now);
    const eased = pending * (1 - (1 - dt / remaining) ** 2);
    remaining -= dt;
    pending -= eased;
    const delta = eased + direct;
    direct = 0;
    // apply may change routes, close a panel or cancel this animation.
    request();
    if (delta) apply(delta, meta);
    return !!delta;
  }
  function push(delta, target, fine = false) {
    if (!Number.isFinite(delta) || !delta) return;
    if (pending * delta < 0) cancel();
    meta = target;
    if (fine) {
      direct += delta;
    } else {
      if (!pending) previous = performance.now();
      pending += delta;
      remaining = duration;
    }
    if (reduced.matches) return flush();
    request();
  }
  return { push, cancel, flush, advance };
}
