// Android can deliver a complete tap after a canvas drag without generating
// the compatibility click. Own only a single, stationary, cancelable touch.
// Keep one activation path (the button's click), including for keyboard/AT.
const bound = new WeakSet();

export function bindTouchButton(button) {
  if (bound.has(button)) return;
  bound.add(button);
  const doc = button.ownerDocument;
  let start;
  function clear() {
    start = null;
    doc.removeEventListener("touchstart", clear, true);
  }
  function within(touch) {
    return start && touch && touch.identifier === start.identifier &&
      Math.hypot(touch.clientX - start.clientX, touch.clientY - start.clientY) <= 10;
  }
  button.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || button.disabled || e.defaultPrevented) return;
    start = e.touches[0];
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
