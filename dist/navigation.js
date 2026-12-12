// Animate the two documents without a snapshot overlay blocking the first
// click on the destination. Native fragment navigation stays with each map.
const stage = document.querySelector("#app,.observatory");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const deep = stage.classList.contains("observatory");
const destination = new URL(deep ? "./" : "./cosmos.html", location.href);
let departure;

function enter() {
  departure?.cancel();
  departure = null;
  if (reduced.matches || !stage.animate) return;
  stage.animate(
    [
      { opacity: 0.15, transform: deep ? "scale(.975)" : "scale(.99)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 380, easing: "cubic-bezier(.18,.72,.19,1)" },
  );
}
enter();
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
    event.altKey ||
    reduced.matches ||
    !stage.animate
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

  const href = link.href;
  event.preventDefault();
  if (departure) return;
  departure = stage.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0.2, transform: "scale(.985)" },
    ],
    { duration: 155, easing: "ease-in", fill: "forwards" },
  );
  departure.finished.then(
    () => location.assign(href),
    () => {},
  );
});
