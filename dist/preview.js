import { exoplanetView } from "./materials.js";
import { objects } from "./cosmic-objects.js";
import { displayName, groupOf } from "./object-details.js";
import { icon } from "./icons.js";

const selector =
  "[data-planet], .map-pin, #focus-object, .system-card, [data-system-info]";
function record(el) {
  if (!el) return;
  const id =
    el.dataset.planet ||
    el.dataset.id ||
    el.dataset.systemInfo ||
    (el.id === "focus-object"
      ? location.hash.slice(1)
      : el.hash?.split("/").at(-1));
  return objects.get(id);
}
export function installPreviews(openInfo, contextFacts) {
  const popup = document.createElement("aside");
  popup.className = "quick-look";
  popup.id = "preview";
  popup.setAttribute("aria-label", "Object preview");
  popup.innerHTML =
    '<div class="peek-type"></div><strong></strong><div class="peek-data"></div><button type="button">View details ' +
    icon("forward") +
    "</button>";
  const action = popup.querySelector("button");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let over,
    pressed,
    timer,
    dismissTimer,
    active,
    held = false,
    blockedUntil = 0,
    hoverAfter = 0,
    update = 0,
    position;
  document.body.append(popup);
  const hide = () => {
    clearTimeout(timer);
    clearTimeout(dismissTimer);
    over = pressed = active = null;
    held = false;
    popup.classList.remove("shown", "pinned");
    popup.setAttribute("aria-hidden", "true");
  };
  hide();
  function place(x, y) {
    const w = popup.offsetWidth,
      h = popup.offsetHeight;
    const left = Math.max(
      10,
      Math.min(
        innerWidth - w - 10,
        held ? x - w / 2 : x + w + 25 < innerWidth ? x + 17 : x - w - 17,
      ),
    );
    let top = y - h - (held ? 34 : 15);
    if (top < 10) top = y + (held ? 32 : 22);
    popup.style.transform =
      "translate3d(" +
      Math.round(left) +
      "px," +
      Math.round(Math.max(10, Math.min(innerHeight - h - 10, top))) +
      "px,0)";
  }
  function reveal(el, x, y, pin) {
    const n = record(el);
    if (
      !n ||
      !el.isConnected ||
      el.closest(".flying") ||
      document.querySelector("dialog:modal")
    )
      return;
    held = pin;
    active = n;
    popup.querySelector(".peek-type").textContent = n.body?.letter
      ? exoplanetView(n.body).label
      : n.kind;
    popup.querySelector("strong").textContent = displayName(n);
    popup.querySelector(".peek-data").replaceChildren();
    const rows = contextFacts?.(n) || n.facts.slice(0, 2);
    for (const [label, value] of rows) {
      const row = document.createElement("div"),
        dt = document.createElement("span"),
        dd = document.createElement("b");
      dt.textContent = label;
      dd.textContent = value;
      row.append(dt, dd);
      popup.querySelector(".peek-data").append(row);
    }
    action.hidden = !pin || !groupOf(n);
    popup.classList.toggle("pinned", pin);
    popup.setAttribute("aria-hidden", "false");
    place(x, y);
    popup.classList.add("shown");
    if (pin) dismissTimer = setTimeout(hide, 8500);
  }
  action.onclick = () => {
    const n = active;
    hide();
    if (n) openInfo(n.id);
  };
  function hover(e) {
    if (held || e.pointerType !== "mouse" || e.buttons || performance.now() < hoverAfter) return;
    const el = e.target.closest(selector);
    if (!el || el === over || el.closest(".flying") || !record(el)) return;
    clearTimeout(timer);
    over = el;
    position = [e.clientX, e.clientY];
    timer = setTimeout(
      () => reveal(el, ...position, false),
      reduce.matches ? 0 : 185,
    );
  }
  document.addEventListener("pointerout", (e) => {
    if (!held && over && !over.contains(e.relatedTarget)) hide();
  });
  document.addEventListener(
    "pointermove",
    (e) => {
      if (
        pressed &&
        Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 7
      )
        hide();
      hover(e);
      if (
        held ||
        !over ||
        e.buttons ||
        e.pointerType !== "mouse" ||
        reduce.matches
      )
        return;
      position = [e.clientX, e.clientY];
      if (active && !update)
        update = requestAnimationFrame(() => {
          update = 0;
          if (over && !held) place(...position);
        });
    },
    { passive: true },
  );
  document.addEventListener("focusin", (e) => {
    if (popup.contains(e.target)) return;
    const el = e.target.closest(selector);
    if (!el || !el.matches(":focus-visible") || !record(el)) return;
    hide();
    over = el;
    const r = el.getBoundingClientRect();
    reveal(el, r.x + r.width / 2, r.y, false);
  });
  document.addEventListener("focusout", () => {
    if (!held) hide();
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (popup.contains(e.target)) return;
      const wasPinned = held;
      hide();
      if (wasPinned) blockedUntil = 0;
      const el = e.target.closest(selector);
      if (e.pointerType === "mouse" || !el || !record(el) || !e.isPrimary)
        return;
      pressed = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => reveal(el, e.clientX, e.clientY, true), 450);
    },
    true,
  );
  document.addEventListener(
    "pointerup",
    (e) => {
      clearTimeout(timer);
      pressed = null;
      if (held && !popup.contains(e.target)) {
        e.preventDefault();
        blockedUntil = performance.now() + 550;
      }
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (performance.now() < blockedUntil && !popup.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        blockedUntil = 0;
      }
    },
    true,
  );
  document.addEventListener("pointercancel", hide);
  // A stationary cursor is no longer pointing at the same feature as
  // the scene or rail moves underneath it. Leave pinned touch cards alone.
  document.addEventListener("wheel", (event) => {
    if (event.ctrlKey || event.metaKey || held) return;
    hoverAfter = performance.now() + 180;
    if (over || active) hide();
  }, { capture: true, passive: true });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });
  for (const event of ["hashchange", "resize", "pagehide", "blur"])
    window.addEventListener(event, hide);
}
