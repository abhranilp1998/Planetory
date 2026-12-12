import {
  PLANETS,
  EXOPLANET_SYSTEMS,
  METEOR_SHOWERS,
  activeShowers,
} from "./astronomy.js";
import { applyIcons, icon } from "./icons.js";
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
const scene = new Scene($("#main"), (id) => navigate("/planet/" + id), onZoom);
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
          view.system === system
            ? view.body
            : system.planets[2] || system.planets[0],
      };
  }
  if (group === "local" && byId.has(id))
    return { kind: "local", ...byId.get(id) };
  if (group === "systems")
    return { kind: group, system: view.system, body: view.body };
  if (group === "phenomena")
    return { kind: group, system: localSystem, body: PLANETS[2] };
  if (group === "shower") {
    const shower = METEOR_SHOWERS.find((s) => s.id === id);
    if (shower)
      return { kind: "shower", system: localSystem, body: PLANETS[2], shower };
  }
  return { kind: "local", system: localSystem, body: PLANETS[2] };
}
function onZoom(amount) {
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
  view = route();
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
    !document.activeElement.closest(".main-nav,.index,.mast-tools")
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
  $("#hero-title").classList.toggle("long", name.length > 7);
  $("#hero-kicker").textContent = kicker;
  $("#hero-sub").textContent = sub;
  $("#hero-copy").textContent = copy;
  $("#hero-facts").innerHTML = facts.join("");
  $("#hero-action").innerHTML =
    icon(actionIcon) + "<span>" + action + "</span>";
}
function renderUI(v) {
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
  $("#library").hidden = !library;
  $("#main").classList.toggle("library-mode", library);
  $("#profile-extra").hidden = kind !== "profile";
  $("#main").classList.toggle("profile-mode", kind === "profile");
  $("#system-crumb").textContent = system.name;
  $("#view-crumb").textContent =
    kind === "map"
      ? "Orbital map"
      : kind === "profile"
        ? "Planet profile"
        : kind === "shower"
          ? "Meteor observation"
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
      sub: solar ? "Our planetary neighborhood" : "Exoplanet system",
      copy: solar
        ? "Eight worlds orbit a single star. Select a planet to enter its local region."
        : system.description,
      facts: [
        fact("Planets", system.planets.length),
        solar
          ? fact("Central star", "Sol")
          : fact("Distance", fmt(system.distanceLy, 1) + " ly"),
      ],
      action: "Star systems",
      actionIcon: "systems",
    });
    $("#view-crumb").textContent = "System view";
    $("#hero-copy").title =
      "Orbital distances are compressed and body sizes are enlarged.";
    $("#hero-sub").textContent = "Orbital map · distances compressed";
  } else if (kind === "shower") {
    const s = v.shower;
    setHero({
      name: s.name,
      kicker: "Meteor shower",
      sub: "Radiant in " + s.radiant,
      copy:
        "Follow simulated trails from a common radiant. The typical activity window runs " +
        moonDay(s.start) +
        " – " +
        moonDay(s.end) +
        ".",
      facts: [
        fact("Typical peak", dateLabel(s.month, s.day)),
        fact("Entry speed", s.speedKmS + " km/s"),
      ],
      action: "Shower calendar",
      actionIcon: "comet",
    });
  } else {
    const local = kind === "local",
      exo = !!body.letter;
    const [sub, copy] = blurbs[body.id] || [
      "Orbiting " + system.name,
      "A distant planet reconstructed from its measured orbit and transit size. Its surface is an artist’s interpretation.",
    ];
    setHero({
      name: body.name,
      kicker: exo ? "Exoplanet · " + system.name : body.type,
      sub,
      copy: local ? copy : body.description || copy,
      facts: [
        fact("Diameter", fmt(body.diameterKm) + " km"),
        fact(
          "Orbit period",
          fmt(body.periodDays, body.periodDays < 100 ? 2 : 1) + " days",
        ),
      ],
      action: local ? "Explore planet" : "System view",
      actionIcon: local ? "book" : "orbit",
    });
    $("#hero-copy").removeAttribute("title");
    if (!local) {
      $("#profile-extra").innerHTML =
        '<span class="data-label" style="color:var(--gold);margin-bottom:13px">Orbital data</span>' +
        fact("Semimajor axis", fmt(body.distanceAU, 4) + " AU") +
        (exo
          ? fact("Radius", fmt(body.radiusEarth, 3) + " Earth radii")
          : fact("Gravity", body.gravity + " m/s²")) +
        '<a target="_blank" rel="noreferrer" href="' +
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
  drawDock(system, kind === "map" || library ? "" : body.id);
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
      const image = p.letter
        ? '<span class="exo-thumb" style="--planet-color:' +
          p.color +
          '"></span>'
        : '<img src="./assets/textures/thumbs/' +
          p.id +
          '.webp" width="52" height="52" alt="">';
      return (
        '<a href="#/planet/' +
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
}
function systemArt(system) {
  const colors = system.planets.map((p) => p.color);
  let marks = "";
  colors.forEach((color, i) => {
    const radius = 13 + i * 9.9,
      angle = i * 1.65 + 0.4,
      x = 110 + radius * Math.cos(angle),
      y = 52 + radius * 0.41 * Math.sin(angle);
    marks +=
      '<ellipse cx="110" cy="52" rx="' +
      radius +
      '" ry="' +
      radius * 0.41 +
      '" stroke="#929da955" fill="none" stroke-width=".8"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      ((i % 3) + 1.9) +
      '" fill="' +
      color +
      '"/>';
  });
  return (
    '<svg class="mini-scene" viewBox="0 0 220 104" aria-hidden="true"><g transform="rotate(-12 110 52)">' +
    marks +
    '<circle cx="110" cy="52" r="7" fill="' +
    (system.color || "#ecc288") +
    '"/></g></svg>'
  );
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
            '<a class="system-card" href="#/system/' +
            s.id +
            '">' +
            systemArt(s) +
            '<span class="data-label">' +
            (s === localSystem
              ? "Home system"
              : fmt(s.distanceLy, 1) + " light-years") +
            "</span><h2>" +
            s.name +
            "</h2><p>" +
            (s.starType || "G-type main-sequence star") +
            " · " +
            s.planets.length +
            " planets</p></a>",
        )
        .join("") +
      "</div>";
  } else {
    const active = new Set(activeShowers().map((s) => s.id));
    const day = new Date(),
      d = Date.UTC(2000, day.getUTCMonth(), day.getUTCDate()),
      next = (s) =>
        (Date.UTC(2000, s.month - 1, s.day) - d + 366 * 86400000) %
        (366 * 86400000);
    const list = [...METEOR_SHOWERS].sort(
      (a, b) =>
        Number(active.has(b.id)) - Number(active.has(a.id)) ||
        next(a) - next(b),
    );
    el.innerHTML =
      '<div class="eyebrow"><span class="accent-line"></span> Earth observations</div><h1>Phenomena</h1><p class="intro">Explore the annual meteor showers. Select a radiant to watch an animated reconstruction.</p><div class="library-grid">' +
      list
        .map(
          (s) =>
            '<a class="shower-card" href="#/shower/' +
            s.id +
            '"><span class="data-label">' +
            (active.has(s.id)
              ? '<span class="active-shower"><b></b> In season</span>'
              : "Peak " + dateLabel(s.month, s.day)) +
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
  if (view.kind === "map") navigate("/systems");
  else if (view.kind === "profile") navigate("/system/" + view.system.id);
  else if (view.kind === "shower") navigate("/phenomena");
  else navigate("/planet/" + view.body.id);
});
$("#map-link").addEventListener("click", () =>
  navigate(
    view.kind === "map"
      ? "/local/" + view.body.id
      : "/system/" + view.system.id,
  ),
);
$("#zoom-in").onclick = () => scene.zoom(-0.34);
$("#zoom-out").onclick = () => scene.zoom(0.34);
$("#recenter").onclick = () => {
  scene.reset();
  notify("Camera centered");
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
$("#about").onclick = () => $("#credits").showModal();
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
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    $("#credits").open ||
    scene.inLibrary
  )
    return;
  if (e.key === "+" || e.key === "=") {
    e.preventDefault();
    scene.zoom(-0.34);
  } else if (e.key === "-") {
    e.preventDefault();
    scene.zoom(0.34);
  } else if (e.key === "ArrowLeft" && e.target === $("#main")) {
    scene.yaw -= 0.12;
    scene.mapYaw -= 0.12;
    e.preventDefault();
  } else if (e.key === "ArrowRight" && e.target === $("#main")) {
    scene.yaw += 0.12;
    scene.mapYaw += 0.12;
    e.preventDefault();
  }
});
function clock() {
  const d = new Date();
  $("#utc").textContent = d.toISOString().slice(11, 19) + " UTC";
  $("#utc").dateTime = d.toISOString();
  $("#utc").title = d.toUTCString();
}
applyIcons();
clock();
setInterval(clock, 1000);
window.addEventListener("hashchange", () => transition());
transition(true);
