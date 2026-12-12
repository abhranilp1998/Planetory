const cities = [
  ["Kolkata", 22.57, 88.36],
  ["London", 51.51, -0.13],
  ["New York", 40.71, -74.01],
  ["Tokyo", 35.68, 139.69],
  ["Cape Town", -33.92, 18.42],
  ["Sydney", -33.87, 151.21],
];

export function validCoordinates(lat, lon) {
  return [lat, lon].every((value, i) => {
    const s = String(value).trim();
    return (
      /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) &&
      Math.abs(Number(s)) <= (i ? 180 : 90)
    );
  });
}
// This is called exclusively by the explicit location button. Round the fix
// before exposing it to the chart or the coordinate editor.
export function requestLocation(device, select, fail) {
  try {
    if (!device.geolocation) return fail();
    device.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!validCoordinates(coords.latitude, coords.longitude)) return fail();
        select([
          Number(coords.latitude.toFixed(2)),
          Number(coords.longitude.toFixed(2)),
        ]);
      },
      fail,
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    );
  } catch {
    fail();
  }
}
export function nightControls({ scene, showPanel, dialog, title, make }) {
  const $ = (s) => document.querySelector(s);
  let place = cities[0],
    offset = 0,
    timer,
    request = 0;
  const time = $("#night-time"),
    list = $("#night-list"),
    controls = $("#night-tools");
  const update = async (animate = false) => {
    clearTimeout(timer);
    const ticket = ++request;
    if (!scene.night || document.hidden) return;
    $("#night-place span").textContent = place[0];
    $("#night-prev").disabled = offset <= -24;
    $("#night-next").disabled = offset >= 24;
    $("#night-now").setAttribute("aria-pressed", String(!offset));

    try {
      const { observe } = await import("./observer.js");
      if (ticket !== request || !scene.night) return;
      const date = new Date(Date.now() + offset * 3600000);
      const sky = observe(date, place[1], place[2]);
      const stamp = date.toLocaleString("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      time.textContent = stamp + " UTC · " + sky.light;
      $("#sky-kind").textContent =
        sky.targets.length +
        " above horizon · " +
        (offset
          ? (offset > 0 ? "+" : "") + offset + "h from now"
          : "Live calculation");
      list.disabled = false;
      scene.sky = sky;
      const focus = document.activeElement.closest(".map-pin")?.dataset.id;
      const changed =
        sky.targets.length !== scene.points.size ||
        sky.targets.some((p) => !scene.points.has(p.id));
      if (animate) scene.center();
      scene.layout();
      if (changed) {
        scene.hovered = null;
        scene.buildPins();
        if (focus)
          (scene.pinsById.get(focus)?.firstElementChild || list).focus({
            preventScroll: true,
          });
      }
      scene.draw(performance.now());
      if (animate && !scene.reduced.matches) {
        for (const el of [scene.canvas, scene.pins])
          el.animate([{ opacity: 0.35 }, { opacity: 1 }], {
            duration: 380,
            easing: "ease-out",
          });
      }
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
    offset = 0;
    update(true);
  };
  $("#night-place").onclick = () => showPanel("location");
  list.onclick = () => showPanel("overhead");
  document.addEventListener("visibilitychange", () => {
    if (scene.night) update();
  });
  function setPlace(coords) {
    place = coords;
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
        "Choose a city or use your device. The atlas rounds device coordinates to 0.01° and keeps them in this tab until reload.",
      ),
      area,
    );
  }
  function route() {
    const on = scene.night;
    controls.hidden = list.hidden = !on;
    if (on) {
      $("#night-open").setAttribute("aria-current", "page");
      time.textContent = "Calculating local sky…";
      list.disabled = true;
    } else $("#night-open").removeAttribute("aria-current");
    update();
  }
  return {
    route,
    locationSheet,
    stamp: () => place[0] + " · " + time.textContent,
  };
}
