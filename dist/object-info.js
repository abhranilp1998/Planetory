import { experimentButton } from "./field-guide.js";
import { exoplanetView } from "./materials.js";
import { bindPreview } from "./model-preview.js";
import { figure } from "./orientation.js";
import { makeTransit } from "./transit.js";
import { stellarComparison } from "./stellar-comparison.js";
import { icon } from "./icons.js";
import { objects } from "./cosmic-objects.js";
import {
  fmt,
  groups,
  groupOf,
  infoLabel,
  displayName,
  factsFor,
  notesFor,
  representation,
  axisTrace,
  referencesFor,
  relatedObjects,
  defaultPeer,
  comparisonRows,
  comparisonText,
  orbitCaveat,
  orbitReading,
} from "./object-details.js";

const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const glyph = (id) => {
  const el = node("i");
  el.innerHTML = icon(id);
  return el;
};
const button = (label, cls, click, iconId) => {
  const el = node("button", cls);
  el.type = "button";
  if (iconId) el.append(glyph(iconId));
  if (cls === "oi-icon") {
    el.setAttribute("aria-label", label);
    el.title = label;
  } else el.append(label);
  el.onclick = click;
  return el;
};
const byId = (id) => objects.get(id);
const portrait = (n) => {
  const el = node("span", "oi-portrait");
  el.setAttribute("aria-hidden", "true");
  if (n.body && figure(n.id).outer) {
    el.classList.add("oi-ringed");
    el.style.setProperty("--scale", figure(n.id).outer);
  }
  const canvas = node("canvas");
  el.append(canvas);
  bindPreview(canvas, n);
  return el;
};

export class ObjectInfo {
  constructor({ deep = false, sceneId, viewImage }) {
    this.deep = deep;
    this.epoch = Date.now();
    this.live = true;
    this.sceneId = sceneId;
    this.viewImage = viewImage;
    this.dialog = node("dialog", "oi-dialog");
    this.dialog.setAttribute("aria-labelledby", "oi-name");
    this.dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    this.dialog.addEventListener("click", (e) => {
      if (e.target !== this.dialog) return;
      const r = this.dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        this.close();
    });
    // A wide screen has room for an inspector and an active viewport.
    // Only the full-width phone sheet is modal.
    this.compact = matchMedia("(max-width:600px)");
    this.compact.addEventListener("change", () => {
      if (!this.opened || this.dialog.classList.contains("oi-leave")) return;
      const focus = this.dialog.contains(document.activeElement)
        ? document.activeElement
        : null;
      const scroll = this.content.scrollTop;
      this.dialog.close();
      this.showPanel();
      focus?.focus({ preventScroll: true });
      this.content.scrollTop = scroll;
    });
    window.addEventListener("keydown", (e) => {
      if (
        e.key === "Escape" &&
        this.opened &&
        !document.querySelector("dialog:modal") &&
        !e.defaultPrevented
      ) {
        e.preventDefault();
        this.close();
      }
    });
    // A tap on the sky dismisses the inspector. Dragging anywhere in the
    // viewport, tapping an object or using the camera keeps it available.
    let skyPress;
    document.addEventListener(
      "pointerdown",
      (e) => {
        skyPress = null;
        if (
          !this.opened ||
          this.compact.matches ||
          e.button !== 0 ||
          !e.isPrimary
        )
          return;
        if (
          !e.target.closest("#main,#sky-stage") ||
          e.target.closest("button, a, input, details, .body-tag, .map-pin")
        )
          return;
        skyPress = { id: e.pointerId, x: e.clientX, y: e.clientY };
      },
      true,
    );
    document.addEventListener(
      "pointerup",
      (e) => {
        if (skyPress?.id !== e.pointerId) return;
        if (Math.hypot(e.clientX - skyPress.x, e.clientY - skyPress.y) < 4)
          this.close();
        skyPress = null;
      },
      true,
    );
    document.body.append(this.dialog);
    window.addEventListener("pagehide", () => this.close(true));
  }
  get opened() {
    return this.dialog.open;
  }
  showPanel() {
    if (this.compact.matches) this.dialog.showModal();
    else this.dialog.show();
  }
  // Follow the next planet or galaxy when stepping through a collection.
  // Related objects opened independently should never silently change identity.
  syncScene(previousId) {
    if (!this.opened) return;
    const current = byId(this.sceneId());
    if (
      !current ||
      !previousId ||
      this.state.id !== previousId ||
      this.compact.matches ||
      this.dialog.classList.contains("oi-leave") ||
      groupOf(current) !== groupOf(byId(previousId))
    ) {
      this.close(true);
      return;
    }
    const { section, peer } = this.state;
    this.stack = [];
    this.show({
      id: current.id,
      section,
      peer: peer === current.id ? previousId : peer,
    });
  }
  // The Explorer header and the readout use one sample even at 86,400×.
  syncTime(epoch, live) {
    this.epoch = epoch;
    this.live = live;
    this.refreshReading?.();
  }
  clearClock() {
    clearInterval(this.timer);
    this.refreshReading = null;
  }
  close(immediate = false) {
    if (!this.opened) return;
    this.clearClock();
    const finish = () => {
      this.dialog.close();
      this.dialog.classList.remove("oi-leave");
    };
    if (immediate || matchMedia("(prefers-reduced-motion:reduce)").matches) {
      finish();
      return;
    }
    if (this.dialog.classList.contains("oi-leave")) return;
    this.dialog.classList.add("oi-leave");
    const exit = this.dialog
      .getAnimations()
      .find((a) => a.animationName === "oi-leave");
    if (exit) exit.finished.then(finish, () => {});
    else finish();
  }
  open(id, section = "Overview") {
    if (!byId(id) || !groupOf(byId(id))) return;
    if (this.opened && !this.dialog.classList.contains("oi-leave")) {
      if (this.state.id === id && this.state.section === section)
        return this.close();
      if (this.state.id !== id) return this.next(id);
    }
    this.stack = [];
    this.show({ id, section });
  }
  next(id) {
    this.state.scroll = this.content.scrollTop;
    this.stack.push(this.state);
    this.show({ id, section: "Overview" });
  }
  show(state) {
    this.dialog.classList.remove("oi-leave");
    this.state = state;
    this.clearClock();
    const n = byId(state.id),
      header = node("header", "oi-top");
    if (this.stack.length)
      header.append(
        button(
          "Back to previous info",
          "oi-icon",
          () => this.show(this.stack.pop()),
          "back",
        ),
      );
    const badge = node("span", "oi-mark", n ? infoLabel(n) : "Orbital Atlas");
    if (!this.stack.length) badge.prepend(glyph("scope"));
    header.append(badge);
    if (n) {
      const lookup = button("Quick jump", "oi-icon", null, "search");
      lookup.dataset.atlasOpen = "search";
      lookup.setAttribute("aria-haspopup", "dialog");
      header.append(lookup);
    }
    const contents = button("Contents", "oi-icon", null, "book");
    contents.dataset.atlasOpen = "contents";
    contents.setAttribute("aria-haspopup", "dialog");
    header.append(contents);
    const close = button("Close info", "oi-icon", () => this.close(), "close");
    header.append(close);
    const title = node("h2", "", n ? displayName(n) : "Find an object");
    title.id = "oi-name";
    title.tabIndex = -1;
    const hero = node("div", "oi-heading");
    if (n) {
      const intro = node("div");
      intro.append(
        node(
          "span",
          "oi-type",
          n.body?.letter ? "Exoplanet · " + exoplanetView(n.body).label : n.kind,
        ),
        title,
      );
      hero.append(intro, portrait(n));
    } else hero.append(title);
    this.content = node("div", "oi-content");
    this.content.setAttribute("role", "region");
    this.content.setAttribute(
      "aria-label",
      n ? displayName(n) + " information" : "Object results",
    );
    this.content.tabIndex = 0;
    this.dialog.replaceChildren(header, hero);
    if (n) {
      const tabs = node("nav", "oi-tabs");
      tabs.setAttribute("aria-label", "Information sections");
      for (const key of ["Overview", "Compare", "Related", "Sources"]) {
        const tab = button(key, "", () => {
          if (this.state.section === key) return;
          this.state.section = key;
          this.renderBody(n);
        });
        tabs.append(tab);
      }
      this.tabs = tabs;
      this.dialog.append(tabs, this.content, this.footer(n));
      this.renderBody(n);
    }
    if (!this.opened) this.showPanel();
    title.focus({ preventScroll: true });
    this.content.scrollTop = state.scroll || 0;
  }
  footer(n) {
    const foot = node("footer", "oi-footer");
    const current = this.sceneId() === n.id;
    let href, label;
    if (current && this.deep && n.image) {
      label = "Full image";
    } else if (n.body && !n.satellite && (!current || this.deep)) {
      href = "./#/planet/" + n.id;
      label = "Open " + n.name + " page";
    } else if (n.system && (!current || this.deep)) {
      href = "./#/system/" + n.id;
      label = "Open orbit map";
    } else if (this.deep && current) {
      href = "#" + n.parent;
      label = "Explore " + displayName(byId(n.parent));
    } else {
      href = (this.deep ? "" : "./cosmos.html") + "#" + n.id;
      label = current ? "View in Deep Sky" : "View " + n.name;
    }
    const go = node(href ? "a" : "button", "oi-go", label);
    if (href) go.href = href;
    go.append(glyph("forward"));
    go.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      this.close(true);
      if (!href) this.viewImage();
    };
    foot.append(go);
    return foot;
  }
  list(items) {
    const list = node("div", "oi-list");
    for (const o of items) {
      const item = node("button", "oi-row");
      const text = node("span");
      const sub = o.system
        ? o.system.planets.length + " planets"
        : o.body && !o.satellite
          ? o.kind + " · " + fmt(o.body.periodDays) + " d per orbit"
          : o.kind;
      text.append(node("b", "", displayName(o)), node("small", "", sub));
      item.append(portrait(o), text, glyph("forward"));
      item.setAttribute("aria-label", "Info about " + displayName(o));
      item.onclick = () => this.next(o.id);
      list.append(item);
    }
    this.content.append(list);
  }
  renderBody(n) {
    this.clearClock();
    const { section } = this.state;
    this.content.scrollTop = 0;
    this.content.replaceChildren();
    for (const b of this.tabs.children)
      b.setAttribute("aria-pressed", String(b.textContent === section));
    if (section === "Overview") this.overview(n);
    if (section === "Compare") this.compare(n);
    if (section === "Related") {
      this.content.append(
        node(
          "p",
          "oi-caption",
          n.system
            ? "Central star, planets and other systems"
            : "Select an object to read its profile.",
        ),
      );
      this.list(relatedObjects(n).map(byId));
    }
    if (section === "Sources") {
      if (axisTrace(n)) this.content.append(orbitExperiment(n));
      this.content.append(node("p", "", notesFor(n)));
      for (const [title, href] of referencesFor(n)) {
        const a = node("a", "oi-ref", title);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.href = href;
        a.append(glyph("external"));
        this.content.append(a);
      }
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.content.animate(
        [
          { opacity: 0.1, translate: "0 5px" },
          { opacity: 1, translate: "0" },
        ],
        { duration: 210, easing: "ease-out" },
      );
  }
  overview(n) {
    this.content.append(node("p", "oi-description", n.description));
    if (n.id === "moon") {
      const descent = experimentButton("tycho","Explore Tycho crater");
      descent.dataset.start = "moon";
      this.content.append(descent);
    }
    const model = representation(n);
    if (model) {
      const disclosure = node("details", "oi-evidence");
      disclosure.append(node("summary", "", model[0] + " · What can I infer?"),
        node("p", "oi-caption", model[1]));
      this.content.append(disclosure);
    }
    if (n.skyPair) this.content.append(stellarComparison(n.skyPair));
    if (n.body?.letter)
      this.content.append(makeTransit(n.body, byId(n.parent).system));
    if (n.body && !n.satellite) this.sunlight(n);
    const caveat = orbitCaveat(n);
    if (caveat) this.content.append(node("p", "oi-caption", caveat));
    if (n.system) {
      const lineup = node("div", "oi-lineup");
      lineup.append(
        node("span", "oi-type", "Star and planets · orbital order"),
      );
      const strip = node("div");
      for (const id of [n.starId, ...n.system.planets.map((p) => p.id)]) {
        const obj = byId(id);
        const pick = node("button");
        const label =
          obj.body?.letter ||
          (obj.starType && n.id !== "sol" ? "Star" : obj.name.slice(0, 3));
        pick.append(portrait(obj), node("small", "", label));
        pick.title = obj.name;
        pick.setAttribute("aria-label", "Info about " + obj.name);
        pick.onclick = () => this.next(obj.id);
        strip.append(pick);
      }
      lineup.append(strip);
      this.content.append(lineup);
    }
    const facts = node("dl", "oi-data");
    for (const [key, value] of factsFor(n)) {
      const pair = node("div");
      pair.append(node("dt", "", key), node("dd", "", value));
      facts.append(pair);
    }
    this.content.append(facts);
    if (n.id === "earth") this.list([byId("moon"), byId("sun")]);
    else if (n.asteroid) this.list([byId("sol"), byId("sun")]);
    else if (n.body || n.satellite)
      this.list([
        ...n.children.filter((id) => byId(id).satellite).map(byId),
        byId(n.parent),
      ]);
    else if (n.starType || n.category === "galaxies")
      this.list(relatedObjects(n).slice(0, 2).map(byId));
  }
  sunlight(n) {
    const box = node("div", "oi-light");
    const heading = node(
      "div",
      "oi-type",
      n.body.letter
        ? "Starlight · orbital estimate"
        : "Sunlight · orbital model",
    );
    const value = node("strong"),
      distance = node("span"),
      stamp = node("span");
    heading.append(stamp);
    const values = node("div", "oi-values");
    values.append(value, distance);
    const ray = node("div", "oi-ray");
    ray.style.setProperty("--tone", n.body.color);
    ray.append(node("i"));
    box.append(heading, values, ray);
    this.content.append(box);
    const update = () => {
      const epoch = this.deep ? Date.now() : this.epoch,
        reading = orbitReading(n, epoch);
      value.textContent = reading.duration;
      distance.textContent = fmt(reading.km / 1e6, 3) + " million km";
      if (!n.body.letter) {
        const iso = new Date(epoch).toISOString();
        stamp.textContent =
          (!this.live
            ? iso.slice(0, 16).replace("T", " ")
            : iso.slice(11, 19)) + " UTC";
      }
    };
    update();
    if (!n.body.letter) {
      if (this.deep) this.timer = setInterval(update, 1000);
      else this.refreshReading = update;
    }
  }
  compare(n) {
    const controls = node("label", "oi-compare-with", "Compare with");
    const select = node("select");
    select.setAttribute("aria-label", "Compare with");
    for (const id of groups[groupOf(n)]) {
      if (id === n.id) continue;
      const option = node("option", "", displayName(byId(id)));
      option.value = id;
      select.append(option);
    }
    select.value = this.state.peer || defaultPeer(n);
    controls.append(select);
    const result = node("div", "oi-result");
    result.setAttribute("aria-live", "polite");
    this.content.append(controls, result);
    const change = () => {
      const peer = byId(select.value);
      this.state.peer = peer.id;
      const pair = node("div", "oi-pair");
      for (const item of [n, peer]) {
        const figure = node("div"),
          holder = node("div", "oi-holder"),
          disc = portrait(item);
        if (n.body && !n.satellite) {
          const relative =
            item.body.diameterKm /
            Math.max(n.body.diameterKm, peer.body.diameterKm);
          disc.style.setProperty("--ratio", relative);
          disc.classList.add("oi-scaled");
        }
        holder.append(disc);
        figure.append(holder, node("b", "", displayName(item)));
        const evidence = representation(item);
        if (evidence) figure.append(node("small","oi-source-type",evidence[0]));
        pair.append(figure);
      }
      result.replaceChildren(pair);
      result.append(node("p", "oi-caption", comparisonText(n, peer)));
      const stats = node("table", "oi-stats");
      const first = comparisonRows(n),
        second = comparisonRows(peer);
      for (const [i, [key, value]] of first.entries()) {
        const row = node("tr");
        row.append(
          node("td", "", value),
          node("th", "", key),
          node("td", "", second[i][1]),
        );
        stats.append(row);
      }
      result.append(stats);
      const open = button("Info about " + displayName(peer), "oi-ref", () =>
        this.next(peer.id),
      );
      open.append(glyph("forward"));
      result.append(open);
    };
    select.onchange = change;
    change();
  }
}

function orbitExperiment(n) {
  const card = node("details","oi-evidence");
  const source = axisTrace(n);
  const reading = node("output","oi-caption");
  const input = node("input");
  Object.assign(input,{type:"range",min:-100,max:100,value:0});
  input.setAttribute("aria-label","Vary mass and period across quoted limits");
  input.hidden = !source.supported;
  const reset = node("button","atlas-button","Original inputs");
  reset.hidden = input.hidden;
  const render = () => {
    const {mass,days,axis} = axisTrace(n,Number(input.value)/100);
    reading.textContent = Number(mass.toPrecision(7)) + " solar masses · " +
      Number(days.toPrecision(8)) + " days → " + axis.toFixed(6) + " AU";
    input.setAttribute("aria-valuetext",reading.textContent);
  };
  input.oninput = render;
  reset.onclick = () => { input.value = 0; render(); };
  render();
  card.append(node("summary","","Trace this orbit"),
    node("p","oi-caption","Period from " + source.source + ". Stellar mass from " + source.massSource +
      ". The catalog lists " + source.archived + " AU. The map uses a common mass for this system."),
    node("p","oi-caption","Convert days to seconds. Multiply 1.3271244 × 10²⁰ by the stellar mass in solar units and by (seconds ÷ 2π)². Take the cube root and divide by 149,597,870,700 to get AU."),
    reading,input,reset,node("p","oi-caption",source.supported ?
      "Move both inputs together within their quoted limits. This exercise leaves the map unchanged." :
      "Input uncertainties are incomplete. Only the central estimate is shown."));
  return card;
}
