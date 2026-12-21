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
export function installPreviews(openInfo, contextFacts, scene) {
  const stage = scene?.stage || scene?.el;
  function resolve(target, x, y, touch) {
    const direct = target.closest(selector);
    // Named callouts deliberately extend beyond the projected disk.
    if (stage?.contains(target) && !target.closest(".body-tag,.pin-label,.pin-quick") &&
        !target.closest(".hero,nav,.view-tools,.scene-footer,.zoom-choice,#subject,#credits,#siblings,#collections,dialog,input")) {
      const box = stage.getBoundingClientRect();
      const at = { x: x - box.left, y: y - box.top };
      const picked = scene.previewAt(at, touch ? 11 : 5);
      if (picked) return { ...picked, el: stage };
      // A system's circular focus button is much larger than its star.
      if (direct?.id === "focus-object" && scene.node?.system) return;
    }
    const n = record(direct);
    if (n) return { ids: [n.id], el: direct };
  }
  const popup = document.createElement("aside");
  popup.className = "quick-look";
  popup.id = "preview";
  popup.setAttribute("aria-label", "Object preview");
  popup.innerHTML =
    '<div class="peek-type"></div><strong></strong><div class="peek-data"></div><div class="peek-actions"><button type="button">View details ' +
    icon("forward") +
    "</button>" +
    '<button type="button" class="peek-follow">Fly closer</button></div>' +
    '<button type="button" class="peek-close" aria-label="Dismiss preview">' + icon("close") + '</button>';
  const follow = popup.querySelector(".peek-follow");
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
    leaveTimer,
    checkTimer,
    settled,
    key,
    position;
  document.body.append(popup);
  const hide = () => {
    clearTimeout(timer);
    clearTimeout(dismissTimer);
    clearTimeout(checkTimer);
    clearTimeout(leaveTimer);
    clearTimeout(settled);
    leaveTimer = null;
    if (scene) scene.previewIds = null;
    over = pressed = active = key = null;
    held = false;
    popup.classList.remove("shown", "pinned", "compact");
    popup.setAttribute("aria-hidden", "true");
  };
  hide();
  if (scene) scene.clearPreview = hide;
  popup.querySelector(".peek-close").onclick = hide;
  // Score the available sides once on reveal. Moving the card every frame
  // would make the actions hard to reach as the planets travel.
  function placeOrbit(x, y, w, h, left, top) {
    const bounds = [...stage.querySelectorAll(
      // The background sky is behind the selected planetary system.
      ".map-pin,.hit:not(.star-hit),.body-tag,.pin-label,.view-tools,.hero-frame,#subject,#siblings,.scene-footer",
    )].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
    // The label is absolutely positioned outside the toolbar. Protect its
    // future space too, so the card stays put as magnification appears.
    const zoom = stage.querySelector("#camera-value");
    if (zoom) {
      const r = zoom.parentElement.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      bounds.push(zoom.hidden ? new DOMRect(r.left - 84, mid - 14, 76, 28)
        : zoom.getBoundingClientRect());
    }
    let best = Infinity, position = [left, top];
    for (const tx of [left, left > x ? x - w - 17 : x + 17, x - w / 2]) {
      for (const ty of [top, y + 22, y - h / 2]) {
        if (tx < 10 || tx + w > innerWidth - 10 || ty < 10 || ty + h > innerHeight - 10)
          continue;
        if (x > tx - 10 && x < tx + w + 10 && y > ty - 10 && y < ty + h + 10)
          continue;
        let score = 0;
        for (const r of bounds) {
          const dx = Math.min(tx + w + 5, r.right) - Math.max(tx - 5, r.left);
          const dy = Math.min(ty + h + 5, r.bottom) - Math.max(ty - 5, r.top);
          if (dx > 0 && dy > 0) score += 1 + dx * dy / (r.width * r.height);
        }
        if (!score) return [tx, ty];
        if (score < best) {
          best = score;
          position = [tx, ty];
        }
      }
    }
    return position;
  }
  // Place a pinned card once, away from the current subject and finger.
  // On narrow screens keep the name and actions in a single strip.
  function pinPosition(x, y, w, h, left, top) {
    const avoid = [...document.querySelectorAll(
      ".hero-actions > *,#hero-title,#hero-copy,#sky-title,#sky-desc,.object-actions > *,.view-tools,.pin-label,.body-tag",
    )].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
    const anchor = {left:x-24, right:x+24, top:y-24, bottom:y+24};
    let best = Infinity, point;
    const clamp = v => Math.max(10, Math.min(innerHeight - h - 10, v));
    for (const ty of [clamp(top),clamp(y + 32),clamp(y - h - 32),clamp(innerHeight - h),10]) {
      for (const tx of [left,10,innerWidth - w - 10]) {
        const intersects = r => tx < r.right + 4 && tx+w > r.left - 4 &&
          ty < r.bottom + 4 && ty+h > r.top - 4;
        const score = (intersects(anchor) ? 100 : 0) + avoid.filter(intersects).length;
        if (score < best) { point = [tx,ty]; best = score; }
        if (!score) return point;
      }
    }
    return point;
  }
  function place(x, y, orbit) {
    const w = popup.offsetWidth,
      h = popup.offsetHeight;
    let left = Math.max(
      10,
      Math.min(
        innerWidth - w - 10,
        held ? x - w / 2 : x + w + 25 < innerWidth ? x + 17 : x - w - 17,
      ),
    );
    let top = y - h - (held ? 34 : 15);
    if (top < 10) top = y + (held ? 32 : 22);
    // On a phone prefer the reading area below the globe. Keep the
    // navigation available and avoid covering the held target.
    if (innerWidth <= 540 && innerHeight - y > h + 42)
      top = held ? Math.max(y + 32, innerHeight * .49) : y + 22;
    if (held) [left, top] = pinPosition(x, y, w, h, left, top);
    if (orbit && !held && innerWidth > 540)
      [left, top] = placeOrbit(x, y, w, h, left, top);
    popup.style.transform =
      "translate3d(" +
      Math.round(left) +
      "px," +
      Math.round(Math.max(10, Math.min(innerHeight - h - 10, top))) +
      "px,0)";
  }
  function reveal(pick, x, y, pin) {
    const { el, ids, orbit } = pick;
    const records = ids.map(id => objects.get(id)).filter(Boolean);
    const n = records[0];
    if (!n || !el.isConnected || el.closest(".flying") ||
        document.querySelector("dialog:modal")) return;
    const multiple = records.length > 1;
    held = pin;
    active = n;
    if (scene) scene.previewIds = ids;
    const type = popup.querySelector(".peek-type");
    const heading = popup.querySelector("strong");
    const data = popup.querySelector(".peek-data");
    type.textContent = orbit ? "Orbital path · schematic" :
      n.body?.letter ? exoplanetView(n.body).label : n.kind;
    heading.textContent = displayName(n);
    data.replaceChildren();
    follow.hidden = multiple || !scene?.canApproach(n.id);
    popup.querySelector(".peek-close").hidden = !pin;
    action.hidden = multiple || !groupOf(n);
    if (multiple) {
      type.textContent = orbit ? "Projected paths" : "Objects in view";
      heading.textContent = orbit ? "Orbits here" : "Nearby objects";
      for (const item of records) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = displayName(item);
        button.onclick = () => { hide(); openInfo(item.id); };
        data.append(button);
      }
    } else {
      const rows = orbit
        ? n.facts.filter(([name]) => /orbital period|semimajor|mean distance|orbit direction/i.test(name)).slice(0,2)
        : contextFacts?.(n) || n.facts.slice(0, 2);
      for (const [label, value] of rows) {
        const row = document.createElement("div"),
          dt = document.createElement("span"), dd = document.createElement("b");
        dt.textContent = label;
        dd.textContent = value;
        row.append(dt, dd);
        data.append(row);
      }
    }
    popup.classList.toggle("pinned", pin);
    // An orbit can share its planet's name and actions. Keep the path label
    // and orbital measurements visible so the two long presses are distinct.
    popup.classList.toggle("compact", pin && !orbit && !multiple && (!action.hidden || !follow.hidden));
    popup.setAttribute("aria-hidden", "false");
    place(x, y, orbit);
    popup.classList.add("shown");
    if (pin) dismissTimer = setTimeout(hide, 8500);
    else if (el === stage) {
      // Orbiting bodies can move away from a stationary cursor.
      const verify = () => {
        if (popup.matches(":hover,:focus-within")) return;
        const target = document.elementFromPoint(x,y);
        const current = target && resolve(target,x,y,false);
        if (!current || signature(current) !== key) hide();
        else checkTimer = setTimeout(verify, 200);
      };
      checkTimer = setTimeout(verify, 350);
    }
  }
  action.onclick = () => {
    const n = active;
    hide();
    if (n) openInfo(n.id);
  };
  follow.onclick = () => {
    const n = active;
    hide();
    if (n) scene.approach(n.id);
  };
  const signature = pick => (pick.orbit ? "path/" : "body/") + pick.ids.join("/");
  function leave() {
    clearTimeout(timer);
    over = null;
    // Give a mouse a short bridge from the target to the action buttons.
    if (active && !held && !leaveTimer) leaveTimer = setTimeout(hide, 210);
  }
  popup.onpointerenter = () => {
    clearTimeout(timer);
    clearTimeout(leaveTimer);
    clearTimeout(dismissTimer);
    leaveTimer = dismissTimer = null;
  };
  popup.onpointerleave = () => { if (!held) leave(); };
  function hover(e) {
    if (held || e.pointerType !== "mouse" || e.buttons || performance.now() < hoverAfter ||
        popup.contains(e.target)) return;
    clearTimeout(settled);
    const pick = resolve(e.target, e.clientX, e.clientY, false);
    if (!pick) return leave();
    const token = signature(pick);
    if (token === key && over) return;
    clearTimeout(leaveTimer);
    leaveTimer = null;
    clearTimeout(timer);
    over = pick.el;
    position = [e.clientX, e.clientY];
    timer = setTimeout(() => {
      hide();
      key = token;
      over = pick.el;
      reveal(pick, ...position, false);
    }, reduce.matches && !active ? 0 : 185);
  }
  document.addEventListener("pointerout", e => {
    if (!held && over && !over.contains(e.relatedTarget) && !popup.contains(e.relatedTarget))
      leave();
  });
  document.addEventListener("pointermove", e => {
    if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 7) hide();
    hover(e);
  }, { passive: true });
  document.addEventListener("focusin", (e) => {
    if (popup.contains(e.target)) return;
    const el = e.target.closest(selector);
    if (!el || !el.matches(":focus-visible") || !record(el)) return;
    hide();
    over = el;
    const r = el.getBoundingClientRect();
    reveal({el, ids:[record(el).id]}, r.x + r.width / 2, r.y, false);
  });
  document.addEventListener("focusout", e => {
    // A touch on the next target blurs the card just dismissed. The new
    // long press is already pending by then.
    // Some browsers also blur the last toolbar control before sending
    // the preview click, with no relatedTarget. It does not own this card.
    if (e.target !== over && !popup.contains(e.target)) return;
    if (!held && !pressed && !popup.contains(e.relatedTarget) && !popup.matches?.(":hover")) hide();
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (popup.contains(e.target)) return;
      const wasPinned = held;
      hide();
      if (wasPinned) blockedUntil = 0;
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      const pick = resolve(e.target, e.clientX, e.clientY, true);
      if (!pick) return;
      pressed = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => reveal(pick, e.clientX, e.clientY, true), 450);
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
    if (event.ctrlKey || event.metaKey || popup.contains(event.target)) return;
    hoverAfter = performance.now() + 180;
    hide();
    if (!stage?.contains(event.target)) return;
    const {clientX:x, clientY:y} = event;
    settled = setTimeout(() => {
      const target = document.elementFromPoint(x,y);
      if (!stage.contains(target)) return;
      const pick = resolve(target, x, y, false);
      if (!pick || !(pick.orbit || scene.canApproach(pick.ids[0]))) return;
      key = signature(pick);
      over = pick.el;
      reveal(pick, x, y, false);
    }, 390);
  }, { capture: true, passive: true });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });
  for (const event of ["hashchange", "resize", "pagehide", "blur"])
    window.addEventListener(event, hide);
}
