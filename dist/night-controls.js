import { validCoordinates, requestLocation } from "./device-location.js";
export { validCoordinates, requestLocation };

import { direction } from "./horizon.js";
import { cities, skyClock, suggestions } from "./night-guide.js";
import { sendAlignment, takeNightSky } from "./align-handoff.js";

export function nightControls({ scene, showPanel, dialog, title, make, targetList, objects, displayName }) {
  const $ = (s) => document.querySelector(s);
  const incoming = location.hash === "#night-sky" ? takeNightSky() : null;
  let place = incoming?.place ?? cities[0],
    preview = incoming?.time,
    offset = 0,
    timer,
    request = 0;
  const time = $("#night-time"),
    list = $("#night-list"),
    controls = $("#night-tools");
  const clearButton = $("#night-clear"), notes = $("#notes-open"), visit = $("#enter-object");
  let selected, fromPlan, resume, baseline;
  const known = id => objects.get("night-sky").children.includes(id);
  const participants = incoming?.participants?.filter(known) ?? [];
  if (incoming?.target && known(incoming.target))
    resume = {id: incoming.target, zoom: participants.length === 2 ? 4 : 2.4, fromPlan: false};
  const chartTime = () => new Date((preview ?? Date.now()) + offset * 3600000);
  $("#night-aligns").onclick = event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (!sendAlignment(place, chartTime(), selected)) {
      event.preventDefault();
      time.textContent = "Storage blocked. Tap Aligns again for Kolkata.";
      $("#night-aligns").onclick = null;
    }
  };

  function subject() {
    const p = scene.points.get(selected);
    const name = p && displayName(objects.get(selected));
    const companions = preview == null ? [] : participants.filter(id => id !== selected && scene.points.has(id));
    scene.stage.classList.toggle("night-selection", !!p);
    for (const [id, pin] of scene.pinsById) {
      pin.classList.toggle("located", id === selected);
      pin.classList.toggle("night-companion", companions.includes(id));
    }
    clearButton.hidden = visit.hidden = !p;
    if (p) visit.href = "#" + selected;
    visit.querySelector("span").textContent = p ? "Visit" : baseline.visit;
    notes.querySelector("span").textContent = p ? "Notes" : baseline.notes;
    list.textContent = p ? "List" : "Above horizon";
    $("#sky-title").textContent = name || baseline.title;
    if (companions.length && participants.includes(selected)) {
      const label = companions.length > 2 ? companions.length + " companions"
        : companions.map(id => displayName(objects.get(id))).join(" · ");
      $("#sky-title").append(make("small", "alignment-with", " ○ " + label));
    }
    $("#sky-kind").textContent = p ? direction(p) : baseline.summary;
  }
  function clear(message = "Whole sky") {
    selected = null;
    scene.aimNight(null, 1);
    subject();
    $("#sky-status").textContent = message;
    if (document.activeElement === document.body || document.activeElement.hidden)
      list.focus({preventScroll:true});
  }
  clearButton.onclick = () => clear();
  function locate(id, suggested) {
    if (!scene.points.has(id)) return;
    selected = id;
    fromPlan = suggested;
    subject();
    scene.aimNight(id, Math.max(2.4, scene.goalZoom));
    $("#sky-status").textContent = $("#sky-title").textContent + " · " + direction(scene.points.get(id));
    dialog.addEventListener("close", () => {
      if (scene.night && selected === id && !dialog.open) notes.focus({preventScroll:true});
    }, {once:true});
    dialog.close();
  }
  // Remember only the immediate round trip in this document. In particular,
  // coordinates must never enter a hash, history state or saved destination.
  function depart(next) {
    if (scene.night && scene.points.has(next)) {
      resume = {id:next, zoom:scene.goalZoom, fromPlan:next === selected && fromPlan};
    } else if (next !== "night-sky") resume = null;
    selected = null;
    clearButton.hidden = true;
    scene.stage.classList.remove("night-selection");
  }

  function displayTime(el, date, light = "") {
    const { local, utc } = clock(date);
    if (el === time && preview != null) {
      const seconds = ":" + String(date.getUTCSeconds()).padStart(2, "0");
      const stamp = utc.replace(",", " " + date.getUTCFullYear() + ",").replace(" UTC", seconds + " UTC");
      el.replaceChildren(
        make("span", "", (local ? local + seconds + " · " : "") + light),
        make("small", "", "Preview · " + stamp),
      );
    } else {
      el.replaceChildren(make("span", "", (local || utc) + (light ? " · " + light : "")));
      if (local) el.append(make("small", "", utc));
    }
    el.dateTime = date.toISOString();
  }
  let clock = skyClock(place[3]);
  const update = async (animate = false) => {
    clearTimeout(timer);
    const ticket = ++request;
    if (!scene.night || document.hidden) return;
    $("#night-place span").textContent = place[0];
    $("#night-prev").disabled = offset <= -24;
    $("#night-next").disabled = offset >= 24;
    $("#night-now").setAttribute("aria-pressed", String(preview == null && !offset));

    try {
      const { observe } = await import("./observer.js");
      if (ticket !== request || !scene.night) return;
      const date = chartTime();
      const sky = observe(date, place[1], place[2]);
      displayTime(time, date, sky.light);
      baseline.summary =
        sky.targets.length +
        " above horizon · " +
        (offset
          ? (offset > 0 ? "+" : "") + offset + (preview == null ? "h from now" : "h from preview")
          : preview == null ? "Live calculation" : "Alignment preview");
      list.disabled = false;
      scene.sky = sky;
      const focus = document.activeElement.closest(".map-pin")?.dataset.id;
      const changed =
        sky.targets.length !== scene.points.size ||
        sky.targets.some((p) => !scene.points.has(p.id));
      if (animate && !selected) scene.aimNight(null, 1);
      scene.layout();
      if (changed) {
        scene.hovered = null;
        scene.buildPins();
        if (focus)
          (scene.pinsById.get(focus)?.firstElementChild || list).focus({
            preventScroll: true,
          });
      }
      // Altitudes can change without adding or removing any pins.
      if (!changed) {
        for (const [id,pin] of scene.pinsById)
          pin.querySelector(".pin-info").textContent = direction(scene.points.get(id));
      }
      if (resume) {
        selected = resume.id;
        fromPlan = resume.fromPlan;
        scene.aimNight(selected, resume.zoom, true);
        resume = null;
      }
      if (selected && !scene.points.has(selected)) {
        const name = displayName(objects.get(selected));
        clear(name + " is below this horizon.");
        $("#sky-kind").textContent = name + " below horizon";
      } else {
        if (selected && scene.nightAnchor) scene.aimNight(selected, scene.goalZoom);
        subject();
      }
      scene.draw(performance.now());
      const openSheet = dialog.querySelector(".night-plan")?.parentElement;
      if (dialog.open && openSheet) overhead(openSheet);
      if (animate && !scene.reduced.matches) {
        for (const el of [scene.canvas, scene.pins])
          el.animate([{ opacity: 0.35 }, { opacity: 1 }], {
            duration: 380,
            easing: "ease-out",
          });
      }
      if (preview == null)
        timer = setTimeout(() => update(), 60000 - (Date.now() % 60000) + 50);
    } catch (error) {
      if (ticket !== request) return;
      time.textContent = "Sky data unavailable · reload to retry";
      list.disabled = true;
      console.error("Could not calculate the local sky", error);
    }
  };
  $("#night-prev").onclick = () => {
    offset--;
    update(true);
  };
  $("#night-next").onclick = () => {
    offset++;
    update(true);
  };
  $("#night-now").onclick = () => {
    preview = undefined;
    offset = 0;
    update(true);
  };
  $("#night-place").onclick = () => showPanel("location");
  list.onclick = () => {
    showPanel("overhead");
    if (!selected) return;
    const row = '[data-locate="' + selected + '"]';
    const target = dialog.querySelector(".night-alignment " + row)
      || dialog.querySelector((fromPlan ? ".night-plan " : ".night-all ") + row)
      || dialog.querySelector(row);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"center",behavior:"instant"});
  };
  document.addEventListener("visibilitychange", () => {
    if (scene.night) update();
  });
  function setPlace(coords) {
    place = coords;
    clock = skyClock(place[3]);
    dialog.close();
    update(true);
  }
  function locationSheet(sheet) {
    const area = make("div", "locations");
    const geo = make("button", "chart-action", "Use my location");
    const message = make("p", "location-message", "");
    message.setAttribute("role", "status");
    const choices = make("div", "city-choices");
    for (const city of cities) {
      const button = make("button", "chart-action", city[0]);
      button.setAttribute("aria-pressed", String(place === city));
      button.onclick = () => setPlace(city);
      choices.append(button);
    }
    const pair = make("div", "coordinates");
    const inputs = ["Latitude", "Longitude"].map((label, index) => {
      const field = make("label", "", label);
      const input = make("input", "index-search");
      input.autocomplete = "off";
      input.spellcheck = false;
      input.maxLength = 14;
      input.value = String(place[index + 1]);
      input.onkeydown = (e) => {
        if (e.key === "Enter") apply.click();
      };
      field.append(input);
      pair.append(field);
      return input;
    });
    const apply = make("button", "chart-action", "Apply coordinates");
    apply.onclick = () => {
      const [lat, lon] = inputs.map((i) =>
        i.value.trim().replace("−", "-").replace(",", "."),
      );
      if (!validCoordinates(lat, lon)) {
        message.textContent =
          "Enter latitude from −90 to 90 and longitude from −180 to 180.";
        return;
      }
      setPlace(["Custom", Number(lat), Number(lon)]);
    };
    geo.onclick = () => {
      const fail = () => {
        geo.disabled = false;
        message.textContent =
          "Location unavailable. Pick a city or enter coordinates below.";
      };
      geo.disabled = true;
      message.textContent = "Waiting for location…";
      requestLocation(
        navigator,
        (coords) => {
          if (dialog.open && geo.isConnected)
            setPlace(["My location", ...coords]);
        },
        fail,
      );
    };
    area.append(
      geo,
      choices,
      pair,
      make("p", "", "Use negative values for south and west."),
      apply,
      message,
    );
    sheet.replaceChildren(
      title("Observing location"),
      make(
        "p",
        "",
        "Choose a city or use your device. Device coordinates are rounded to 0.01°. Aligns receives this location once in this tab. Reload to reset.",
      ),
      area,
    );
  }
  function route() {
    const on = scene.night;
    controls.hidden = list.hidden = !on;
    if (on) {
      baseline = {title:$("#sky-title").textContent, notes:notes.querySelector("span").textContent,
        visit:visit.querySelector("span").textContent};
      list.textContent = "Above horizon";
      $("#night-open").setAttribute("aria-current", "page");
      time.textContent = "Calculating local sky…";
      list.disabled = true;
    } else $("#night-open").removeAttribute("aria-current");
    update();
  }
  function events() {
    const box = make("details","oi-evidence atlas-events");
    const status = make("p","oi-caption","Calculating…");
    const start = scene.sky.date;
    const [,lat,lon] = place;
    box.append(make("summary","","Tonight · next 24 hours"),status);
    box.ontoggle = async () => {
      if (!box.open) return;
      box.ontoggle = null;
      try {
        const {nightEvents} = await import("./observer.js");
        const rows = nightEvents(start,lat,lon);
        status.textContent = (clock(start).local ? place[0] + " local time with UTC below. " : "Times in UTC. ") +
          "Approximate crossings at sea level. Terrain and weather affect visibility.";
        if (!rows.some(row=>row.name==="Sun"))
          box.append(make("p","","No sunrise or sunset during this interval."));
        for (const {date,name,rising,light} of rows) {
          const row = make("div","");
          const when = make("time", "");
          displayTime(when, date);
          row.append(when,make("span","",name+(rising?" rises":" sets")));
          if(name!=="Sun") row.append(make("small","",light));
          box.append(row);
        }
      } catch {
        status.textContent = "Times unavailable. Reopen Above horizon to try again.";
      }
    };
    return box;
  }
  function overhead(sheet) {
    const {sky} = scene;
    const active = document.activeElement;
    const previous = active.closest(".night-plan") ? ".night-plan " : ".night-all ";
    const expanded = sheet.querySelector(".atlas-events")?.open;
    const scroll = dialog.scrollTop;
    const stamp = make("p", "night-stamp", place[0] + " · " + time.firstChild.textContent);
    if (time.children.length > 1) stamp.append(make("small", "", time.lastChild.textContent));
    const plan = make("section", "night-plan");
    if (preview != null && participants.length) {
      const group = make("section", "night-alignment");
      const up = participants.filter(id => scene.points.has(id));
      const down = participants.filter(id => !scene.points.has(id));
      group.append(make("h3", "", "Alignment preview"));
      if (sky.light === "Daylight")
        group.append(make("p", "", "Simulation only. Never look directly at the Sun."));
      if (down.length)
        group.append(make("p", "", "Below horizon · " + down.map(id => displayName(objects.get(id))).join(", ")));
      if (up.length) group.append(targetList(up));
      plan.append(group);
    }
    const picks = suggestions(sky, objects);
    const description = sky.light === "Daylight"
      ? "Daylight hides most stars. Try a later hour or check sunset in Tonight."
      : sky.light !== "Night"
        ? "Twilight can wash out stars. Check the brighter targets first."
        : "Start at least 20° above the horizon. Clouds and city lights may hide even bright targets.";
    plan.append(make("h3", "", picks.length ? "Where to look" : sky.light),
      make("p", "", description));
    if (picks.length) {
      const reasons = new Map(picks.map(p => [p.id,p.reason]));
      plan.append(targetList([...reasons.keys()], reasons));
    } else if (sky.light !== "Daylight") {
      plan.append(make("p", "", "No guide targets this high. Check the complete list below."));
    }
    if (sky.light !== "Night") {
      const later = make("button", "chart-action", "Try one hour later");
      later.id = "night-later";
      later.disabled = offset >= 24;
      later.onclick = () => $("#night-next").click();
      plan.append(later);
    }
    const all = make("section", "night-all");
    const ids = [...scene.points.keys()].sort(
      (a, b) => scene.points.get(b).altitude - scene.points.get(a).altitude,
    );
    all.append(make("h3", "", "All targets · " + ids.length),
      make("p", "", "Highest first. Bearings run clockwise from north. Daylight and weather affect visibility."),
      targetList(ids));
    const crossings = events();
    crossings.open = !!expanded;
    sheet.replaceChildren(title("Above the horizon"), stamp, crossings, plan, all);

    // Keep a minute refresh from sending a reader back to the first row.
    if (dialog.open) {
      const attr = active.dataset.locate ? "locate" : "target";
      const id = active.dataset[attr];
      const row = id && '[data-' + attr + '="' + id + '"]';
      const next = row ? sheet.querySelector(previous + row) || sheet.querySelector(row)
        : active.id === "night-later" ? sheet.querySelector("#night-later")
        : active.tagName === "SUMMARY" ? crossings.firstElementChild : null;
      if (!active.isConnected) (next && !next.disabled ? next : $("#close-sheet")).focus({preventScroll:true});
      dialog.scrollTop = scroll;
    }
  }
  return { route, locationSheet, overhead, locate, clear, depart, get selected() { return selected; } };
}
