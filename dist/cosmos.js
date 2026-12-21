import {rememberVisit} from "./saved-places.js";
import { bindTouchButton } from "./touch-button.js";
import { rotationControls } from "./auto-rotate.js";
import "./atlas-directory.js";
import { finishStartup } from "./navigation.js";
import { solarLayerNames } from "./solar-layers.js";
import { setAirGuide } from "./air-guide.js";
import { paintScale, scaleFor } from "./object-scale.js";
import {
  objects,
  sourceFileFor,
  defaultChild,
  pathTo,
  modelNames,
  starIds,
  galaxyIds,
  fieldIds,
} from "./cosmic-objects.js";
import { polarNote, polarMoon } from "./polar-surface.js";
import { exoplanetView } from "./materials.js";
import { redshiftFields, redshiftCount } from "./redshift-field.js";
import { hasVolume, volumeNote } from "./volumes.js";
import { smallModel, smallSources, smallNote } from "./model-view.js";
import { turn } from "./orientation.js";
import { galaxyGuide } from "./galaxy-guide.js";
import { createEncounters, belt } from "./small-encounters.js";
import { ObjectInfo } from "./object-info.js";
import { installPreviews } from "./preview.js";
import { setupFeedback } from "./feedback.js";
import { infoLabel, groupOf, displayName } from "./object-details.js";
import { frameCheck } from "./frame-check.js";
import { nightControls } from "./night-controls.js";
import { direction } from "./horizon.js";
import { clusterIds } from "./cluster-catalog.js";
import { loadCluster } from "./cluster-view.js";
import { installBlast } from "./blast.js";
import { CosmicScene } from "./cosmic-scene.js";
import {
  chartFor,
  measure,
  shortName,
  pageCount,
  batchSize,
} from "./sky-layout.js";
import { SolarTelemetry } from "./solar-telemetry.js";
import { applyIcons, icon } from "./icons.js";

const $ = (s) => document.querySelector(s);
function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
const link = (text, href) => {
  const a = make("a", "", text);
  a.href = href;
  return a;
};
const stage = $("#sky-stage"),
  dialog = $("#sky-dialog"),
  sheet = $("#sheet-content"),
  app = $(".observatory");
const visited = new Map(),
  origins = new Map();
let current,
  related = [],
  panel = "",
  returnFocus = null;
const info = new ObjectInfo({
  deep: true,
  sceneId: () => current?.id,
  viewImage: () => inspect(true),
});
function showObject(id = current.id) {
  // The URL changes before the browser dispatches hashchange. Keep an
  // immediate Info action attached to the destination, never the old scene.
  const destination = location.hash.slice(1).split("?")[0];
  if (!tour && id === current.id && destination !== id && objects.has(destination)) {
    window.addEventListener("hashchange", () => {
      if (current.id === destination && !info.opened && !document.querySelector("dialog:modal"))
        showObject(destination);
    }, {once:true});
    return;
  }
  endTour();
  if (groupOf(objects.get(id))) info.open(id);
  else if (id === current.id) showPanel("notes");
}
const scene = new CosmicScene(
  stage,
  travel,
  () => endTour(),
  (zoom, limit) => {
    stage.classList.toggle("stellar-close", !!current?.starType && zoom >= 1.6);
    $("#wider").disabled = !current?.parent && zoom <= 1;
    $("#closer").disabled = zoom >= limit;
    $("#photo-smaller").disabled = zoom <= 1;
    $("#photo-larger").disabled = zoom >= limit;
  },
  showObject,
);
scene.sequence = installBlast(scene);
scene.encounters = createEncounters(() => {
  endTour();
  if (current?.id !== "sol") go("sol");
  else if (scene.goalZoom > 1) scene.center();
});
const checkButton = frameCheck(scene, dialog);
const night = nightControls({ scene, showPanel, dialog, title, make, targetList, objects, displayName });
const layerToggle = $("#layer-toggle"),
  layers = $("#sky-layers");
function showLayers(open) {
  layerToggle.setAttribute("aria-expanded", String(open));
  layers.hidden = !open;
}
layerToggle.onclick = () => showLayers(layers.hidden);
layers.onkeydown = (event) => {
  if (event.key === "Escape") {
    event.stopPropagation();
    showLayers(false);
    layerToggle.focus();
  }
};
for (const input of layers.querySelectorAll("input"))
  input.onchange = () => {
    scene.constellations.layers[input.dataset.layer] = input.checked;
    scene.draw(performance.now());
  };
$("#retry-layers").onclick = () => {
  scene.constellations.retry();
  layerToggle.focus();
};
scene.onConstellationState = (status) => {
  $("#sky-layer-status").textContent =
    status === "loading"
      ? "Loading constellation data…"
      : status === "unavailable"
        ? "Constellation data unavailable"
        : "";
  $("#retry-layers").hidden = status !== "unavailable";
};
let selection;
let clusterSelection;
scene.chooseClusterStars = (stars) => {
  clusterSelection = stars;
  showPanel(stars.length === 1 ? "member" : "cluster-nearby");
};
scene.chooseStars = (ids, x, y) => {
  selection = { ids, x, y };
  showPanel("nearby");
};
let tour = null,
  tourFrame = 0;
const routes = {
  "star-chart": [
    "polaris",
    "vega",
    "rigel",
    "antares",
    "sirius",
    "betelgeuse",
    "fomalhaut",
  ],
  moons: objects.get("moons").children,
  asteroids: objects.get("asteroids").children,
  "black-holes": ["milky-way", "galactic-center", "sgr-a", "m87", "m87-star"],
  universe: [
    "whirlpool",
    "sombrero",
    "cartwheel",
    "smacs-0723",
    "local-group",
    "milky-way",
    "stars",
    "betelgeuse",
    "solar-neighborhood",
    "sol",
    "earth",
  ],
  galaxies: [
    "whirlpool",
    "cigar",
    "centaurus-a",
    "m87",
    "cartwheel",
    "stephans-quintet",
    "ngc-1300",
    "andromeda",
  ],
  stars: [
    "sun",
    "proxima-centauri",
    "sirius",
    "betelgeuse",
    "rigel",
    "polaris",
    "crab-pulsar",
  ],
  supernovae: objects.get("supernovae").children,
  fields: ["cassiopeia-a","sn-1987a","jades", "smacs-0723", "hudf", "veil"],
  "solar-neighborhood": [
    "trappist-1",
    "trappist-1-e",
    "kepler-186",
    "kepler-186-f",
    "sol",
    "saturn",
    "earth",
  ],
  "local-group": [
    "andromeda",
    "ngc-206",
    "triangulum",
    "ngc-604",
    "lmc",
    "tarantula",
    "milky-way",
  ],
};
applyIcons();
installPreviews(showObject, (n) => {
  const target = scene.night && scene.points.get(n.id);
  if (target)
    return [
      ["Altitude", target.altitude.toFixed(1) + "°"],
      [
        "Azimuth",
        ((Math.round(target.azimuth * 10) % 3600) / 10).toFixed(1) + "°",
      ],
    ];
}, scene);
setupFeedback(() => {
  endTour();
  info.close(true);
  return { topic: displayName(current), file: sourceFileFor(current) };
});
try {
  const prior = sessionStorage.getItem("atlas-explorer-location");
  if (
    /^#\/(explorer|systems|phenomena|(?:planet|local|system|shower)\/[a-z0-9-]+)$/.test(
      prior,
    )
  )
    $("#exit-atlas").href = "./" + prior;
} catch {}
for (const [id, label] of modelNames)
  $("#model-picks").append(link(label, "#" + id));
function preferred(id) {
  if (id === "night-sky" || objects.get(id)?.body) return undefined;
  const last = visited.get(id);
  if (objects.get(id)?.system && objects.get(last)?.starType)
    return defaultChild(id);
  // Keep the scale controls anchored to a physical route into the Local Group.
  if (id === "universe" || id === "local-group" || id === "milky-way")
    return defaultChild(id);
  return last || defaultChild(id);
}
function go(id) {
  if (!objects.has(id) || current?.id === id) return;
  location.hash = id;
}
function travel(direction, target) {
  if (!current) return;
  endTour();
  if (
    !target &&
    (direction > 0 || scene.goalZoom > 1.001 || scene.inspecting)
  ) {
    const amount = scene.polar ? 1.6 : 1.38;
    scene.changeZoom(
      direction > 0 ? amount : Math.max(1 / amount, 1 / scene.goalZoom),
      undefined,
      undefined,
      direction > 0 && !scene.inspecting,
      undefined,
      0,
      scene.hovered,
    );
    return;
  }
  const id =
    direction > 0
      ? target || preferred(current.id)
      : origins.get(current.id) || current.companionOf || current.parent;
  if (id && !scene.inspecting) go(id);
  else
    scene.changeZoom(direction > 0 ? 1.38 : 0.76, undefined, undefined, false);
}
function labelFor(n) {
  if (n.remnant || n.id === "supernovae") return n.name;
  if (n.cluster || n.id === "clusters") return n.name;
  if (n.scaleFactor) return "Model";
  if (
    [
      "worlds",
      "moons",
      "asteroids",
      "black-holes",
      "star-chart",
      "night-sky",
    ].includes(n.id) ||
    n.category === "black-holes"
  )
    return n.name;
  if (n.body || n.satellite || n.asteroid) return n.name;
  if (n.starType)
    return n.id !== "sun" && objects.get(n.parent)?.system
      ? "Host star"
      : shortName(n);
  if (n.system) return n.id === "sol" ? "Solar System" : n.name;
  if (n.category === "galaxies")
    return n.id === "stephans-quintet"
      ? "Group"
      : n.parent === "galaxies"
        ? shortName(n)
        : "Galaxy";
  if (n.category === "fields") return n.id === "veil" ? "Nebula" : "Deep field";
  return (
    {
      universe: "Universe",
      "local-group": "Group",
      "solar-neighborhood": "Systems",
      stars: "Stars",
      fields: "Telescope",
      galaxies: "Galaxies",
    }[n.id] || "Region"
  );
}
function channel(n) {
  if (n.remnant || n.id === "supernovae") return "fields";
  if (n.cluster || n.id === "clusters") return "stars";
  if (
    [
      "worlds",
      "moons",
      "asteroids",
      "black-holes",
      "star-chart",
      "night-sky",
    ].includes(n.id) ||
    n.category === "black-holes" ||
    n.asteroid ||
    n.satellite ||
    ["worlds", "moons", "asteroids", "star-chart", "night-sky"].includes(
      origins.get(n.id),
    )
  )
    return "universe";
  if (n.scaleFactor) return "lambda-cdm";
  if (n.body || n.system || n.id === "solar-neighborhood")
    return "solar-neighborhood";
  if (n.category) return n.category;
  if (n.id === "local-group") return "galaxies";
  return n.id;
}
function navigation(n) {
  const path = pathTo(n.id);
  path.slice(1).forEach((p) => visited.set(p.parent, p.id));
  for (const a of $("#channels").children) {
    if (a.hash === "#" + channel(n)) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  const crumbs = $("#ancestry");
  crumbs.replaceChildren();
  if (!chartFor(n.id) && !n.scaleFactor) {
    const chart = origins.get(n.id);
    const short = [
      "worlds",
      "moons",
      "asteroids",
      "black-holes",
      "supernovae",
      "star-chart",
      "night-sky",
    ].includes(chart)
      ? [path[0], objects.get(chart), n]
      : path.length > 4
        ? [path[0], ...path.slice(-3)]
        : path;
    for (const item of short)
      crumbs.append(
        item === n
          ? make("span", "", n.starType ? labelFor(n) : n.name)
          : link(
              item.id === "universe" ? "Universe" : displayName(item),
              "#" + item.id,
            ),
      );
  }
  const trail = [...path];
  let child = preferred(n.id);
  while (child) {
    const item = objects.get(child);
    trail.push(item);
    child = preferred(child);
  }
  const rail = $("#scale-path");
  const firstView = !rail.childElementCount;
  rail.replaceChildren();
  for (const item of trail) {
    const a = link(labelFor(item), "#" + item.id);
    a.title = item.name;
    a.setAttribute(
      "aria-label",
      labelFor(item) === item.name
        ? item.name
        : labelFor(item) + " · " + item.name,
    );
    if (item === n) a.setAttribute("aria-current", "step");
    rail.append(a);
  }
  const active = rail.querySelector("[aria-current]");
  if (rail.scrollWidth > rail.clientWidth) {
    const box = active.getBoundingClientRect();
    const bounds = rail.getBoundingClientRect();
    rail.scrollBy({
      left: box.left - bounds.left + (box.width - bounds.width) / 2,
      behavior: firstView || scene.reduced.matches ? "instant" : "smooth",
    });
  }
}
function relatedTo(n) {
  if (n.remnant || (n.id === "veil" && origins.get(n.id) === "supernovae")) return objects.get("supernovae").children;
  if (n.cluster) return clusterIds;
  if (n.category === "black-holes") return objects.get("black-holes").children;
  if (n.category === "stars") return starIds;
  if (n.category === "galaxies") return galaxyIds;
  if (n.category === "fields") return fieldIds;
  if (n.satellite) return objects.get("moons").children;
  if (n.asteroid) return objects.get("asteroids").children;
  if (n.body) return objects.get(n.parent).system.planets.map((p) => p.id);
  if (n.system) return objects.get(n.parent).children;
  if (["ngc-206", "ngc-604", "tarantula", "galactic-center"].includes(n.id))
    return ["ngc-206", "ngc-604", "tarantula", "galactic-center"];
  return [];
}
function sibling(step) {
  const i = related.indexOf(current.id);
  if (i >= 0) go(related[(i + step + related.length) % related.length]);
}
function refreshSheets(n) {
  const count = pageCount(n.id);
  const page = scene.chartPages.get(n.id) || 0;
  $("#sheets").hidden = count < 2;
  $("#sheets").classList.toggle("alongside", n.id === "worlds");
  $("#sheet-count").textContent = page + 1 + " / " + count;
  $("#collections").hidden = ![
    "universe",
    "worlds",
    "moons",
    "asteroids",
    "black-holes",
    "star-chart",
    "clusters",
    "supernovae",
  ].includes(n.id);
  for (const a of $("#collections").children) {
    if (a.hash === "#" + n.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
function changeSheet(delta) {
  const id = current.id,
    count = pageCount(id);
  if (count < 2) return;
  info.close(true);
  const next = ((scene.chartPages.get(id) || 0) + count + delta) % count;
  scene.changeSheet(next);
  refreshSheets(current);
  $("#sky-status").textContent =
    current.name +
    " · " +
    (next * batchSize + 1) +
    " to " +
    Math.min(chartFor(id).length, (next + 1) * batchSize);
}
$("#sheet-next").onclick = () => changeSheet(1);
$("#sheet-back").onclick = () => changeSheet(-1);
const bindRotation = rotationControls(scene);
let openAirGuide;
function paintRoute(n) {
  scene.sequence.configure(n);
  const previous = current;
  current = n;
  if (!tour) rememberVisit("./cosmos.html#" + n.id,n.name);
  paintScale($("#sky-scale"), scaleFor(n), n.id);
  openAirGuide = setAirGuide($("#sky-atmosphere"), n);
  info.syncScene(previous?.id);
  if (previous?.starType && n.body && previous.parent === n.parent)
    origins.set(n.id, previous.id);
  else if (
    previous &&
    chartFor(previous.id) &&
    chartFor(previous.id).some(([id]) => id === n.id)
  )
    origins.set(n.id, previous.id);
  else if (
    previous &&
    !chartFor(n.id) &&
    origins.has(previous.id) &&
    chartFor(origins.get(previous.id))?.some(([id]) => id === n.id)
  )
    origins.set(n.id, origins.get(previous.id));
  // Returning from a moon or a planet keeps the route into its parent.
  else if (previous?.parent !== n.id && origins.get(previous?.id) !== n.id)
    origins.delete(n.id);
  const origin = origins.get(n.id);
  if (origin && pageCount(origin) > 1) {
    const index = chartFor(origin).findIndex(([id]) => id === n.id);
    if (index >= 0) scene.chartPages.set(origin, Math.floor(index / batchSize));
  }
  if (previous?.scaleFactor && n.scaleFactor)
    scene.epoch = Number($("#epoch").value);
  else scene.epoch = 1;
  night.depart(n.id);
  scene.set(n);
  navigation(n);
  refreshSheets(n);
  const chart = Boolean(chartFor(n.id)),
    dest = preferred(n.id);
  const intro = {
    universe: "9 collections · Choose a subject",
    galaxies: galaxyIds.length + " destinations",
    stars: starIds.length + " stars · Milky Way",
    worlds: objects.get("worlds").children.length + " planets",
    moons: objects.get("moons").children.length + " moons · 6 host planets",
    asteroids: "Near-Earth and main-belt",
    "black-holes": "Event Horizon Telescope",
    "star-chart": "Bright stars and clusters · J2000",
    clusters: "4 clusters · Gaia and Hubble",
    fields: "Hubble, Webb & Chandra",
    supernovae: "5 remnants · Choose a model",
    "solar-neighborhood":
      objects.get("worlds").children.length +
      " planets · " +
      objects.get("solar-neighborhood").children.length +
      " systems",
    "local-group": "Our galactic neighborhood",
  };
  document.title = n.name + " · Deep Sky · Orbital Atlas";
  $("#sky-title").textContent = n.id === "universe" ? "The Universe" : n.name;
  $("#sky-title").classList.toggle("long", n.name.length > 14);
  const distance = n.facts.find(([k]) => /distance/i.test(k))?.[1];
  const kind = n.body?.letter
    ? exoplanetView(n.body).label
    : n.id === "milky-way"
      ? "Barred spiral galaxy"
      : n.kind;
  $("#sky-kind").textContent =
    intro[n.id] || kind + (distance && !n.body ? "   ·   " + measure(n) : "");
  $("#sky-desc").textContent =
    polarNote(n.id) || (redshiftCount(n.id)
      ? redshiftCount(n.id) +
        " sources with measured redshifts. Drag to see their depth, or open Full image for the telescope mosaic."
      : n.body?.letter
        ? exoplanetView(n.body).summary
        : n.description);
  $("#sky-desc").scrollTop = 0;
  $("#mapped-side").hidden = !polarMoon(n.id);
  $("#sky-desc").hidden = chart && !tour;
  $("#tour-start").hidden = !chart || scene.night;
  layerToggle.hidden = !scene.polar;
  showLayers(false);
  $("#cluster-stars").hidden = $("#cluster-earth").hidden = !n.cluster;
  const action = $("#enter-object");
  action.hidden =
    chart ||
    n.cluster ||
    !!n.scaleFactor ||
    (!dest && !n.body && !!n.image && !n.satellite && !n.asteroid);
  action.href =
    n.body && !n.satellite ? "./#/planet/" + n.id : "#" + (dest || n.parent);
  action.querySelector("span").textContent = n.satellite
    ? "Return to " + objects.get(n.parent).name
    : n.asteroid
      ? "All asteroids"
      : n.body
        ? "Open planet page"
        : dest === "r136"
          ? "Explore R136"
          : n.id === "milky-way" && dest === "solar-neighborhood"
            ? "Explore star systems"
            : dest
              ? "Enter " + objects.get(dest).name
              : n.starType && objects.get(n.parent).system
                ? displayName(objects.get(n.parent))
                : "All stars";
  $("#notes-open").innerHTML =
    icon(groupOf(n) ? "info" : "book") + "<span>" + infoLabel(n) + "</span>";
  $("#notes-open").title = "Information (I)";
  $("#notes-open").className =
    action.hidden && !chart && groupOf(n) && $("#event-view").hidden ? "primary-action" : "sub-action";
  const near = $("#neighbors");
  const moons = n.children.filter((id) => objects.get(id)?.satellite);
  const belt = n.id === "sol" || n.id === "asteroids";
  const otherCrab = n.id === "crab-pulsar" ? "crab-nebula" : n.id === "crab-nebula" ? "crab-pulsar" : null;
  near.hidden = !otherCrab && !moons.length && !belt && !n.companionOf;
  near.textContent = otherCrab ? objects.get(otherCrab).name : belt
    ? "Main belt"
    : n.companionOf
      ? objects.get(n.companionOf).name
      : moons.length === 1
        ? objects.get(moons[0]).name
        : "Moons · " + moons.length;
  near.onclick = () => {
    endTour();
    if (otherCrab) go(otherCrab);
    else if (belt) scene.encounters.browse();
    else if (n.companionOf) go(n.companionOf);
    else if (moons.length === 1) go(moons[0]);
    else showPanel("moons");
  };
  $("#inspect").hidden = !n.image;
  $("#inspect").title = galaxyGuide(n.id)
    ? "Full image and three guided features"
    : "Full image";
  $("#model-time").hidden = !n.scaleFactor;
  $("#labels").hidden = !scene.night && !scene.points.size;
  if (n.scaleFactor) {
    for (const a of $("#model-picks").children) {
      if (a.hash === "#" + n.id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    $("#epoch").value = scene.epoch;
    updateEpoch();
  }
  related = relatedTo(n);
  $("#siblings").hidden = !related.length;
  $("#related-count").textContent =
    related.indexOf(n.id) + 1 + " / " + related.length;
  const credit = $("#credits");
  credit.replaceChildren();
  const medium =
    (scene.night
      ? "Sky model"
      : n.body?.letter
        ? exoplanetView(n.body).label
        : n.id === "star-chart"
          ? "HYG · J2000"
          : n.medium) ||
    (n.scaleFactor
      ? "Expansion model"
      : n.starType
        ? "Stellar illustration"
        : n.body
          ? "Illustrative globe"
          : n.system
            ? "UTC orbit model"
            : "Schematic map");
  const rotatable = scene.rotatable && !n.scaleFactor;
  const summary = n.remnant ? "3D · NASA model" : n.cluster
    ? n.id === "m13" || n.id === "r136"
      ? "3D · Modelled depth"
      : "3D · Gaia distances"
    : redshiftCount(n.id)
      ? "Spectroscopic 3D"
      : hasVolume(n)
        ? "3D illustration"
        : smallModel(n)
          ? "3D model"
          : n.body?.letter
            ? exoplanetView(n.body).label
            : n.starType
              ? "3D illustration"
              : n.body
                ? "3D globe"
                : medium;
  const button = make("button", "", summary + " · Credits");
  button.onclick = () => showPanel("credits");
  credit.append(button);
  if (rotatable) {
    const spin = make("button", "rotate-toggle");
    spin.id = "auto-orbit";
    credit.append(spin);
    // Projected maps, clusters and surveys start at their reference view.
    bindRotation(spin, !!(n.body || n.starType || smallModel(n) || (hasVolume(n) && !redshiftCount(n.id))));
  } else bindRotation(null);
  $("#sky-status").textContent = "Viewing " + n.name;
  night.route();
  $("#subject").classList.remove("entering");
  void $("#subject").offsetWidth;
  $("#subject").classList.add("entering");
}
function route() {
  // Visit and an immediate Back can both change the URL before either
  // hashchange runs. Repainting the still-active chart would erase its pin.
  if (current?.id === "night-sky" && location.hash === "#night-sky" && night.selected) return;
  if (dialog.open) dialog.close();
  inspect(false);
  endTour(false);
  const [id, query] = location.hash.slice(1).split("?");
  const n = objects.get(id) || objects.get("universe");
  if (id !== n.id) history.replaceState(null, "", "#" + n.id);
  paintRoute(n);
  const params = new URLSearchParams(query);
  if (n.id === "sun") {
    if (params.get("journey") === "light") {
      history.replaceState(null,"","#sun");
      beginSunlight();
      return;
    }
    const layer = params.get("layer");
    if (params.has("wind")) showPanel("telemetry");
    else if (solarLayerNames.some((_, i) => String(i) === layer)) openAirGuide?.(Number(layer));
  }
  if (n.id === "sol" && params.has("belt"))
    scene.encounters.browse(belt.find(({ number }) => String(number) === params.get("belt")));
}
function updateEpoch() {
  if (!current?.scaleFactor) return;
  const u = Number($("#epoch").value);
  scene.epoch = u;
  $("#epoch-value").textContent = u.toFixed(2) + " tᵣ";
  $("#factor").textContent = current.scaleFactor(u).toFixed(3);
  const canvas = $("#scale-chart"),
    ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const ceiling = Math.max(
    ...[...modelNames.keys()].map((id) => objects.get(id).scaleFactor(2.5)),
  );
  const xy = (i, f) => [
    8 + ((w - 16) * (i - 0.2)) / 2.3,
    h - 8 - ((h - 16) * f(i)) / ceiling,
  ];
  ctx.clearRect(0, 0, w, h);
  for (const id of [...modelNames.keys()].sort(
    (a, b) => Number(a === current.id) - Number(b === current.id),
  )) {
    const active = id === current.id,
      f = objects.get(id).scaleFactor;
    ctx.lineWidth = active ? 4 : 2;
    ctx.strokeStyle = active ? "#ffdb9e" : "#67768b";
    ctx.beginPath();
    for (let j = 0; j <= 150; j++) ctx.lineTo(...xy(0.2 + (2.3 * j) / 150, f));
    ctx.stroke();
  }
  const [x, y] = xy(u, current.scaleFactor);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, h);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#ffdb9e99";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, 2 * Math.PI);
  ctx.fillStyle = "#ffdb9e";
  ctx.fill();
}
let feature = -1;
function setFeature(index) {
  const guide = current && galaxyGuide(current.id);
  const active = scene.inspecting && !!guide;
  $("#feature-guide").hidden = !active;
  if (!active) return;
  feature = index;
  $("#guide-body").hidden = index < 0;
  const open = $("#guide-open");
  open.setAttribute("aria-expanded", String(index >= 0));
  open.querySelector("span").textContent =
    index < 0
      ? current.name
      : "Feature " +
        (index + 1) +
        " / " +
        guide.features.length +
        "  ·  Show all";
  $("#guide-name").textContent =
    index < 0
      ? "Explore " + guide.features.length + " features"
      : guide.features[index][0];
  if (index < 0) {
    scene.center();
    return;
  }
  const [name, text] = guide.features[index];
  $("#guide-body p").textContent = text;
  const source = $("#guide-body a");
  [source.textContent, source.href] = guide.source;
  scene.guideTo(...guide.focus[index]);
}
function stepFeature(delta) {
  const count = galaxyGuide(current.id).features.length;
  setFeature(
    feature < 0
      ? delta === 1
        ? 0
        : count - 1
      : (feature + delta + count) % count,
  );
}
$("#guide-next").onclick = () => stepFeature(1);
$("#guide-prev").onclick = () => stepFeature(-1);
$("#guide-open").onclick = () => setFeature(feature < 0 ? 0 : -1);
function inspect(enabled) {
  if (enabled) scene.sequence.stop();
  if (enabled && !current?.image) return;
  if (scene.inspecting === enabled) return;
  app.classList.toggle("inspecting", enabled);
  if (enabled)
    scene.savedView = {
      yaw: scene.yaw,
      lat: scene.lat,
      roll: scene.roll,
      zoom: scene.zoom,
      goalZoom: scene.goalZoom,
      panX: scene.panX,
      panY: scene.panY,
      goalX: scene.goalX,
      goalY: scene.goalY,
    };
  scene.inspecting = enabled;
  scene.center();
  if (!enabled && scene.savedView) {
    Object.assign(scene, scene.savedView);
    scene.savedView = null;
    scene.zoomState(scene.goalZoom, scene.zoomLimit);
  }
  setFeature(-1);
  $("#restore").hidden = $("#image-tools").hidden = !enabled;
  if (!scene.reduced.matches)
    scene.canvas.animate(
      [
        { opacity: 0.32, transform: enabled ? "scale(.97)" : "scale(1.03)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 430, easing: "ease-out" },
    );
  if (enabled) {
    info.close(true);
    scene.photos.get(current.image);
    $("#restore").focus({ preventScroll: true });
  } else $("#inspect").focus({ preventScroll: true });
}
const sunlight = [
  ["sun","The Sun emits light in every direction. Its rotating disk here is an illustration."],
  ["mercury","Mercury orbits close to the Sun. More sunlight reaches each square metre here than at Earth."],
  ["earth","Light spreads over a larger area as it travels. Twice as far from the Sun, the same area receives a quarter as much."],
  ["moon","Moonlight is reflected sunlight. The changing angle between the Sun, Earth and Moon gives us lunar phases."],
  ["saturn","At Saturn, sunlight is much weaker. The rings scatter it back to us. Their brightness changes with viewing angle."],
];
function beginSunlight(trigger) {
  if (tour || scene.inspecting || document.querySelector("dialog[open]")) return;
  const pose = Object.fromEntries(["yaw","lat","roll","zoom","goalZoom","panX","panY","goalX","goalY"]
    .map(key=>[key,scene[key]]));
  beginTour({id:current.id, hash:location.hash, trigger, pose, rotating:scene.autoOrbit,
    scale:$("#sky-scale").open, views:new Map(scene.returnViews), origins:new Map(origins)});
}
window.addEventListener("atlas:sunlight",event=>beginSunlight(event.detail));
function beginTour(restore) {
  info.close(true);
  const route = restore ? sunlight.map(([id])=>id) : ["stars", "worlds", "solar-neighborhood"].includes(current.id)
    ? [...scene.points.keys()]
    : routes[current.id];
  if (!route?.length) return;
  tour = { route, restore, i: 0, paused: scene.reduced.matches };
  app.classList.add("touring");
  scene.touring = true;
  tourStep(0);
  $("#tour-toggle").focus({ preventScroll: true });
  tourFrame = requestAnimationFrame(updateTour);
}
function tourStep(delta) {
  tour.i += delta;
  if (tour.i >= tour.route.length) {
    endTour();
    return;
  }
  tour.i = Math.max(tour.i, 0);
  const id = tour.route[tour.i];
  if (delta === 0 && !tour.restore) history.pushState({ tour: true }, "", "#" + id);
  else history.replaceState({ tour: true }, "", "#" + id);
  paintRoute(objects.get(id));
  if (tour.restore) {
    $("#sky-desc").textContent = sunlight[tour.i][1];
    $("#sky-status").textContent = current.name + ". " + sunlight[tour.i][1];
  }
  $("#tour-controls").hidden = false;
  $("#tour-progress").textContent = tour.i + 1 + " / " + tour.route.length;
  $("#tour-prev").disabled = tour.i === 0;
  tour.elapsed = 0;
  tour.last = performance.now();
  tour.duration = scene.reduced.matches ? 8800 : 7900;
  $("#tour-track").style.transform = "scaleX(0)";
  updateTourButton();
}
function updateTourButton() {
  $("#tour-toggle").innerHTML = icon(tour.paused ? "play" : "pause");
  $("#tour-toggle").setAttribute(
    "aria-label",
    tour.paused ? "Resume tour" : "Pause tour",
  );
}
function updateTour(t) {
  if (!tour) return;
  if (!tour.paused && !document.hidden && !document.querySelector("dialog[open]"))
    tour.elapsed += Math.max(0, Math.min(120, t - tour.last));
  tour.last = t;
  const progress = tour.elapsed / tour.duration;
  $("#tour-track").style.transform = "scaleX(" + Math.min(1, progress) + ")";
  if (progress >= 1) tourStep(1);
  if (tour) tourFrame = requestAnimationFrame(updateTour);
}
function endTour(returnToOrigin=true) {
  if (!tour) return;
  const start = tour.restore;
  cancelAnimationFrame(tourFrame);
  tour = null;
  scene.touring = false;
  app.classList.remove("touring");
  $("#tour-controls").hidden = true;
  $("#sky-desc").hidden = !!chartFor(current.id);
  if (start && returnToOrigin) {
    history.replaceState(null,"",start.hash);
    paintRoute(objects.get(start.id));
    Object.assign(scene,start.pose);
    scene.returnViews = start.views;
    origins.clear();
    for (const [id,origin] of start.origins) origins.set(id,origin);
    if (!start.rotating) scene.stopAuto();
    $("#sky-scale").open = start.scale;
    scene.zoomState(scene.goalZoom,scene.zoomLimit);
    (start.trigger?.isConnected ? start.trigger : stage).focus({preventScroll:true});
  }
}
$("#tour-start").onclick = () => beginTour();
$("#tour-stop").onclick = () => endTour();
$("#tour-next").onclick = () => tourStep(1);
$("#tour-prev").onclick = () => tourStep(-1);
$("#tour-toggle").onclick = () => {
  tour.paused = !tour.paused;
  updateTourButton();
};
$("#epoch").oninput = updateEpoch;
$("#wider").onclick = () => travel(-1);
$("#closer").onclick = () => travel(1);
bindTouchButton($("#center"));
$("#center").onclick = () => {
  if (scene.night) return night.clear();
  scene.stopAuto();
  scene.center();
  $("#sky-status").textContent = "View centered";
};
$("#labels").onclick = () => {
  const on = stage.dataset.labels === "off";
  stage.dataset.labels = on ? "on" : "off";
  const b = $("#labels");
  b.setAttribute("aria-pressed", String(on));
  b.title = on ? "Hide labels" : "Show labels";
  b.setAttribute("aria-label", b.title);
};
$("#photo-smaller").onclick = () => travel(-1);
$("#photo-larger").onclick = () => travel(1);
$("#photo-fit").onclick = () => {
  scene.center();
  setFeature(-1);
};
$("#mapped-side").onclick = () => {
  scene.stopAuto();
  scene.center();
  $("#sky-status").textContent = "Voyager 2 mapped side";
};
$("#inspect").onclick = () => inspect(true);
$("#restore").onclick = () => inspect(false);
$("#next-object").onclick = () => sibling(1);
$("#prev-object").onclick = () => sibling(-1);

function table(facts) {
  const dl = make("dl");
  for (const [key, value] of facts) {
    const row = make("div");
    row.append(make("dt", "", key), make("dd", "", value));
    dl.append(row);
  }
  return dl;
}
function sources(links) {
  const group = make("div", "sources");
  for (const [name, url] of links) {
    const a = link(name, url);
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
  info.close(true);
  if (tour) endTour(false);
  returnFocus = document.activeElement;
  panel = kind;
  renderPanel();
  if (kind === "credits" && !current.cluster)
    sheet.querySelector("h2").after(checkButton);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (kind === "members") $("#cluster-query")?.focus();
  else $("#close-sheet").focus();
}
function creditsFor(n) {
  const fragment = document.createDocumentFragment();
  const ids = new Set(
    n.id === "star-chart"
      ? []
      : [n.id, ...scene.points.keys(), "jades", "veil"],
  );
  if (n.id === "universe")
    for (const id of ["whirlpool", "m87-star", "vesta", "titan"]) ids.add(id);
  if (ids.has("local-group"))
    for (const id of objects.get("local-group").children) ids.add(id);
  for (const id of ids) {
    const obj = objects.get(id);
    if (!obj?.imageSource) continue;
    if (id === n.id && smallModel(obj))
      fragment.append(sources(smallSources(obj)));
    const spectroscopy = redshiftFields[id];
    if (id === n.id && spectroscopy)
      fragment.append(sources([spectroscopy.source, spectroscopy.paper]));
    fragment.append(
      sources([[obj.name + " · " + obj.medium, obj.imageSource]]),
      make("p", "", obj.credit),
    );
    if (obj.previewSource)
      fragment.append(sources([[obj.name + " · preview", obj.previewSource]]));
    if (obj.acknowledgments)
      fragment.append(make("p", "", obj.acknowledgments));
  }
  fragment.append(
    sources([
      [
        "HYG v4.0 star data · David Nash",
        "https://www.astronexus.com/projects/hyg",
      ],
      [
        "Selected and rounded under CC BY-SA 4.0",
        "https://creativecommons.org/licenses/by-sa/4.0/",
      ],
      ["Planet textures and attribution", "./assets/textures/credits.html"],
      [
        "Creative Commons Attribution 4.0",
        "https://creativecommons.org/licenses/by/4.0/",
      ],
    ]),
  );
  return fragment;
}
function targetList(ids, reasons) {
  const list = make("div", "index-list target-list");
  for (const id of ids) {
    const obj = objects.get(id);
    const a = link(displayName(obj), "#" + id);
    a.style.setProperty(
      "--target-color",
      obj.color || obj.body?.color || "#ffcf8d",
    );
    const mag = obj.coordinates?.mag;
    const detail =
      scene.night && scene.points.has(id)
        ? direction(scene.points.get(id))
        : Number.isFinite(mag)
          ? "Mag " + mag.toFixed(2)
          : obj.kind;
    a.dataset.target = id;
    if (reasons) {
      const name = make("span", "", displayName(obj));
      name.append(make("span", "night-reason", reasons.get(id)));
      a.replaceChildren(name);
    }
    a.append(make("small", "", detail));
    a.onclick = () => dialog.close();
    if (scene.night) {
      const row = make("div", "night-row-target");
      const find = make("button", "night-find", "Locate");
      find.setAttribute("aria-label", "Locate " + displayName(obj) + " on chart");
      find.dataset.locate = id;
      find.onclick = () => night.locate(id, !!reasons);
      row.append(a, find);
      list.append(row);
    } else list.append(a);
  }
  return list;
}
function renderClusterPanel(n) {
  const asset = loadCluster(n.id);
  if (!asset.value) {
    const unavailable = asset.state === "unavailable";
    sheet.replaceChildren(
      title(n.name + " stars"),
      make(
        "p",
        "",
        unavailable ? "Star catalog unavailable." : "Loading star catalog…",
      ),
    );
    if (unavailable) {
      const retry = make("button", "chart-action", "Retry catalog");
      retry.onclick = () => {
        asset.retry();
        renderClusterPanel(n);
      };
      sheet.append(retry);
    } else
      asset.ready.then(() => {
        if (dialog.open && current === n && panel === "members")
          renderClusterPanel(n);
      });
    return;
  }
  const goPanel = (name) => {
    panel = name;
    renderClusterPanel(n);
    const header = $("#sheet-title");
    header.tabIndex = -1;
    header.focus();
    dialog.scrollTop = 0;
  };
  if (panel === "member") {
    const [star] = clusterSelection;
    const rows = [
      ["Catalog ID", star.id],
      ["Right ascension", star.ra.toFixed(5) + "°"],
      ["Declination", star.dec.toFixed(5) + "°"],
      ["Apparent magnitude · " + star.band, star.mag.toFixed(2)],
      ["Depth", star.depth],
    ];
    if (star.distance !== null)
      rows.push(["Distance used", star.distance.toFixed(1) + " pc"]);
    if (star.detail) rows.push(["Catalog note", star.detail]);
    const actions = make("div", "cluster-member-actions");
    const locate = make("button", "chart-action", "Highlight in model");
    locate.onclick = () => {
      scene.clusters.selected = star.id;
      const p = scene.clusters.points.find((item) => item.star === star);
      if (p && scene.zoom > 1.05) {
        scene.goalX += scene.focus.x - p.x;
        scene.goalY += scene.focus.y - p.y;
        scene.constrainPan();
      }
      $("#sky-status").textContent = (star.name || star.id) + " highlighted";
      dialog.close();
    };
    const browse = make("button", "chart-action", "Browse all stars");
    browse.onclick = () => goPanel("members");
    actions.append(locate, browse);
    sheet.replaceChildren(
      title(star.name || star.id),
      make(
        "p",
        "",
        n.name +
          " · " +
          (star.distance == null
            ? "Observed sky position"
            : "Catalogued source"),
      ),
      table(rows),
      actions,
    );
    return;
  }
  const heading = title(
    panel === "cluster-nearby" ? "Stars near this point" : n.name + " stars",
  );
  const items =
    panel === "cluster-nearby" ? clusterSelection : asset.value.points;
  const input = make("input", "index-search");
  input.type = "search";
  input.id = "cluster-query";
  input.placeholder = "Name or catalog ID";
  input.setAttribute("aria-label", "Search cluster stars");
  const list = make("div", "index-list cluster-list");
  const pager = make("div", "cluster-member-actions");
  const previous = make("button", "chart-action", "Previous stars");
  const count = make("span");
  count.setAttribute("role", "status");
  const next = make("button", "chart-action", "Next stars");
  pager.append(previous, count, next);
  const perPage = 36;
  let page = 0;
  function render() {
    const q = input.value.trim().toLowerCase();
    const matches = items.filter((s) =>
      ((s.name || "") + " " + s.id).toLowerCase().includes(q),
    );
    const start = page * perPage,
      end = Math.min(start + perPage, matches.length);
    previous.disabled = page === 0;
    next.disabled = end === matches.length;
    count.textContent = matches.length
      ? start + 1 + "–" + end + " of " + matches.length
      : "No matches";
    list.replaceChildren();
    for (const s of matches.slice(start, end)) {
      const item = make("button", "belt-result", s.name || s.id);
      item.append(make("small", "", s.band + " " + s.mag.toFixed(2) + " mag"));
      item.onclick = () => {
        clusterSelection = [s];
        goPanel("member");
      };
      list.append(item);
    }
  }
  previous.onclick = () => {
    page--;
    render();
  };
  next.onclick = () => {
    page++;
    render();
  };
  input.oninput = () => {
    page = 0;
    render();
  };
  if (panel === "cluster-nearby") {
    const browse = make("button", "chart-action", "Browse all stars");
    browse.onclick = () => goPanel("members");
    sheet.replaceChildren(heading, list, browse);
  } else {
    sheet.replaceChildren(
      heading,
      make("p", "", n.evidence + "."),
      input,
      pager,
      list,
    );
  }
  render();
}
function renderPanel() {
  const n = panel === "notes" && night.selected ? objects.get(night.selected) : current;
  if (["member", "members", "cluster-nearby"].includes(panel)) {
    renderClusterPanel(n);
    return;
  }
  if (panel === "moons") {
    const moons = n.children.filter((id) => objects.get(id)?.satellite);
    sheet.replaceChildren(
      title("Moons of " + n.name),
      make(
        "p",
        "",
        "Choose a moon, including those behind the planet. Distances are compressed. Orbital phases are approximate.",
      ),
      targetList(moons),
    );
    return;
  }
  if (panel === "location") return night.locationSheet(sheet);
  if (panel === "overhead") return night.overhead(sheet);
  if (panel === "nearby") {
    const { ids, x, y } = selection;
    sheet.replaceChildren(
      title(scene.polar && !scene.night ? "Choose a star" : "Choose an object"),
      make("p", "", ids.length + " nearby · closest to your tap first"),
      targetList(ids),
    );
    if (scene.goalZoom < scene.zoomLimit) {
      const zoom = make("button", "chart-action", "Zoom in here");
      zoom.onclick = () => {
        dialog.close();
        scene.changeZoom(2.2, x, y, false);
      };
      sheet.append(zoom);
    }
    return;
  }
  if (panel === "telemetry") {
    const d = telemetry.details();
    sheet.replaceChildren(
      title("Solar wind"),
      make("p", "", d.description),
      table(d.facts),
      make("p", "", d.note),
      sources(d.links),
    );
    return;
  }
  if (panel === "credits" && scene.polar) {
    sheet.replaceChildren(
      title("Sky map sources"),
      make(
        "p",
        "",
        n.evidence +
          ". Star patterns follow the IAU Office of Astronomy for Education charts, adapted from Sinnott and Fienberg with patterns by Alan MacRobert. Some constellations have boundaries only.",
      ),
      sources([
        [n.sourceLabel, n.source],
        ...n.additionalSources,
        [
          "Davenhall & Leggett · IAU boundary coordinates",
          "https://cdsarc.cds.unistra.fr/viz-bin/cat/VI/49",
        ],
        [
          "IAU · Constellation charts and pattern credits",
          "https://www.iau.org/IAU/IAU/Astronomy-FAQs/Constellations.aspx",
        ],
        [
          "Skymap · J2000 boundary and pattern transcription",
          "https://github.com/rhannequin/skymap#constellations",
        ],
        [
          "Constellation pattern license · CC BY 4.0",
          "https://creativecommons.org/licenses/by/4.0/",
        ],
      ]),
    );
    return;
  }
  if (panel === "credits" && n.cluster) {
    sheet.replaceChildren(
      title(n.name + " · Model sources"),
      make("p", "", n.method),
      sources([[n.sourceLabel, n.source], ...n.additionalSources]),
    );
    return;
  }
  if (panel === "credits") {
    sheet.replaceChildren(
      title(n.image ? "Model & image credits" : "Image credits"),
      ...(smallNote(n) || volumeNote(n)
        ? [make("p", "", smallNote(n) || volumeNote(n))]
        : []),
      make(
        "p",
        "",
        n.id === "star-chart"
          ? n.evidence + "."
          : n.evidence +
              ". The background combines the JADES field and the Veil Nebula. Where available, Full image opens the source observation in its original framing.",
      ),
      creditsFor(n),
    );
    return;
  }
  if (panel === "notes") {
    const refs = [[n.sourceLabel, n.source], ...(n.additionalSources || [])];
    const notes = [n.evidence + ".", n.normalization, n.method];
    if (n.id === "universe")
      notes.push(
        "Select a collection to see its objects, drag to pan or scroll to zoom. Each image represents a section of the atlas. Sizes and positions are illustrative. Cosmology compares mathematical expansion histories. Other universes remain hypothetical.",
      );
    if (n.scaleFactor)
      notes.push(
        "The two gold markers track the separation of freely expanding reference points. Scale factor 1 marks the reference time tᵣ in each model. The gold curve shows your choice, with the other three in gray.",
      );
    if (n.system)
      notes.push("Positions use current UTC, with compressed orbital spacing.");
    if (n.imageSource) refs.push([n.medium + " · " + n.credit, n.imageSource]);
    if (n.body)
      refs.push([
        "Planet textures and attribution",
        "./assets/textures/credits.html",
      ]);
    if (n.acknowledgments) notes.push(n.acknowledgments);
    sheet.replaceChildren(
      title(n.name),
      make("p", "", n.description),
      table(n.facts),
      make("p", "", notes.filter(Boolean).join(" ")),
      sources(refs),
    );
    return;
  }

}
function openNotes() {
  const id = night.selected;
  if (id && !groupOf(objects.get(id))) showPanel("notes");
  else showObject(id || current.id);
}
$("#notes-open").onclick = openNotes;
$("#cluster-stars").onclick = () => showPanel("members");
$("#cluster-earth").onclick = () => {
  scene.stopAuto();
  scene.center();
  Object.assign(scene, { yaw: 0, lat: 0, roll: 0 });
  $("#sky-status").textContent = "Earth view of " + current.name;
};
$("#signal").onclick = () => showPanel("telemetry");
$("#close-sheet").onclick = () => dialog.close();
dialog.addEventListener("close", () => {
  if (dialog.open) return;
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
  $("#full").title = on ? "Exit fullscreen" : "Enter fullscreen";
  $("#full").setAttribute("aria-label", $("#full").title);
  $("#full").innerHTML = icon(on ? "collapse" : "expand");
});
document.addEventListener("keydown", (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    document.querySelector("dialog:modal") ||
    info.opened ||
    e.target.matches("input,textarea")
  )
    return;
  if (e.key === "Escape") {
    if (night.selected) night.clear();
    else if (scene.blast) scene.sequence.stop(true);
    else if (scene.inspecting) inspect(false);
    else endTour();
    return;
  }
  if (e.key.toLowerCase() === "i" && !scene.inspecting) {
    if (night.selected) return openNotes();
    const id = scene.hovered;
    showObject(id && groupOf(objects.get(id)) ? id : current.id);
    return;
  }
  if (["+", "=", "-", "_"].includes(e.key)) {
    e.preventDefault();
    travel(["+", "="].includes(e.key) ? 1 : -1);
  }
  if (
    e.shiftKey &&
    scene.rotatable &&
    !scene.inspecting &&
    /^Arrow/.test(e.key)
  ) {
    e.preventDefault();
    scene.stopAuto();
    const dx = { ArrowLeft: -0.18, ArrowRight: 0.18 }[e.key] || 0;
    const dy = { ArrowUp: -0.18, ArrowDown: 0.18 }[e.key] || 0;
    Object.assign(scene, turn(scene, dx, dy));
    return;
  }
  if (["ArrowRight", "ArrowLeft"].includes(e.key) && !scene.inspecting) {
    const step = e.key === "ArrowRight" ? 1 : -1;
    if (tour) {
      if (tour.i + step >= 0) tourStep(step);
    } else if (pageCount(current.id) > 1) changeSheet(step);
    else sibling(step);
  }
});
const telemetry = new SolarTelemetry(() => {
  if (panel === "telemetry") renderPanel();
});
window.addEventListener("hashchange", route);
window.addEventListener("atlas:repeat-destination", () => {
  if (location.hash.startsWith("#sol?belt=") || location.hash.startsWith("#sun?")) route();
});
route();
finishStartup();
