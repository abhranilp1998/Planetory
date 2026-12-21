import {rememberVisit} from "./saved-places.js";
import { rotationControls } from "./auto-rotate.js";
import "./atlas-directory.js";
import { finishStartup } from "./navigation.js";
import { setAirGuide } from "./air-guide.js";
import { paintScale, scaleFor } from "./object-scale.js";
import {
  PLANETS,
  EXOPLANET_SYSTEMS,
  showerCalendar,
  activeShowers,
} from "./astronomy.js";
import { polarNote } from "./polar-surface.js";
import { exoplanetView } from "./materials.js";
import { applyIcons, icon } from "./icons.js";
import { objects, sourceFileFor } from "./cosmic-objects.js";
import { ObjectInfo } from "./object-info.js";
import { installPreviews } from "./preview.js";
import { setupFeedback } from "./feedback.js";
import { frameCheck } from "./frame-check.js";
import { SimulationClock } from "./simulation-clock.js";
import { figure } from "./orientation.js";
import { systemIntro, systemTag } from "./identities.js";
import { bindPreview } from "./model-preview.js";
import { Scene, localSystem } from "./scene.js";

const $ = (s) => document.querySelector(s);
const systems = [localSystem, ...EXOPLANET_SYSTEMS];
const byId = new Map(
  systems.flatMap((system) =>
    system.planets.map((body) => [body.id, { system, body }]),
  ),
);
const blurbs = {
  mercury: [
    "The swiftest orbit",
    "A cratered world racing around the Sun, with the shortest year of any planet.",
  ],
  venus: [
    "Behind the clouds",
    "A bright veil of sulfuric acid clouds encloses a hot, high-pressure world.",
  ],
  earth: [
    "The blue planet",
    "Liquid oceans, drifting continents, and a thin blue atmosphere. Our home in the cosmos.",
  ],
  mars: [
    "The red planet",
    "Rust-colored deserts, polar ice, and ancient riverbeds mark the surface of our rocky neighbor.",
  ],
  jupiter: [
    "The giant of the system",
    "Banded clouds and vast storms circle the largest planet in our solar system.",
  ],
  saturn: [
    "A world of rings",
    "Bright bands of ice encircle a pale gas giant, casting delicate shadows across its atmosphere.",
  ],
  uranus: [
    "The tilted ice giant",
    "A blue-green atmosphere surrounds an ice giant that spins almost on its side.",
  ],
  neptune: [
    "Beyond the ice line",
    "Methane colors this distant world blue, where fast winds carry bright clouds around the planet.",
  ],
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fmt = (value, digits = 0) =>
  Number(value).toLocaleString("en-US", { maximumFractionDigits: digits });
const dateLabel = (m, d) =>
  new Date(Date.UTC(2000, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const fact = (label, value) =>
  '<div><span class="data-label">' +
  label +
  '</span><span class="data-value">' +
  value +
  "</span></div>";
const moonDay = (a) => dateLabel(a[0], a[1]);
let view = { kind: "local", body: PLANETS[2], system: localSystem };
let routeSerial = 0,
  noticeTimer,
  lastDock = "",
  motionEffects = [];
const simulation = new SimulationClock();
const heroFrame = $(".hero-frame");
const heroSize = new ResizeObserver(() => {
  scene.toolBounds = null;
  heroFrame.classList.toggle(
    "can-scroll",
    heroFrame.scrollHeight > heroFrame.clientHeight + 1,
  );
});
heroSize.observe(heroFrame);
heroSize.observe($("#hero"));
const info = new ObjectInfo({
  sceneId: () =>
    view.kind === "profile"
      ? view.body.id
      : view.kind === "map"
        ? view.system.id
        : null,
});
function visitSky(id) {
  const anchor = document.createElement("a");
  anchor.href = "./cosmos.html#" + id;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}
function selectBody(id) {
  const record = objects.get(id);
  if (record?.satellite || record?.starType) visitSky(id);
  else if (!byId.has(id) || (view.kind === "profile" && view.body.id === id))
    info.open(id);
  else navigate("/planet/" + id);
}
const scene = new Scene($("#main"), selectBody, onZoom, simulation);
const bindRotation = rotationControls(scene);
$("#credits h2").after(frameCheck(scene, $("#credits")));
let explorerPath = "/explorer";
let calendarDay;
let hoveredPlanet = "",
  focusedPlanet = "";
function highlightPlanet() {
  const id = hoveredPlanet || focusedPlanet;
  scene.highlightId = id;
  document.querySelectorAll(".planet-card").forEach((card) => {
    card.toggleAttribute("data-highlighted", card.dataset.planet === id);
  });
}
const planetAt = (node) =>
  node?.closest?.("[data-planet]")?.dataset.planet || "";
for (const [enter, leave, focus] of [
  ["pointerover", "pointerout", false],
  ["focusin", "focusout", true],
]) {
  const update = (node) => {
    const id = planetAt(node);
    if (focus) {
      if (id === focusedPlanet) return;
      focusedPlanet = id;
      hoveredPlanet = "";
    } else {
      if (id === hoveredPlanet) return;
      hoveredPlanet = id;
    }
    highlightPlanet();
  };
  document.addEventListener(enter, (e) => update(e.target));
  document.addEventListener(leave, (e) => update(e.relatedTarget));
}
function notify(message) {
  const el = $("#notice");
  el.textContent = message;
  el.classList.add("visible");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.remove("visible"), 1700);
}
function navigate(path) {
  if (location.hash !== "#" + path) location.hash = path;
}
function localView(id) {
  if (byId.has(id)) return { kind: "local", ...byId.get(id) };
  const record = objects.get(id);
  if (record?.satellite || record?.starType) {
    const system = record.satellite
      ? localSystem
      : systems.find((sys) => sys.id === record.parent) || localSystem;
    return { kind: "local", system, body: record };
  }
}
function route() {
  let path = location.hash.slice(1);
  if (!path || path === "/explorer" || path === "main")
    return { kind: "local", system: localSystem, body: PLANETS[2] };
  const [group, id] = path.replace(/^\//, "").split("/");
  if (group === "planet" && byId.has(id))
    return { kind: "profile", ...byId.get(id) };
  if (group === "system") {
    const system = systems.find((s) => s.id === id);
    if (system)
      return {
        kind: "map",
        system,
        body:
          view.system === system && !view.body.satellite
            ? view.body
            : system.planets[2] || system.planets[0],
      };
  }
  if (group === "local" && localView(id)) return localView(id);
  if (group === "systems")
    return { kind: group, system: view.system, body: view.body };
  if (group === "phenomena")
    return { kind: group, system: localSystem, body: PLANETS[2] };
  if (group === "shower") {
    const shower = showerCalendar(simulation.now()).find((s) => s.id === id);
    if (shower)
      return { kind: "shower", system: localSystem, body: PLANETS[2], shower };
  }
  return { kind: "local", system: localSystem, body: PLANETS[2] };
}
function onZoom(amount, id) {
  // replaceState does not fire hashchange. Cancel the previous view's
  // delayed wheel preview before a new object moves under the pointer.
  scene.clearPreview?.();
  if (amount === 2) return visitSky(id || "solar-neighborhood");
  if (id) {
    const next = localView(id);
    if (!next) return;
    ++routeSerial;
    for (const effect of motionEffects) effect.cancel();
    motionEffects = [];
    history.replaceState(null, "", "#/local/" + id);
    view = next;
    scene.setView(view.system, view.body, false, false);
    renderUI(view);
    animateIn($("#hero"));
    return;
  }
  if (view.kind === "shower" && amount === 0) return navigate("/explorer");
  const map = amount >= 0.53;
  if (map && view.kind !== "map") {
    history.replaceState(null, "", "#/system/" + view.system.id);
    view = { kind: "map", system: view.system, body: view.body };
    scene.profile = false;
    scene.shower = null;
    renderUI(view);
    animateIn($("#hero"));
  } else if (!map && view.kind === "map") {
    history.replaceState(null, "", "#/local/" + view.body.id);
    view = { kind: "local", system: view.system, body: view.body };
    renderUI(view);
    animateIn($("#hero"));
  }
}
function animateIn(el) {
  if (reduced.matches || el.hidden) return;
  motionEffects.push(
    el.animate(
      [
        { opacity: 0, translate: "0 9px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 390, easing: "cubic-bezier(.16,1,.3,1)" },
    ),
  );
}
async function transition(first = false) {
  const ticket = ++routeSerial;
  for (const effect of motionEffects) effect.cancel();
  motionEffects = [];
  const oldLib = ["systems", "phenomena"].includes(view.kind);
  const outgoing = oldLib ? $("#library") : $("#hero");
  if (!first && !reduced.matches) {
    const fade = outgoing.animate(
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: "0 -6px" },
      ],
      { duration: 150, easing: "ease-in", fill: "forwards" },
    );
    motionEffects.push(fade);
    if (view.kind === "profile" && !$("#profile-extra").hidden)
      motionEffects.push(
        $("#profile-extra").animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 145,
          fill: "forwards",
        }),
      );
    const next = route();
    if (
      !oldLib &&
      (next.body.id !== view.body.id ||
        ["systems", "phenomena"].includes(next.kind))
    ) {
      motionEffects.push(
        $("#worlds").animate([{ opacity: 1 }, { opacity: 0.15 }], {
          duration: 150,
          fill: "forwards",
        }),
      );
    }
    await fade.finished.catch(() => {});
    if (ticket !== routeSerial) return;
    for (const effect of motionEffects) effect.cancel();
    motionEffects = [];
  }
  const previousId = info.sceneId();
  view = route();
  info.syncScene(previousId);
  const lib = ["systems", "phenomena"].includes(view.kind);
  scene.inLibrary = lib;
  if (!lib)
    scene.setView(
      view.system,
      view.body,
      view.kind === "map",
      view.kind === "profile",
      view.shower,
    );
  renderUI(view);
  animateIn(lib ? $("#library") : $("#hero"));
  if (view.kind === "profile") animateIn($("#profile-extra"));
  if (
    !first &&
    document.activeElement &&
    !document.activeElement.closest(".main-nav,.index,.mast-tools,.oi-dialog")
  )
    $("#main").focus({ preventScroll: true });
}
function setHero({
  name,
  kicker,
  sub,
  copy,
  facts,
  action,
  actionIcon = "book",
}) {
  $("#hero-title").textContent = name;
  $("#hero-title").classList.toggle("long-body", name.length > 10);
  $("#hero-title").classList.toggle("medium", name.length === 7);
  $("#hero-title").classList.toggle("long", name.length > 7);
  $("#hero-kicker").textContent = kicker;
  $("#hero-sub").textContent = sub;
  $("#hero-copy").textContent = copy;
  // Each new reading starts at its first line on compact screens.
  $("#hero-copy").scrollTop = 0;
  heroFrame.scrollTop = 0;
  $("#hero-facts").innerHTML = facts.join("");
  $("#hero-action").innerHTML =
    icon(actionIcon) + "<span>" + action + "</span>";
}
function renderUI(v) {
  setAirGuide(
    $("#earth-atmosphere"),
    ["local", "profile"].includes(v.kind) ? objects.get(v.body.id) : null,
  );
  const subject =
    v.kind === "map" ? objects.get(v.system.id) : objects.get(v.body.id);
  paintScale(
    $("#hero-scale"),
    ["local", "profile", "map"].includes(v.kind) ? scaleFor(subject) : null,
    subject?.id,
    simulation.now(),
  );
  const { system, body, kind } = v,
    library = ["systems", "phenomena"].includes(kind);
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const active =
      (kind === "shower" ? "phenomena" : library ? kind : "explorer") ===
      a.dataset.nav;
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  for (const id of ["hero", "view-tools", "scene-footer"])
    $("#" + id).hidden = library;
  if (!library && kind !== "shower")
    explorerPath = location.hash.slice(1) || "/explorer";
  $(".index").hidden = kind === "phenomena";
  $(".hero-frame").hidden = library;
  $("#library").hidden = !library;
  $("#main").classList.toggle("library-mode", library);
  $("#profile-extra").hidden = kind !== "profile";
  $("#angle").hidden = !["local", "profile", "map"].includes(kind);
  const rotate = $("#auto-orbit");
  rotate.hidden = !["local","profile"].includes(kind);
  bindRotation(rotate.hidden ? null : rotate);
  $("#orbits").hidden = kind === "shower";
  $("#trails").hidden =
    library || body.id !== "earth" || kind === "map" || kind === "shower";
  showAngle(0);
  $("#main").classList.toggle("profile-mode", kind === "profile");
  $("#main").classList.toggle("moon-view", kind === "local" && !!body.satellite);
  $("#main").classList.toggle("map-mode", kind === "map");
  $("#system-crumb").textContent = system.name;
  $("#system-crumb").setAttribute("aria-label", system.name + " info");
  const companions = $("#companions");
  const moons = (objects.get(body.id)?.children || [])
    .map((id) => objects.get(id))
    .filter((child) => child.satellite);
  const count = moons.length;
  const asteroids = kind === "map" && system.id === "sol";
  companions.hidden =
    !asteroids && !(["profile", "local"].includes(kind) && count);
  companions.textContent = asteroids
    ? "Asteroids"
    : count === 1
      ? moons[0].name
      : "Moons · " + count;
  companions.href =
    "./cosmos.html#" +
    (asteroids ? "asteroids" : count === 1 ? moons[0].id : body.id);
  const secondary = $("#hero-secondary");
  secondary.hidden = false;
  const [secondIcon, secondText] =
    kind === "shower"
      ? ["comet", "Trail log"]
      : kind === "map" && system.id === "sol"
        ? ["orbit", "Main belt"]
        : kind === "map"
          ? ["systems", "Star systems"]
          : kind === "profile"
            ? ["orbit", "System view"]
            : ["info", "Planet info"];
  secondary.innerHTML = icon(secondIcon) + "<span>" + secondText + "</span>";
  $("#view-crumb").textContent =
    kind === "map"
      ? "Orbital map"
      : kind === "profile"
        ? "Planet profile"
        : kind === "shower"
          ? "Meteor simulation"
          : "Local region";
  $("#map-link span").textContent =
    kind === "map"
      ? "Local region view"
      : system === localSystem
        ? "Solar system view"
        : "System view";
  $("#map-link i").innerHTML = icon(kind === "map" ? "scope" : "orbit");
  if (library) {
    showLibrary(kind);
  } else if (kind === "map") {
    const solar = system === localSystem;
    setHero({
      name: solar ? "Solar system" : system.name,
      kicker: solar ? "Planetary system" : system.starType,
      sub: systemTag(system),
      copy: solar
        ? "Zoom toward a planet or the Sun to fly closer. Explore 480 asteroids between Mars and Jupiter."
        : systemIntro(system),
      facts: [
        fact("Planets", system.planets.length),
        solar
          ? fact("Central star", "Sol")
          : fact("Distance", fmt(system.distanceLy, 1) + " ly"),
      ],
      action: "System info",
      actionIcon: "info",
    });
    $("#view-crumb").textContent = "System view";
    $("#hero-copy").title =
      "Orbital distances are compressed and body sizes are enlarged.";
    $("#hero-sub").textContent = systemTag(system) + " · Compressed distances";
  } else if (kind === "shower") {
    const s = v.shower;
    const imo = s.peakYear === 2027;
    setHero({
      name: s.name,
      kicker: "Meteor shower",
      sub: "Radiant near " + s.radiant,
      copy:
        "Trace simulated streaks to their radiant. " +
        (imo ? "IMO 2027 activity window " : "Typical activity window ") +
        moonDay(s.start) +
        " – " +
        moonDay(s.end) +
        ".",
      facts: [
        fact(imo ? "2027 peak · UTC" : "Typical peak", dateLabel(s.month, s.day)),
        fact("Entry speed", s.speedKmS + " km/s"),
      ],
      action: "Shower calendar",
      actionIcon: "comet",
    });
  } else if (body.satellite || body.starType) {
    const parent = objects.get(body.parent);
    setHero({
      name: body.name,
      kicker: body.kind,
      sub: body.satellite
        ? "Orbiting " + parent.name
        : parent?.system
          ? parent.name + " · Host star"
          : "Stellar neighbourhood",
      copy: polarNote(body.id) || body.description,
      facts: body.satellite
        ? [
            fact("Mean diameter", fmt(body.sizeKm) + " km"),
            fact("Orbit period", fmt(body.period, 3) + " days"),
          ]
        : body.id === "sun"
          ? [fact(...body.facts.find(([key]) => key === "Age")), fact("Axial tilt", "7.25°")]
          : body.facts.slice(0, 2).map(([label, value]) => fact(label, value)),
      action: body.satellite ? "Moon profile" : "Star profile",
    });
    secondary.innerHTML = icon("info") + "<span>More info</span>";
    $("#hero-copy").removeAttribute("title");
    if (body.satellite)
      $("#map-link span").textContent = "Back to " + parent.name;
    else if (body.parent !== system.id)
      $("#map-link span").textContent = "Star chart";
  } else {
    const local = kind === "local",
      exo = !!body.letter;
    const [sub, copy] = blurbs[body.id] || [
      "Orbiting " + system.name,
      "Planet " +
        (system.planets.indexOf(body) + 1) +
        " of " +
        system.planets.length +
        " orbiting " +
        system.name +
        ", " +
        fmt(system.distanceLy, 1) +
        " light-years away. Open Planet info to model a transit.",
    ];
    setHero({
      name: body.name,
      kicker: exo ? exoplanetView(body).label : body.type,
      sub,
      copy: exo
        ? exoplanetView(body).summary
        : local
          ? copy
          : body.description || copy,
      facts: [
        fact(exo ? "Est. diameter" : "Equatorial diameter", fmt(body.diameterKm) + " km"),
        fact(
          exo ? "Orbit period" : "Sidereal orbit",
          fmt(body.periodDays, body.periodDays < 100 ? 2 : 1) + " days",
        ),
      ],
      action: local ? "Explore planet" : "Planet info",
      actionIcon: local ? "book" : "info",
    });
    $("#hero-copy").removeAttribute("title");
    if (!local) {
      $("#profile-extra").innerHTML =
        '<button id="orbital-data" aria-label="More orbital data"><span class="data-label">Orbital data ↗</span>' +
        (body.catalogDistanceAU != null
          ? fact("Modeled axis", "≈" + Number(body.distanceAU.toPrecision(3)) + " AU")
          : fact("Semimajor axis", fmt(body.distanceAU, 4) + " AU")) +
        (exo
          ? fact("Radius", fmt(body.radiusEarth, 3) + " Earth radii")
          : fact("Gravity", body.gravity + " m/s²")) +
        '</button><a target="_blank" rel="noreferrer" href="' +
        body.source +
        '">NASA planet record</a>';
    }
  }
  document.title =
    "Orbital Atlas · " +
    (kind === "systems"
      ? "Star systems"
      : kind === "phenomena"
        ? "Phenomena"
        : kind === "map"
          ? system.name
          : kind === "shower"
            ? v.shower.name
            : body.name + (kind === "profile" ? " profile" : ""));
  const place = kind === "map" ? "system/" + system.id :
    kind === "shower" ? "shower/" + v.shower.id :
    (kind === "profile" ? "planet/" : "local/") + body.id;
  rememberVisit(library ? "" : "./#/" + place,
    kind === "map" ? system.name : kind === "shower" ? v.shower.name : body.name);
  drawDock(system, kind === "map" || library ? "" : body.id);
  clock();
}
function drawDock(system, selected) {
  const key = system.id + ":" + selected;
  if (key === lastDock) return;
  lastDock = key;
  $("#dock-count").textContent =
    String(system.planets.length).padStart(2, "0") + " bodies";
  $("#planet-list").style.setProperty("--count", system.planets.length);
  $("#planet-list").innerHTML = system.planets
    .map((p, i) => {
      const image =
        '<canvas aria-hidden="true" width="52" height="52"></canvas>';
      return (
        '<a data-planet="' +
        p.id +
        '" href="#/planet/' +
        p.id +
        '" aria-label="' +
        p.name +
        ' planet profile" class="planet-card' +
        (p.id === selected ? " selected" : "") +
        '" ' +
        (p.id === selected ? 'aria-current="true"' : "") +
        ">" +
        image +
        '<span><span class="card-number">' +
        String(i + 1).padStart(2, "0") +
        '</span><span class="card-name">' +
        (p.letter ? p.letter.toUpperCase() : p.name) +
        "</span></span></a>"
      );
    })
    .join("");
  $("#planet-list")
    .querySelectorAll("canvas")
    .forEach((canvas, i) =>
      bindPreview(canvas, objects.get(system.planets[i].id)),
    );
  highlightPlanet();
  const list = $("#planet-list"),
    card = list.querySelector(".selected");
  if (!card) list.scrollLeft = 0;
  if (card && list.scrollWidth > list.clientWidth)
    list.scrollTo({
      left:
        card.offsetLeft -
        list.offsetLeft +
        (card.clientWidth - list.clientWidth) / 2,
      behavior: scene.reduced.matches ? "instant" : "smooth",
    });
}
function showLibrary(kind) {
  const el = $("#library");
  el.scrollTop = 0;
  el.classList.toggle("shower-list", kind === "phenomena");
  if (kind === "systems") {
    el.innerHTML =
      '<div class="eyebrow"><span class="accent-line"></span> Stellar catalog</div><h1>Star systems</h1><p class="intro">Choose a star to explore the worlds in its orbit.</p><div class="library-grid">' +
      systems
        .map(
          (s) =>
            '<article class="system-entry"><a class="system-card" href="#/system/' +
            s.id +
            '">' +
            '<canvas class="mini-scene" aria-hidden="true"></canvas>' +
            '<span class="data-label">' +
            (s === localSystem
              ? "Home system"
              : fmt(s.distanceLy, 1) + " light-years") +
            "</span><h2>" +
            s.name +
            "</h2><p>" +
            systemTag(s) +
            " · " +
            s.planets.length +
            ' planets</p></a><button class="card-info" data-system-info="' +
            s.id +
            '" aria-label="' +
            s.name +
            ' info" title="System info">' +
            icon("info") +
            "</button></article>",
        )
        .join("") +
      "</div>";
    const epoch = simulation.now();
    el.querySelectorAll("canvas.mini-scene").forEach((canvas, i) =>
      bindPreview(canvas, objects.get(systems[i].id), epoch),
    );
  } else {
    const day = new Date(simulation.now());
    calendarDay = day.toISOString().slice(0, 10);
    const active = new Set(activeShowers(day).map((s) => s.id));
    const d = Date.UTC(2000, day.getUTCMonth(), day.getUTCDate()),
      next = (s) =>
        (Date.UTC(2000, s.month - 1, s.day) - d + 366 * 86400000) %
        (366 * 86400000);
    const calendar = showerCalendar(day);
    const imo = calendar.some(s=>s.peakYear===2027);
    const mixed = imo && calendar.some(s=>!s.peakYear);
    const list = [...calendar].sort(
      (a, b) =>
        Number(active.has(b.id)) - Number(active.has(a.id)) ||
        next(a) - next(b),
    );
    el.innerHTML =
      '<div class="calendar-head"><div class="eyebrow"><span class="accent-line"></span> Annual sky calendar</div><a class="calendar-return" href="#' +
      explorerPath +
      '">' +
      icon("radar") +
      ' Return to explorer</a></div><h1>Phenomena</h1><p class="intro">Choose a shower to explore its radiant and simulated trails. ' +
      (mixed ? (day.getUTCFullYear()===2026
        ? 'Only the Quadrantids use the upcoming January peak. Other showers use typical AMS dates. '
        : 'The next Quadrantids use typical AMS dates. Other showers have year-specific dates. ') : '') +
      (imo ? 'Year-specific dates follow the <a href="https://www.imo.net/files/data/calendar/cal2027.pdf#page=25" target="_blank" rel="noopener noreferrer">IMO 2027 calendar</a> in UTC.' :
        'Typical dates use AMS 2026. Actual peaks vary by year.') +
      '</p><div class="library-grid">' +
      list
        .map(
          (s) =>
            '<a class="shower-card" href="#/shower/' +
            s.id +
            '"><span class="data-label">' +
            (active.has(s.id)
              ? '<span class="active-shower"><b></b> In season</span>'
              : (s.peakYear ? "2027 peak " : "Typical peak ") + dateLabel(s.month, s.day)) +
            "</span><h2>" +
            s.name +
            "</h2><p>" +
            s.radiant +
            " · " +
            moonDay(s.start) +
            " – " +
            moonDay(s.end) +
            "</p></a>",
        )
        .join("") +
      "</div>";
  }
}
$("#hero-action").addEventListener("click", () => {
  if (view.kind === "map") info.open(view.system.id);
  else if (view.kind === "profile") info.open(view.body.id);
  else if (view.kind === "shower") navigate("/phenomena");
  else if (view.body.satellite || view.body.starType) visitSky(view.body.id);
  else navigate("/planet/" + view.body.id);
});
const openTrails = () => scene.encounters.meteors(scene.events);
$("#trails").onclick = openTrails;
$("#hero-secondary").onclick = () => {
  if (view.kind === "shower") return openTrails();
  if (view.kind === "map" && view.system.id === "sol")
    return scene.encounters.browse();
  if (view.kind === "map") navigate("/systems");
  else if (view.kind === "profile") navigate("/system/" + view.system.id);
  else info.open(view.body.id);
};
$("#system-crumb").onclick = () => info.open(view.system.id);
$("#profile-extra").addEventListener("click", (e) => {
  if (e.target.closest("#orbital-data")) info.open(view.body.id);
});
$("#planet-list").addEventListener("click", (e) => {
  const card = e.target.closest("[data-planet]");
  if (!card || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (view.kind === "profile" && card.dataset.planet === view.body.id) {
    e.preventDefault();
    info.open(view.body.id);
  }
});
$("#library").addEventListener("click", (e) => {
  const card = e.target.closest("[data-system-info]");
  if (card) info.open(card.dataset.systemInfo);
});
$("#map-link").addEventListener("click", () => {
  if (view.body.starType && view.body.parent !== view.system.id)
    return visitSky("star-chart");
  navigate(
    view.body.satellite
      ? "/local/" + view.body.parent
      : view.kind === "map"
        ? "/local/" + view.body.id
        : "/system/" + view.system.id,
  );
});
$("#zoom-in").onclick = () => scene.zoom(-0.34);
$("#zoom-out").onclick = () => scene.zoom(0.34);
const angles = [
  ["pole", "Pole view"],
  ["edge", "Edge-on"],
  ["home", "Tilted view"],
];
let angleStep = 0;
function showAngle(index) {
  angleStep = index;
  $("#angle span").textContent = angles[index][1];
  scene.toolBounds = null;
}
$("#angle").onclick = () => {
  scene.stopAuto();
  scene.viewRings(angles[angleStep][0]);
  showAngle((angleStep + 1) % angles.length);
};
$("#recenter").onclick = () => {
  showAngle(0);
  scene.stopAuto();
  scene.reset(view.kind === "map");
  notify("Camera reset");
};
for (const key of ["orbits", "labels"])
  $("#" + key).addEventListener("click", (e) => {
    scene[key] = !scene[key];
    e.currentTarget.setAttribute("aria-pressed", String(scene[key]));
  });
const fullscreen = $("#fullscreen");
function syncFullscreen() {
  const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
  fullscreen.title = on ? "Exit fullscreen" : "Enter fullscreen";
  fullscreen.setAttribute("aria-label", fullscreen.title);
  fullscreen.innerHTML = icon(on ? "collapse" : "expand");
}
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      await exit.call(document);
    } else {
      const enter =
        document.documentElement.requestFullscreen ||
        document.documentElement.webkitRequestFullscreen;
      if (!enter) {
        notify("Use your browser’s fullscreen control");
        return;
      }
      await enter.call(document.documentElement);
    }
  } catch {
    notify("Fullscreen is unavailable in this browser");
  }
});
document.addEventListener("fullscreenchange", syncFullscreen);
document.addEventListener("webkitfullscreenchange", syncFullscreen);
installPreviews((id) => info.open(id), null, scene);
setupFeedback(() => {
  info.close(true);
  const id = view.kind === "map" ? view.system.id :
    ["local", "profile"].includes(view.kind) ? view.body.id : null;
  return {
    topic: document.title.replace("Orbital Atlas · ", ""),
    file: id && objects.has(id) ? sourceFileFor(objects.get(id)) : "astronomy.js",
  };
});
$("#about").onclick = () => {
  info.close(true);
  $("#credits").showModal();
};
$(".dialog-close").onclick = () => $("#credits").close();
$("#credits").addEventListener("click", (e) => {
  if (e.target === $("#credits")) {
    const b = e.target.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      e.target.close();
  }
});
window.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,select,textarea,[contenteditable]")) return;
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    document.querySelector("dialog:modal") ||
    info.opened
  )
    return;
  if (scene.inLibrary) return;
  if (e.key.toLowerCase() === "i") {
    if (view.kind === "shower") return openTrails();
    info.open(view.kind === "map" ? view.system.id : view.body.id);
    return;
  }
  if (e.key === "+" || e.key === "=") {
    e.preventDefault();
    scene.zoom(-0.34);
  } else if (e.key === "-") {
    e.preventDefault();
    scene.zoom(0.34);
  } else if (e.key === "ArrowLeft" && e.target === $("#main")) {
    scene.rotate(-0.12, 0);
    e.preventDefault();
  } else if (e.key === "ArrowRight" && e.target === $("#main")) {
    scene.rotate(0.12, 0);
    e.preventDefault();
  } else if (
    ["ArrowUp", "ArrowDown"].includes(e.key) &&
    e.target === $("#main")
  ) {
    scene.rotate(0, e.key === "ArrowUp" ? -0.12 : 0.12);
    e.preventDefault();
  }
});
const isoDay = (date) => date.toISOString().slice(0, 10);
const dateDisplay = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const rateNames = { 0: "Paused", 1: "1×", 3600: "1 hour/s", 86400: "1 day/s" };
function clock() {
  const d = new Date(simulation.now()),
    iso = d.toISOString();
  info.syncTime(d.getTime(), simulation.live);
  const shower = view.kind === "shower";
  // The clock can follow UTC while every streak is generated locally.
  // Even outside a shower's usual window there is no recorded event to replay.
  const badge = $("#time-badge");
  badge.lastElementChild.textContent = simulation.rate === 0
    ? "PAUSED"
    : shower || !simulation.live
      ? "SIM"
      : "LIVE";
  badge.classList.toggle("time-shifted", shower || !simulation.live);
  if (shower) {
    const calendar = showerCalendar(d);
    if (!calendar.includes(view.shower)) {
      view.shower = scene.shower = calendar.find(item => item.id === view.shower.id);
      renderUI(view);
    }
    const inSeason = activeShowers(d).includes(view.shower);
    const seasonLabel = inSeason
      ? "Meteor simulation · In season"
      : "Meteor simulation · Off season";
    if ($("#hero-kicker").textContent !== seasonLabel)
      $("#hero-kicker").textContent = seasonLabel;
  }
  const date = dateDisplay.format(d),
    time = iso.slice(11, 19) + " UTC";
  $("#utc").textContent = simulation.live ? time : date + " · " + time;
  $("#utc").dateTime = iso;
  $("#utc").title = d.toUTCString();
  $("#panel-date").textContent = date + " · " + time;
  $("#panel-date").dateTime = iso;
  $("#rate-label").textContent = rateNames[simulation.rate];
  $("#time-limit").hidden = !simulation.atLimit;
  $("#return-now").disabled = simulation.live;
  $("#time-toggle").classList.toggle("time-shifted", !simulation.live);
  document.querySelectorAll("[data-rate]").forEach((b) => {
    b.disabled = simulation.atLimit;
    b.setAttribute(
      "aria-pressed",
      String(Number(b.dataset.rate) === simulation.rate),
    );
  });
  if (view.kind === "phenomena" && calendarDay !== isoDay(d)) {
    if (!calendarDay || showerCalendar(calendarDay) !== showerCalendar(d)) {
      const focused = document.activeElement.closest?.(".shower-card")?.hash;
      showLibrary("phenomena");
      if (focused) document.querySelector('.shower-card[href="' + focused + '"]')?.focus();
      return;
    }
    calendarDay = isoDay(d);
    const active = new Set(activeShowers(d).map((s) => s.id));
    for (const shower of showerCalendar(d)) {
      const badge = $(
        "#library a[href='#/shower/" + shower.id + "'] .data-label",
      );
      if (badge)
        badge.innerHTML = active.has(shower.id)
          ? '<span class="active-shower"><b></b> In season</span>'
          : (shower.peakYear ? "2027 peak " : "Typical peak ") + dateLabel(shower.month, shower.day);
    }
  }
}
$("#seek-date").onsubmit = event => {
  event.preventDefault();
  if (!simulation.seek($("#orbit-date").valueAsNumber)) return;
  scene.centerLens();
  scene.viewChanged = true;
  toggleTime(false);
  clock();
  navigate("/system/sol");
  $("#main").focus({preventScroll:true});
};
function toggleTime(open) {
  if (open) $("#orbit-date").value = isoDay(new Date(simulation.now()));
  $("#time-panel").hidden = !open;
  $("#time-toggle").setAttribute("aria-expanded", String(open));
}
$("#time-toggle").onclick = () => toggleTime($("#time-panel").hidden);
$("#time-panel").addEventListener("click", (e) => {
  const preset = e.target.closest("[data-rate]");
  if (preset) simulation.setRate(Number(preset.dataset.rate));
  else if (e.target.closest("#return-now")) simulation.returnToNow();
  else return;
  clock();
  if (!preset) $("#time-toggle").focus({ preventScroll: true });
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".time-control")) toggleTime(false);
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".time-control")) toggleTime(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#time-panel").hidden) {
    e.preventDefault();
    toggleTime(false);
    $("#time-toggle").focus({ preventScroll: true });
  }
});
applyIcons();
clock();
setInterval(clock, 1000);
window.addEventListener("hashchange", () => transition());
await transition(true);

// The fragment belongs to the router. A keyboard skip only moves focus.
$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  $("#main").focus({ preventScroll: true });
});
finishStartup();
