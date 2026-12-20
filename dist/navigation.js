// Animate the two documents without a snapshot overlay blocking the first
// click on the destination. Native fragment navigation stays with each map.
const stage = document.querySelector("#app,.observatory");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const deep = stage.classList.contains("observatory");
const destination = new URL(deep ? "./" : "./cosmos.html", location.href);
let arrival, departure;

// Only the entry point knows when the first route and actions are ready.
export function finishStartup() {
  const startup = document.getElementById("atlas-startup");
  const restoreFocus = startup.contains(document.activeElement);
  startup.dispatchEvent(new Event("atlas:ready"));
  startup.remove();
  stage.removeAttribute("aria-busy");
  stage.inert = false;
  if (restoreFocus) stage.querySelector("main").focus({ preventScroll: true });
  enter();
}

function enter() {
  arrival?.cancel();
  departure?.cancel();
  departure = null;
  if (reduced.matches || !stage.animate) return;
  // Pointer events are in viewport pixels from the first frame. Scaling
  // the document underneath them moved the anchor during an early zoom
  // and could leave a projected canvas sized to a transient bounding box.
  arrival = stage.animate(
    [
      { opacity: 0.25 },
      { opacity: 1 },
    ],
    { duration: 380, easing: "cubic-bezier(.18,.72,.19,1)" },
  );
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) enter();
});

document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;

  const link = event.target.closest("a[href]");
  if (
    !link ||
    link.target ||
    link.hasAttribute("download") ||
    !link.href.startsWith(destination.href + "#")
  )
    return;

  // This also covers dynamically created links, including scripted zoom
  // transitions and Quick jump. Native navigation needs the same handoff.
  if (!deep && !departure) {
    try {
      sessionStorage.setItem("atlas-explorer-location", location.hash || "#/explorer");
    } catch {
      // Deep Sky has a default Explorer link when storage is disabled.
    }
  }
  if (reduced.matches || !stage.animate) return;
  const href = link.href;
  event.preventDefault();
  if (departure) return;
  const opacity = getComputedStyle(stage).opacity;
  arrival?.cancel();
  departure = stage.animate(
    [
      { opacity },
      { opacity: 0.2 },
    ],
    { duration: 155, easing: "ease-in", fill: "forwards" },
  );
  departure.finished.then(
    () => location.assign(href),
    () => {},
  );
});
