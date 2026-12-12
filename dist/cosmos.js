import { objects, defaultChild, pathTo } from "./cosmic-objects.js";
import { CosmicScene } from "./cosmic-scene.js";
import { SolarTelemetry } from "./solar-telemetry.js";
import { applyIcons, icon } from "./icons.js";
const $ = (selector) => document.querySelector(selector);
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
const link = (text, href) => {
  const a = make("a", "", text);
  a.href = href;
  return a;
};
const stage = $("#sky-stage"),
  dialog = $("#sky-dialog"),
  sheet = $("#sheet-content");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const visited = new Map();
let current = null,
  routeToken = 0,
  panel = "",
  returnFocus = null;
const scene = new CosmicScene(stage, travel);
applyIcons();
try {
  const prior = sessionStorage.getItem("atlas-explorer-location");
  if (
    /^#\/(explorer|systems|phenomena|(?:planet|local|system|shower)\/[a-z0-9-]+)$/.test(
      prior,
    )
  )
    $("#exit-atlas").href = "./" + prior;
} catch {}
function preferred(id) {
  return visited.get(id) || defaultChild(id);
}
function go(id) {
  if (objects.has(id) && current?.id !== id) location.hash = id;
}
function travel(direction) {
  if (!current) return;
  const id = direction > 0 ? preferred(current.id) : current.parent;
  if (id) {
    scene.lockUntil = performance.now() + 700;
    go(id);
  } else scene.changeZoom(direction > 0 ? 1.25 : 0.82, false);
}
function recordForHash() {
  return objects.get(location.hash.slice(1)) || objects.get("milky-way");
}
const labelFor = (node) =>
  node.id === "universe"
    ? "Universe"
    : node.id === "local-group"
      ? "Group"
      : node.kind === "Galaxy"
        ? "Galaxy"
        : node.system
          ? "System"
          : node.body
            ? "Planet"
            : node.scaleFactor
              ? "Model"
              : node.id === "solar-neighborhood"
                ? "Stars"
                : "Region";
function routeNavigation(node) {
  const path = pathTo(node.id);
  path.slice(1).forEach((item) => visited.set(item.parent, item.id));
  const crumbs = $("#ancestry");
  crumbs.replaceChildren();
  const short = path.length > 4 ? [path[0], ...path.slice(-3)] : path;
  short.forEach((p) => {
    const last = p === node;
    const crumb = last ? make("span", "", p.name) : link(p.name, "#" + p.id);
    if (last) crumb.setAttribute("aria-current", "page");
    crumbs.append(crumb);
  });
  const trail = [...path];
  let child = preferred(node.id);
  while (child) {
    const obj = objects.get(child);
    trail.push(obj);
    child = preferred(child);
  }
  const rail = $("#scale-path");
  rail.replaceChildren();
  for (const p of trail) {
    const a = link(labelFor(p), "#" + p.id);
    a.title = p.name;
    a.setAttribute("aria-label", labelFor(p) + " · " + p.name);
    if (p === node) a.setAttribute("aria-current", "step");
    rail.append(a);
  }
}
function paintRoute(node) {
  current = node;
  scene.set(node);
  routeNavigation(node);
  stage.dataset.model = String(Boolean(node.scaleFactor));
  document.title = node.name + " · Deep Sky · Orbital Atlas";
  $("#sky-title").textContent = node.name;
  $("#sky-kind").textContent =
    node.id === "milky-way" ? "Barred spiral galaxy" : node.kind;
  $("#sky-desc").textContent = node.description;
  const dest = preferred(node.id);
  const a = $("#enter-object");
  const action = node.body
    ? "Open planet page"
    : node.scaleFactor
      ? "Compare expansion models"
      : node.id === "milky-way" && dest === "solar-neighborhood"
        ? "Explore star systems"
        : dest
          ? "Enter " + objects.get(dest).name
          : "Back to " + objects.get(node.parent).name;
  a.href = node.body
    ? "./#/planet/" + node.id
    : "#" +
      (node.scaleFactor
        ? node.id === "matter-only"
          ? "vacuum-only"
          : "matter-only"
        : dest || node.parent);
  a.querySelector("span").textContent = action;
  $("#wider").disabled = !node.parent;
  $("#closer").disabled = !node.children.length && scene.zoom >= 2.75;
  $("#model-time").hidden = !node.scaleFactor;
  if (node.scaleFactor) {
    $("#epoch").value = 1;
    updateEpoch();
  }
  const hint = $("#view-hint");
  hint.replaceChildren();
  hint.append(
    make("b", "", node.medium || node.evidence),
    document.createTextNode(
      node.body
        ? "Drag to rotate · Scroll to zoom"
        : "Drag to pan · Scroll to travel",
    ),
  );
  $("#sky-status").textContent = "Viewing " + node.name;
  $("#subject").classList.remove("entering");
  void $("#subject").offsetWidth;
  $("#subject").classList.add("entering");
}
async function route() {
  const id = ++routeToken,
    node = recordForHash();
  if (!objects.has(location.hash.slice(1)))
    history.replaceState(null, "", "#milky-way");
  if (dialog.open) dialog.close();
  if (current && current !== node && !reduce.matches) {
    stage.dataset.direction =
      pathTo(node.id).length < pathTo(current.id).length ? "out" : "in";
    stage.classList.add("departing");
    await new Promise((resolve) => setTimeout(resolve, 170));
  }
  if (id !== routeToken) return;
  paintRoute(node);
  stage.classList.remove("departing");
}
function updateEpoch() {
  if (!current?.scaleFactor) return;
  scene.epoch = Number($("#epoch").value);
  $("#epoch-value").textContent = scene.epoch.toFixed(2) + " tᵣ";
  $("#factor").textContent = current.scaleFactor(scene.epoch).toFixed(3);
}
$("#epoch").addEventListener("input", updateEpoch);
$("#wider").onclick = () => travel(-1);
$("#closer").onclick = () => travel(1);
$("#center").onclick = () => {
  scene.center();
  $("#sky-status").textContent = "View centered";
};
const detailsTable = (facts) => {
  const dl = make("dl");
  facts.forEach(([k, v]) => {
    const row = make("div");
    row.append(make("dt", "", k), make("dd", "", v));
    dl.append(row);
  });
  return dl;
};
function sources(links) {
  const group = make("div", "sources");
  for (const [label, url] of links) {
    const a = link(label + " ↗", url);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    group.append(a);
  }
  return group;
}
function title(text) {
  const h = make("h2", "", text);
  h.id = "sheet-title";
  return h;
}
function showPanel(kind) {
  returnFocus = document.activeElement;
  panel = kind;
  renderPanel();
  if (!dialog.open) dialog.showModal();
  if (kind === "index") $("#object-query").focus();
  else $("#close-sheet").focus();
}
function renderPanel() {
  if (panel === "telemetry") {
    const d = telemetry.details();
    sheet.replaceChildren(
      title("Solar wind"),
      make("p", "", d.description),
      detailsTable(d.facts),
      make("p", "", d.note),
      sources(d.links),
    );
    return;
  }
  if (panel === "notes") {
    const n = current;
    const references = [
      [n.sourceLabel, n.source],
      ...(n.additionalSources || []),
    ];
    if (n.imageSource)
      references.push([n.medium + " · " + n.credit, n.imageSource]);
    if (n.body && !n.body.letter)
      references.push([
        "Planet textures · Solar System Scope",
        "https://www.solarsystemscope.com/textures/",
      ]);
    const notes = [n.evidence + ".", n.normalization];
    if (n.id === "universe")
      notes.push(
        "The cosmic web is a schematic. The two model destinations let you compare idealized expansion histories.",
      );
    else if (n.children.length && !n.system)
      notes.push(
        "Map markers guide navigation. Their on-screen spacing is schematic.",
      );
    else if (n.system)
      notes.push(
        "Orbits use current UTC. Orbital spacing is compressed for visibility.",
      );
    if (n.body?.letter)
      notes.push("Surface colors and features are artistic reconstructions.");
    sheet.replaceChildren(
      title(n.name + " field notes"),
      make("p", "", n.description),
      detailsTable(n.facts),
      make("p", "", notes.filter(Boolean).join(" ")),
      sources(references),
    );
    return;
  }
  const query = make("input", "index-search");
  query.type = "search";
  query.autocomplete = "off";
  query.id = "object-query";
  query.placeholder = "Find a planet, galaxy, or model";
  query.setAttribute("aria-label", "Search objects");
  const list = make("div", "index-list");
  function matches() {
    const q = query.value.trim().toLocaleLowerCase();
    const fragment = document.createDocumentFragment();
    for (const n of objects.values()) {
      if (
        ![n.name, n.kind, n.id, ...n.facts.flat()]
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
        continue;
      const a = link(n.name, "#" + n.id);
      a.append(make("small", "", n.kind));
      a.onclick = () => dialog.close();
      fragment.append(a);
    }
    if (!fragment.childElementCount)
      fragment.append(make("p", "", "No matching objects."));
    list.replaceChildren(fragment);
  }
  query.oninput = matches;
  query.onkeydown = (e) => {
    if (e.key === "Enter") list.querySelector("a")?.click();
  };
  matches();
  sheet.replaceChildren(title("Object index"), query, list);
}
$("#notes-open").onclick = () => showPanel("notes");
$("#index-open").onclick = () => showPanel("index");
$("#signal").onclick = () => showPanel("telemetry");
$("#close-sheet").onclick = () => dialog.close();
dialog.addEventListener("close", () => {
  panel = "";
  returnFocus?.focus?.({ preventScroll: true });
});
dialog.addEventListener("click", (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    dialog.close();
});
$("#full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("#sky-status").textContent = "Fullscreen is unavailable in this browser.";
  }
};
if (!document.documentElement.requestFullscreen) $("#full").hidden = true;
document.addEventListener("fullscreenchange", () => {
  const on = Boolean(document.fullscreenElement);
  $("#full").setAttribute(
    "aria-label",
    on ? "Exit fullscreen" : "Enter fullscreen",
  );
  $("#full").innerHTML = icon(on ? "collapse" : "expand");
});
document.addEventListener("keydown", (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    dialog.open ||
    e.target.matches("input,textarea")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    showPanel("index");
  } else if (["+", "=", "-", "_"].includes(e.key)) {
    e.preventDefault();
    travel(["+", "="].includes(e.key) ? 1 : -1);
  }
});
const telemetry = new SolarTelemetry(() => {
  if (panel === "telemetry") renderPanel();
});
window.addEventListener("hashchange", route);
route();
