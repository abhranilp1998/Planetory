// Keep scroll positions on native DOM scrollers. Only interpolate discrete
// wheel steps, leaving touch momentum, trackpads and camera controls alone.
import { wheelMotion, wheelPixels } from "./wheel.js";

const rails = "#planet-list,#scale-path,#channels,#ancestry";
const panels = "#library,#hero-copy[tabindex],.hero-frame.can-scroll,#sky-desc[tabindex],.oi-content,.enc-view,.index-list,dialog";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let current;
const motion = wheelMotion(move);
function move(delta) {
  const { element, dialog, horizontal, position } = current;
  if (!element.isConnected || (dialog && !dialog.open) ||
      element[position] !== current.last) return cancel();
  current.value = Math.max(0, Math.min(current.limit, current.value + delta));
  element.scrollTo({
    [horizontal ? "left" : "top"]: current.value,
    behavior: "instant",
  });
  current.last = element[position];
}

function cancel() {
  motion.cancel();
  current = null;
}

function wheel(event) {
  const target = event.target;
  if (!(target instanceof Element)) return cancel();
  const rail = target.closest(rails);
  if (!event.cancelable || event.defaultPrevented || event.deltaX || event.shiftKey ||
      event.altKey || event.ctrlKey || event.metaKey ||
      target.closest("input,select,textarea,[contenteditable]") ||
      (!rail && target.closest("canvas"))) return cancel();
  // Small/fractional pixel deltas already describe a continuous gesture.
  const fine = event.deltaMode === 0 &&
    (Math.abs(event.deltaY) < 80 || !Number.isInteger(event.deltaY));
  if (!rail && (fine || reduced.matches)) return cancel();

  const element = rail || target.closest(panels) ||
    (document.body.classList.contains("atlas-page") && document.scrollingElement);
  if (!element) return cancel();
  const position = rail ? "scrollLeft" : "scrollTop";
  const limit = rail ? element.scrollWidth - element.clientWidth :
    element.scrollHeight - element.clientHeight;
  const from = element[position];
  const delta = wheelPixels(event, rail ? element.clientWidth : element.clientHeight);
  if (!delta || limit <= 1 || (delta > 0 ? from >= limit : from <= 0)) return cancel();
  if (element !== document.scrollingElement &&
      !["auto", "scroll"].includes(getComputedStyle(element)[rail ? "overflowX" : "overflowY"]))
    return cancel();

  event.preventDefault();
  if (rail) rail.setAttribute("data-wheel", "");
  if (current?.element !== element || current.last !== from || current.limit !== limit) {
    cancel();
    current = { element, dialog: element.closest("dialog"), horizontal: !!rail,
      position, value: from, last: from, limit };
  }
  if (fine) {
    // Keep the fractional remainder even when the browser rounds scrollLeft.
    // The device supplies its own cadence, so apply without another easing.
    motion.cancel();
    move(delta);
  } else motion.push(Math.max(-from, Math.min(delta, limit - from)));
}

// Delegation covers dialogs created after startup. User actions and route
// changes cancel any pending distance before content can be replaced.
document.addEventListener("wheel", wheel, { passive: false });
for (const name of ["pointerdown", "keydown", "focusin", "close", "visibilitychange"])
  document.addEventListener(name, cancel, true);
window.addEventListener("hashchange", cancel);
window.addEventListener("resize", cancel);

for (const rail of document.querySelectorAll(rails)) {
  rail.addEventListener("pointerdown", () => rail.removeAttribute("data-wheel"));
  rail.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const links = [...rail.querySelectorAll("a")];
    const index = links.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation(); // Avoid also triggering Deep Sky travel.
    // Native snap points apply to touch. Keyboard focus has its own target.
    rail.setAttribute("data-wheel", "");
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 :
      index + (event.key === "ArrowRight" ? 1 : -1);
    const link = links[next];
    if (!link) return;
    link.focus({ preventScroll: true });
    const bounds = rail.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    const dx = rect.left < bounds.left ? rect.left - bounds.left - 5 :
      rect.right > bounds.right ? rect.right - bounds.right + 5 : 0;
    if (dx) rail.scrollBy({ left: dx, behavior: reduced.matches ? "instant" : "smooth" });
  });
}

// A paragraph becomes a keyboard stop only when it needs its own scrolling.
for (const text of document.querySelectorAll("#hero-copy,#sky-desc")) {
  function resize() {
    if (text.clientHeight && text.scrollHeight > text.clientHeight + 1 &&
        getComputedStyle(text).overflowY === "auto") text.tabIndex = 0;
    else text.removeAttribute("tabindex");
  }
  new ResizeObserver(resize).observe(text);
  new MutationObserver(resize).observe(text, { childList: true, characterData: true, subtree: true });
}
