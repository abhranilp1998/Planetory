// Android can deliver a complete tap after a canvas drag without generating
// the compatibility click. Own only a single, stationary, cancelable touch.
// Keep one activation path (the button's click), including for keyboard/AT.
const bound = new WeakSet();

// A browser can hide a tab without delivering pointercancel. Each viewer
// binds once for its lifetime. Never synthesize the missing release.
export function onGestureInterruption(cancel) {
  window.addEventListener("blur",cancel);
  window.addEventListener("pagehide",cancel);
  document.addEventListener("visibilitychange",()=>{
    if (document.hidden) cancel();
  });
}

export function bindTouchButton(button) {
  if (bound.has(button)) return;
  bound.add(button);
  const doc = button.ownerDocument;
  let start;
  function clear() {
    start = null;
    doc.removeEventListener("touchstart", clear, true);
    doc.removeEventListener("visibilitychange",clear);
    doc.defaultView?.removeEventListener("blur",clear);
    doc.defaultView?.removeEventListener("pagehide",clear);
  }
  function within(touch) {
    return start && touch && touch.identifier === start.identifier &&
      Math.hypot(touch.clientX - start.clientX, touch.clientY - start.clientY) <= 10;
  }
  button.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || button.disabled || e.defaultPrevented) return;
    start = e.touches[0];
    doc.addEventListener("visibilitychange",clear);
    doc.defaultView?.addEventListener("blur",clear);
    doc.defaultView?.addEventListener("pagehide",clear);
    // A second finger may land outside this button.
    doc.addEventListener("touchstart", clear, {capture:true, passive:true});
  }, {passive:true});
  button.addEventListener("touchmove", e => {
    if (!within(e.touches[0])) clear();
  }, {passive:true});
  button.addEventListener("touchcancel", clear);
  button.addEventListener("contextmenu", clear);
  button.addEventListener("touchend", e => {
    const end = e.changedTouches[0];
    const tap = within(end) && !e.touches.length;
    clear();
    if (!tap || !e.cancelable || e.defaultPrevented || button.disabled ||
        !button.contains(doc.elementFromPoint(end.clientX, end.clientY))) return;
    // Suppress just this tap's synthesized click, never a later activation.
    e.preventDefault();
    button.click();
  }, {passive:false});
}
