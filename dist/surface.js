import { viewpoint, panorama } from "./flight-places.js";

// Limit the search to the immediate neighbourhood. A bounding box alone
// would include more distant pictures at the corners.
const range = 85;
export function photoQuery([lat, lon]) {
  // Do not encode the exact viewpoint in the midpoint of the request.
  // Enlarge the box by half a grid step, then apply the true radius locally.
  lat = Math.round(lat * 1000) / 1000;
  lon = Math.round(lon * 1000) / 1000;
  const dy = range / 111195 + 0.0005,
    dx = dy / Math.cos((lat * Math.PI) / 180);
  const url = new URL("https://api.panoramax.xyz/api/search");
  url.searchParams.set(
    "bbox",
    [Math.max(-180, lon - dx), lat - dy, Math.min(180, lon + dx), lat + dy]
      .map((x) => x.toFixed(6))
      .join(","),
  );
  url.searchParams.set("limit", "60");
  return url;
}
export function nearbyPhoto([lat, lon], features) {
  let best, fallback;
  if (!Array.isArray(features)) throw Error("Bad photo response");
  for (const item of features) {
    if (
      !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(item?.id) ||
      item.geometry?.type !== "Point"
    )
      continue;
    const [x, y] = item.geometry.coordinates ?? [];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const distance =
      111195 * Math.hypot(y - lat, (x - lon) * Math.cos((lat * Math.PI) / 180));
    if (distance > range) continue;
    if (!fallback || distance < fallback.distance)
      fallback = { id: item.id, distance };
    const properties = item.properties,
      url = item.assets?.sd?.href;
    if (
      properties?.["pers:interior_orientation"]?.field_of_view !== 360 ||
      !Number.isFinite(properties["view:azimuth"]) ||
      properties.license !== "CC-BY-SA-4.0" ||
      typeof properties["geovisio:producer"] !== "string" ||
      !properties["geovisio:producer"].trim() ||
      !/^https:\/\/panoramax\.(openstreetmap|ign)\.fr\/derivates\/[a-f0-9/-]+\/sd\.jpg$/i.test(
        url,
      )
    )
      continue;
    if (!best || distance < best.distance)
      best = {
        id: item.id,
        distance,
        url,
        azimuth: properties["view:azimuth"],
        author: properties["geovisio:producer"],
        date: properties.datetime?.slice(0, 10),
      };
  }
  return best ?? fallback;
}

// The miniature plan and perspective camera use the same east/south axes.
// Rasterize the static map only once for each location.
function plan(city) {
  const base = document.createElement("canvas");
  base.width = base.height = 300;
  const ctx = base.getContext("2d");
  ctx.fillStyle = "#0c1624";
  ctx.fillRect(0, 0, 300, 300);
  ctx.translate(150 - city.site.x * 1.35, 150 - city.site.z * 1.35);
  ctx.scale(1.35, 1.35);
  function path(points) {
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  }
  for (const { rings, water } of [...city.land, ...city.blocks]) {
    ctx.beginPath();
    rings.forEach(path);
    ctx.fillStyle = water ? "#275582" : water === false ? "#244038" : "#37445a";
    ctx.fill("evenodd");
  }
  ctx.strokeStyle = "#8493a6";
  ctx.lineCap = "round";
  for (const road of city.roads) {
    ctx.beginPath();
    path(road.path);
    ctx.lineWidth = road.width * 0.7;
    ctx.stroke();
  }
  return (canvas, point, yaw) => {
    const c = canvas.getContext("2d");
    c.drawImage(base, 0, 0);
    c.fillStyle = "white";
    c.font = "bold 22px sans-serif";
    c.fillText("N", 142, 30);
    c.beginPath();
    c.arc(150, 150, 6, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(
      150 + 1.35 * (point.x - city.site.x),
      150 + 1.35 * (point.z - city.site.z),
    );
    c.rotate(yaw);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 82, -2.2, -0.94);
    c.fillStyle = "#ffc87860";
    c.fill();
    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(12, 12);
    c.lineTo(0, 7);
    c.lineTo(-12, 12);
    c.closePath();
    c.fillStyle = "#ffcd86";
    c.strokeStyle = "#091423";
    c.lineWidth = 3;
    c.stroke();
    c.fill();
    c.restore();
  };
}

// Remember the heading of each tap. Bound the queue so holding a key
// cannot send the camera walking on after the user has let go.
export function walkingSteps(motion, move) {
  const pending = [];
  let frame = null;
  function start(yaw) {
    const began = performance.now();
    let moved = 0;
    function tick(now) {
      const t = motion.matches ? 1 : Math.min(1, Math.max(0, (now - began) / 360));
      const distance = 3 * t * t * (3 - 2 * t);
      const blocked = move(yaw, distance - moved);
      moved = distance;
      if (!blocked && t < 1) frame = requestAnimationFrame(tick);
      else if (pending.length) start(pending.shift());
      else frame = null;
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    push(yaw, repeat = false) {
      if (frame === null) start(yaw);
      else if (!repeat && pending.length < 3) pending.push(yaw);
    },
    cancel() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      pending.length = 0;
    },
  };
}

export function surfaceControls({
  canvas,
  selectStop,
  redraw,
  resetDirection,
  motion,
}) {
  const $ = (id) => document.getElementById(id);
  const tools = $("surface-tools"),
    dialog = $("photo-dialog"),
    open = $("open-surface");
  const panel = document.querySelector(".descent-panel"),
    mast = document.querySelector(".atlas-mast");
  let city, walk, view, paint, request;
  const active = () => !tools.hidden;
  const status = (text) => {
    if ($("walk-status").textContent !== text)
      $("walk-status").textContent = text;
  };
  const movement = walkingSteps(motion, (yaw, distance) => {
    const reason = walk.step(yaw, distance);
    redraw();
    status(reason || Math.round(walk.offset) + " m from landing · Drag to look");
    return reason;
  });
  function cancel() {
    movement.cancel();
    if (dialog.open) dialog.close();
  }
  function expand(value) {
    if (active() === value) return;
    cancel();
    document.body.classList.toggle("surface-open", value);
    mast.inert = panel.inert = value;
    tools.hidden = !value;
    open.hidden = value;
    if (value) {
      paint ??= plan(city);
      $("surface-street").textContent =
        city.site.name || $("target-fix").textContent;
      canvas.focus({ preventScroll: true });
      status(
        city.site.water
          ? "Drag to look around"
          : "Drag to look · Use arrows below or WASD to walk",
      );
    } else {
      walk.reset();
      open.focus({ preventScroll: true });
    }
    redraw();
  }
  open.onclick = () => expand(true);
  $("leave-surface").onclick = () => expand(false);
  $("ground-stop").onclick = () => selectStop("surface");
  $("roof-stop").onclick = () => selectStop("rooftops");
  $("walk-reset").onclick = () => {
    cancel();
    walk.reset();
    resetDirection();
    redraw();
    status("Back at landing point");
  };
  function step(direction, repeat = false) {
    if (!view?.ground || city.site.water || dialog.open) return;
    movement.push(view.heading + (direction * Math.PI) / 2, repeat);
  }
  for (const button of tools.querySelectorAll("[data-walk]"))
    button.onclick = () => step(+button.dataset.walk);
  document.addEventListener("focusin", (event) => {
    if (active() && event.target.closest("dialog")) movement.cancel();
  });
  document.addEventListener("keydown", (e) => {
    if (
      !active() || e.defaultPrevented || e.isComposing ||
      e.ctrlKey || e.metaKey || e.altKey ||
      e.target.closest?.("input,textarea,select,[contenteditable]") ||
      (e.target !== document.body && !e.target.closest?.(".descent-scene")) ||
      document.querySelector("dialog[open]")
    ) return;
    if (e.key === "Escape") {
      expand(false);
      return;
    }
    const direction = { w: 0, a: -1, s: 2, d: 1 }[e.key.toLowerCase()];
    if (direction !== undefined) {
      e.preventDefault();
      step(direction, e.repeat);
    }
  });
  let viewer;
  const result = $("photo-result"),
    find = $("find-photo");
  $("see-photos").onclick = () => {
    cancel();
    dialog.showModal();
  };
  $("google-photo").onclick = () =>
    window.open(
      panorama(view.target, walk.point, view.heading, view.pitch),
      "_blank",
      "noopener,noreferrer",
    );
  $("close-photos").onclick = () => dialog.close();
  dialog.onclose = () => {
    request?.abort();
    request = null;
    viewer?.clear();
    $("photo-view").hidden = $("photo-other").hidden = true;
    $("photo-choices").hidden = false;
    $("photo-title").textContent = "Street photos";
    result.textContent = "";
    find.disabled = false;
  };
  find.onclick = async () => {
    const point = viewpoint(view.target, walk.point);
    const controller = (request = new AbortController());
    const timer = setTimeout(() => controller.abort(), 10000);
    find.disabled = true;
    $("photo-other").hidden = true;
    $("photo-other").removeAttribute("href");
    result.textContent = "Checking within " + range + " m…";
    try {
      const response = await fetch(photoQuery(point), {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
      if (!response.ok) throw Error("Unavailable");
      const match = nearbyPhoto(point, (await response.json()).features);
      if (controller !== request || !dialog.open) return;
      if (!match) {
        result.textContent =
          "No Panoramax photo found within " +
          range +
          " m. Try Google Street View or return to the model.";
        return;
      }
      const link = "https://api.panoramax.xyz/?focus=pic&pic=" + match.id;
      $("photo-other").href = link;
      $("photo-other").hidden = false;
      if (!match.url) {
        result.textContent =
          "Photo found " +
          Math.round(match.distance) +
          " m away. Open it on Panoramax.";
        return;
      }
      result.textContent = "Loading 360° photo…";
      const [imageResponse, { photoRenderer }] = await Promise.all([
        fetch(match.url, {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
        }),
        import("./street-photo.js"),
      ]);
      if (!imageResponse.ok) throw Error("No image");
      const image = await createImageBitmap(await imageResponse.blob());
      try {
        if (controller !== request || !dialog.open || controller.signal.aborted)
          return;
        viewer ??= photoRenderer($("photo-sphere"), $("photo-controls"));
        $("photo-credit").href = link;
        $("photo-credit").textContent =
          "© " +
          match.author +
          " · Panoramax ↗" +
          (match.date ? " · " + match.date : "");
        $("photo-other").hidden = $("photo-choices").hidden = true;
        $("photo-view").hidden = false;
        $("photo-title").textContent =
          "Panoramax · " + Math.round(match.distance) + " m away";
        viewer.show(image, view, match.azimuth);
      } finally {
        image.close();
      }
    } catch {
      if (request === controller) {
        $("photo-other").hidden = !$("photo-other").hasAttribute("href");
        $("photo-view").hidden = true;
        $("photo-choices").hidden = false;
        $("photo-title").textContent = "Street photos";
        result.textContent =
          "Photo unavailable. Try again or use Google Street View.";
      }
    } finally {
      clearTimeout(timer);
      if (request === controller) find.disabled = false;
    }
  };
  return {
    cancel,
    active,
    close: () => expand(false),
    get position() {
      return walk?.point;
    },
    load(data, walker) {
      city = data;
      walk = walker;
      paint = null;
    },
    update(state) {
      const arriving = state?.ground && !view?.ground;
      view = state;
      open.hidden = active() || !state;
      if (!active()) return;
      if (!state) {
        expand(false);
        return;
      }
      $("walk-keys").hidden = !state.ground || !!city.site.water;
      $("see-photos").hidden = !state.ground || !!city.site.water;
      $("ground-stop").setAttribute("aria-pressed", String(state.street));
      $("roof-stop").setAttribute("aria-pressed", String(!state.street));
      $("surface-place").textContent =
        $("descent-altitude").textContent + " · 3D reconstruction";
      if (arriving)
        status(
          city.site.water
            ? "Drag to look around"
            : "Drag to look · Use arrows below or WASD to walk",
        );
      if (!state.ground)
        status(
          state.street
            ? "Descending to street level"
            : "Drag to look · Select Street to walk",
        );
      paint($("walk-map"), walk.point, state.heading);
    },
  };
}
