import { gaiaSpin } from "./rotation-review.js";
import { paintScale } from "./object-scale.js";
import sample, { elementJD } from "./belt-data.js";
import { asteroids } from "./small-bodies.js";
import { SOURCES } from "./astronomy.js";
import { icon } from "./icons.js";
import { meteorModel } from "./meteor-model.js";
import { modelInspector } from "./encounter-view.js";
import { observations, studyControls } from "./belt-observations.js";
import { spectra } from "./belt-spectra.js";
import { Rocks, rockNote, rockSources, periodReview, previewSpin } from "./rocks.js";
import { homePose, turn } from "./orientation.js";

const DAY = 86400000,
  RAD = Math.PI / 180,
  TAU = Math.PI * 2;
const epochMs = (elementJD - 2440587.5) * DAY;
const photos = new Map(asteroids.map((a) => [a.number, a]));
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const stamp = (ms) =>
  new Date(ms).toISOString().slice(0, 19).replace("T", " ") + " UTC";
const km = (n) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " km";

// The two fixed orbital basis vectors project the ellipse into the same
// heliocentric ecliptic axes as orbitalPosition() in astronomy.js.
export const belt = sample.map(
  ([number, name, a, e, i, node, peri, M, n, diameter, rotation, albedo]) => {
    const c = Math.cos(i * RAD),
      s = Math.sin(i * RAD);
    const h = Math.cos(node * RAD),
      k = Math.sin(node * RAD);
    const u = Math.cos(peri * RAD),
      v = Math.sin(peri * RAD);
    const b = a * Math.sqrt(1 - e * e);
    return {
      number,
      name,
      a,
      e,
      i,
      M,
      n,
      diameter,
      rotation,
      albedo,
      period: 360 / n,
      X: [a * (h * u - k * v * c), a * (k * u + h * v * c), a * v * s],
      Y: [b * (-h * v - k * u * c), b * (-k * v + h * u * c), b * u * s],
    };
  },
);

function onEllipse({ X, Y, e }, E) {
  const q = Math.cos(E) - e,
    r = Math.sin(E);
  return {
    x: X[0] * q + Y[0] * r,
    y: X[1] * q + Y[1] * r,
    z: X[2] * q + Y[2] * r,
  };
}

// Fixed osculating elements + Kepler's equation. UTC substitutes for TDB
// at display precision. No secular drift or other bodies' perturbations.
export function beltPosition(body, ms) {
  const mean = ((body.M + ((ms - epochMs) / DAY) * body.n) % 360) * RAD;
  let E = mean;
  for (let i = 0; i < 7; i++) {
    const change =
      (E - body.e * Math.sin(E) - mean) / (1 - body.e * Math.cos(E));
    E -= change;
    if (Math.abs(change) < 1e-11) break;
  }
  return onEllipse(body, E);
}

function track(body) {
  return Array.from({ length: 97 }, (_, i) => onEllipse(body, (i * TAU) / 96));
}

// Return every hit, including visually coincident objects. Candidate order
// follows screen distance first, then front-to-back for a tie.
export function nearbyBelt(points, x, y, tolerance) {
  if (!(tolerance > 0)) return [];
  const matches = [];
  for (const p of points) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d <= tolerance * tolerance) matches.push({ p, d });
  }
  return matches
    .sort((a, b) => a.d - b.d || b.p.depth - a.p.depth)
    .map((hit) => hit.p);
}

const colors = ["#ad9276", "#dbc2a9", "#f9dec2", "#fff4d3"];
function paintFocus(ctx, point, project) {
  const { x, y, body } = point;
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#ffcd86b0";
  ctx.beginPath();
  point.path ??= track(body);
  for (const p of point.path) {
    const q = project(p, body.a);
    ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, TAU);
  ctx.strokeStyle = "#ffe3b0";
  ctx.stroke();
  const tr = ctx.getTransform();
  const w = ctx.canvas.width / Math.hypot(tr.a, tr.b),
    h = ctx.canvas.height / Math.hypot(tr.c, tr.d);
  if (x < 0 || y < 0 || x > w || y > h) return;
  const title = (point.label ??=
    body.number + " " + body.name + "  ·  " + km(body.diameter));
  ctx.font = "500 12px Geist, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(title).width + 18;
  const left = Math.min(w - width - 4, Math.max(4, x - width * 0.5));
  const top = y < 42 ? y + 13 : y - 39;
  ctx.fillStyle = "#10141dec";
  ctx.beginPath();
  ctx.roundRect(left, top, width, 26, 7);
  ctx.fill();
  ctx.fillStyle = "#ffe1af";
  ctx.fillText(title, left + 9, top + 13);
}

// Match both numbered designations and names in the main object index.
export function beltSearch(query) {
  const clean = (text) => text.toLowerCase().replace(/[()#’'\s-]/g, "");
  const q = clean(query);
  return belt.flatMap((body) => {
    const name = clean(body.name),
      number = String(body.number),
      combined = number + name;
    const rank =
      !q || q === name || q === number || q === combined
        ? 0
        : name.startsWith(q) || combined.startsWith(q)
          ? 1
          : combined.includes(q)
            ? 2
            : 5;
    return rank < 5
      ? [{ body, rank, label: body.number + " " + body.name }]
      : [];
  });
}

export function createEncounters(onLocate) {
  let epoch = Date.now(),
    updated = -Infinity,
    active = false;
  let hover, selection, panel;
  const records = belt.map((body) => ({
    body,
    // Exaggerate small diameters and compress the albedo range for readability.
    r: 0.52 + 0.043 * Math.sqrt(body.diameter),
    tone:
      body.diameter > 300
        ? 3
        : body.albedo > 0.18
          ? 2
          : body.albedo > 0.08
            ? 1
            : 0,
  }));
  const groups = colors.map((_, i) => records.filter((p) => p.tone === i));
  function show() {
    panel ??= createPanel((body) => {
      selection = records.find((p) => p.body === body);
      hover = null;
      onLocate?.(body);
    });
    return panel;
  }
  return {
    draw(ctx, ms, project, opacity = 1, zoom = 1) {
      epoch = ms;
      active = opacity > 0.4;
      if (!active) hover = null;
      if (!(opacity > 0)) return;
      // Only the orbit solutions are cached. Every camera frame projects
      // all positions again, including their inclination and node.
      if (Math.abs(ms - updated) >= 1000) {
        for (const p of records) p.xyz = beltPosition(p.body, ms);
        updated = ms;
      }
      ctx.save();
      const size = Math.min(2.7, Math.max(0.75, Math.sqrt(zoom)));
      ctx.globalAlpha *= opacity * 0.84;
      for (const [index, group] of groups.entries()) {
        ctx.fillStyle = colors[index];
        ctx.beginPath();
        for (const p of group) {
          const q = project(p.xyz, p.body.a);
          p.x = q.x;
          p.y = q.y;
          p.depth = q.depth || 0;
          const radius = p.r * size;
          ctx.moveTo(p.x + radius, p.y);
          ctx.arc(p.x, p.y, radius, 0, TAU);
        }
        ctx.fill();
      }
      for (const p of groups[3]) {
        ctx.strokeStyle = "#ffc37788";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * size + 2, 0, TAU);
        ctx.stroke();
      }
      if (active && (hover || selection))
        paintFocus(ctx, hover || selection, project);
      ctx.restore();
    },
    hover(x, y, threshold) {
      hover = active && nearbyBelt(records, x, y, threshold)[0];
      return !!hover;
    },
    pick(x, y, tolerance) {
      if (!active) return false;
      const found = nearbyBelt(records, x, y, tolerance).map((p) => p.body);
      hover = null;
      selection = null;
      if (!found.length) return false;
      show().browse(epoch, found);
      return true;
    },
    browse(body) {
      hover = null;
      show().browse(
        active && !onLocate ? epoch : Date.now(),
        body ? [body] : undefined,
        active || !!onLocate,
      );
    },
    meteor(item) {
      show().meteor(item);
    },
    meteors(list) {
      show().meteors(list);
    },
  };
}

const NASA = "https://science.nasa.gov/";
const METEORS = NASA + "solar-system/meteors-meteorites/";
function el(type, cls, text) {
  const node = document.createElement(type);
  if (cls) node.className = "enc-" + cls;
  if (text != null) node.textContent = text;
  return node;
}
function glyph(key) {
  const node = el("i");
  node.innerHTML = icon(key);
  return node;
}
function button(label, onClick, cls, key) {
  const node = el("button", cls);
  node.type = "button";
  node.onclick = onClick;
  if (key) node.append(glyph(key));
  if (cls === "round") {
    node.title = label;
    node.setAttribute("aria-label", label);
  } else node.append(label);
  return node;
}
function link(title, href, external = true) {
  const node = el("a", "link", title);
  node.href = href;
  if (external) {
    node.target = "_blank";
    node.rel = "noopener noreferrer";
  }
  node.append(glyph(external ? "external" : "forward"));
  return node;
}
function facts(entries) {
  const list = el("dl", "facts");
  for (const [key, value] of entries) {
    const pair = el("div");
    pair.append(el("dt", null, key), el("dd", null, value));
    list.append(pair);
  }
  return list;
}
function row(title, caption, metric, open) {
  const node = button("", open, "row");
  const label = el("span", null, title);
  label.append(el("small", null, caption));
  node.append(label, el("span", "metric", metric), glyph("forward"));
  return node;
}

// An independent, uncompressed plot. Scrubbing through one complete orbit
// leaves the shared clock unchanged. Distances remain 3D in either view.
function chart(body, ms) {
  const frame = el("div", "chart");
  frame.innerHTML =
    '<svg viewBox="-65 -65 130 130" aria-hidden="true"><polyline fill="none" stroke="#f8cc93" stroke-width="1.15"/><line stroke="#ffd1987a" stroke-dasharray="2 2"/><circle r="9" fill="#ffc56f14"/><circle r="4" fill="#ffcc82"/><circle r="4" fill="#f7faff" stroke-width="5" stroke="#b6d5f54d"/></svg>';
  const svg = frame.firstElementChild;
  const stats = el("div", "track");
  const when = el("span", "unit");
  const distance = el("strong");
  const orbit = track(body);
  const scale = 58 / (body.a * (1 + body.e));
  let edge = false;
  const xy = (p) => [p.x * scale, -(edge ? p.z : p.y) * scale];
  const toggle = button(
    "Side view",
    () => {
      edge = !edge;
      updateView();
    },
    "chip",
    "orbit",
  );
  const slider = el("input");
  slider.type = "range";
  slider.min = 0;
  slider.max = 1000;
  slider.value = 0;
  slider.setAttribute("aria-label", "Preview one orbit of " + body.name);
  function updateMarker() {
    const time = ms + (body.period * DAY * slider.valueAsNumber) / 1000;
    const p = beltPosition(body, time);
    const [x, y] = xy(p);
    const line = svg.querySelector("line"),
      dot = svg.lastElementChild;
    line.setAttribute("x2", x);
    line.setAttribute("y2", y);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    when.textContent = date(time);
    distance.textContent = Math.hypot(p.x, p.y, p.z).toFixed(3) + " AU";
    slider.setAttribute(
      "aria-valuetext",
      when.textContent + " · " + distance.textContent + " from the Sun",
    );
  }
  function updateView() {
    svg
      .querySelector("polyline")
      .setAttribute("points", orbit.map((p) => xy(p).join(",")).join(" "));
    toggle.lastChild.textContent = edge ? "Top view" : "Side view";
    updateMarker();
  }
  slider.oninput = updateMarker;
  updateView();
  stats.append(when, distance, el("span", null, "from the Sun"), toggle);
  frame.append(stats, slider, el("small", null, "Drag to preview one orbit"));
  return frame;
}

const jplRotation = hours => hours + " h";
const measurements = [
  ["diameter", "Diameter", "Smallest first", "Largest first", km],
  [
    "rotation",
    "JPL rotation",
    "Fastest first",
    "Slowest first",
    jplRotation,
  ],
  [
    "period",
    "Year",
    "Shortest first",
    "Longest first",
    (v) => Math.round(v) + " d",
  ],
  [
    "i",
    "Inclination",
    "Lowest first",
    "Highest first",
    (v) => v.toFixed(2) + "°",
  ],
  [
    "e",
    "Eccentricity",
    "Most circular first",
    "Most eccentric first",
    (v) => v.toFixed(4),
  ],
  [
    "albedo",
    "Geometric albedo",
    "Lowest first",
    "Highest first",
    (v) => String(v),
  ],
];

// Pick the most unusual of the measured values, never a synthetic score.
// Ties share a rank. The sample skews toward larger, early discoveries.
export function beltRanks(body) {
  return measurements.map(([key, label, low, high, format]) => {
    const lower = belt.filter((b) => b[key] < body[key]).length;
    const higher = belt.filter((b) => b[key] > body[key]).length;
    return {
      key,
      label,
      order: lower < higher ? low : high,
      value: format(body[key]),
      rank: 1 + Math.min(lower, higher),
      tied: lower + higher < belt.length - 1,
    };
  });
}

function comparison(body) {
  const card = el("div", "compare");
  const ranks = beltRanks(body);
  const select = el("select");
  select.setAttribute("aria-label", "Compare a property");
  for (const r of ranks) select.append(el("option", null, r.label));
  const distinctive = ranks.reduce((best, r) =>
    r.rank < best.rank ? r : best,
  );
  select.selectedIndex = ranks.indexOf(distinctive);
  const value = el("strong");
  const summary = el("small");
  summary.setAttribute("role", "status");
  function refresh() {
    const r = ranks[select.selectedIndex];
    value.textContent = r.value;
    summary.textContent =
      (r.tied ? "Tied at " : "Rank ") +
      r.rank +
      " of " +
      belt.length +
      " in this sample · " +
      r.order;
  }
  select.onchange = refresh;
  refresh();
  card.append(select, value, summary);
  return card;
}

export function beltModel(body) {
  const rocks = new Rocks();
  const inspected = { ...body };
  const spin = previewSpin(body);
  return modelInspector({
    controls: (panel, redraw) => studyControls(inspected, panel, redraw),
    subject: body.name + " 3D model",
    origin: () => homePose(body.name.toLowerCase()),
    turn,
    autoplay: true,
    prepare: () => rocks.prepare(body),
    retry: () => rocks.retry(body),
    credit(node) {
      node.textContent = rockNote(inspected);
      if (rocks.status(body) === "ready") {
        if (inspected.plain) node.append(" Surface texture off.");
        else if (!inspected.diameterOnly && !/surface detail (is|are) illustrative/i.test(node.textContent))
          node.append(" Surface texture is illustrative.");
        node.append(" Spin preview · " + spin.seconds + " s per turn.");
      }
      const dr = body.number === 39 ? "DR3" : "DR4";
      const source = "https://gea.esac.esa.int/archive/documentation/G" + dr +
        "/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_reflectance_spectrum.html";
      node.append(" Tint estimated from ", link("Gaia " + dr, source), " reflectance.");
      for (const [label, url] of rockSources(body)) {
        if (!url.startsWith("https://ssd.jpl.nasa.gov/"))
          node.append(" ", link(label, url));
      }
    },
    paint(ctx, image, clock, pose, interacting) {
      const { width: w, height: h } = image;
      ctx.clearRect(0, 0, w, h);
      // Place the software raster directly on integer device pixels. Scaling
      // a second canvas at fractional coordinates changes the edge pixels
      // when Chrome switches compositing paths after readback.
      const d = Math.round(h * .98 * pose.zoom);
      if (interacting && Math.min(w,d) * Math.min(h,d) > 140000)
        return rocks.draw(ctx, inspected, w/2, h/2, d/2, pose, clock * spin.rate, true);
      const x = Math.round((w-d)/2), y = Math.round((h-d)/2);
      const crop = {
        width: Math.min(w, d), height: Math.min(h, d),
        left: Math.max(0, -x), top: Math.max(0, -y),
      };
      const frame = rocks.render(inspected, pose, clock * spin.rate, d, crop);
      if (!frame) return false;
      if (frame.bitmap?.data !== frame.pixels)
        frame.bitmap = new ImageData(frame.pixels, frame.width, frame.height);
      ctx.putImageData(frame.bitmap, Math.max(0,x), Math.max(0,y));
      return true;
    },
  });
}
function spinDetails(body) {
  const {hours,ratio,discrepancy,nearDouble,modelId,unlinked} = periodReview(body);
  const {seconds,rate} = previewSpin(body);
  const trace = el("details","object-scale spin-trace");
  trace.append(el("summary",null,discrepancy ? "Compare rotation periods" : "Trace this rotation"));
  trace.append(el("p",null,"JPL lists " + body.rotation + " h for (" + body.number + ") " + body.name +
    ". The displayed turn uses " + hours + " h" + (modelId ? " from DAMIT model " + modelId : "") +
    ". " + hours + " × 3,600 ÷ " + seconds + " s gives " + rate.toFixed(1) + "× playback speed."));
  if (discrepancy) trace.append(el("p",null,
    "Model ÷ JPL = " + ratio.toFixed(4) + ". " +
    (nearDouble ? "One period is close to twice the other. A repeated light-curve pattern can produce this ambiguity. " : "") +
    "The available values do not establish a unique period. The comparison chart uses JPL."));
  const estimate = gaiaSpin[body.number];
  if (discrepancy && estimate) {
    const text = estimate.hours === null
      ? "Gaia DR4 has no period estimate in this record."
      : "Gaia DR4 gives " + estimate.hours + " h (inversion flag " + estimate.flag + "). " +
        (hours === estimate.hours ? "Playback uses this fit." : "This is a separate estimate.");
    trace.append(el("p",null,text));
  }
  if (unlinked) trace.append(el("p",null,"The archive lists no paper for model " + modelId +
    ". The database citation describes the archive. A study of the same asteroid may use another solution."));
  if (modelId) trace.append(link("Model " + modelId,"https://damit.cuni.cz/projects/damit/asteroid_models/view/" + modelId));
  trace.append(link("JPL rotation record","https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=" + body.number));
  return trace;
}
function asteroidDetails(body, ms, locate) {
  const { a, e, i, period, diameter, rotation, number } = body;
  const photo = photos.get(number);
  const content = el("div");
  const scale = el("details", null);
  scale.className = "object-scale";
  paintScale(scale, { label: "Effective diameter", km: diameter });
  const tags = el("div", "actions");
  if (locate)
    tags.append(button("Locate in belt", () => locate(body), "chip", "scope"));
  if (photo)
    tags.append(
      link(
        "Explore " + body.name + " in 3D",
        "./cosmos.html#" + photo.id,
        false,
      ),
    );
  const min = (a * (1 - e)).toFixed(2),
    max = (a * (1 + e)).toFixed(2);
  const highlight =
    number === 1
      ? "Dawn reached Ceres in 2015. The largest body in the main belt was the first dwarf planet visited by a spacecraft."
      : number === 16
        ? "Psyche is unusually rich in metal. Scientists are studying how much rock and metal make up its irregular shape."
        : photo?.description ||
          "Over " +
            (period / 365.25).toFixed(2) +
            " Earth years, " +
            body.name +
            " travels as close as " +
            min +
            " AU to the Sun and as far as " +
            max +
            " AU.";
  content.append(
    tags,
    scale,
    beltModel(body),
    spinDetails(body),
    observations(body, spectra[body.number]),
    el("p", null, highlight),
    chart(body, ms),
    comparison(body),
    facts([
      ["Effective diameter", km(diameter)],
      [
        "JPL rotation period",
        jplRotation(rotation),
      ],
      ["Orbital period", Math.round(period).toLocaleString("en-US") + " days"],
      ["Semimajor axis", a.toFixed(3) + " AU"],
      ["Inclination", i.toFixed(2) + "°"],
      ["Eccentricity", e.toFixed(4)],
    ]),
    el(
      "p",
      "foot",
      "Two-body estimate from JPL elements dated " +
        date(epochMs) +
        " (TDB). Planetary perturbations accumulate over time. Map distances are compressed and markers enlarged.",
    ),
    link(
      "JPL · " + number + " " + body.name,
      "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=" + number,
    ),
  );
  if (number === 1)
    content.append(link("NASA · Ceres", NASA + "dwarf-planets/ceres/facts/"));
  else if (number === 16)
    content.append(
      link("NASA · Psyche", NASA + "solar-system/asteroids/16-psyche/"),
    );
  else if (photo) content.append(link("NASA · " + body.name, photo.source));
  return content;
}

function meteorDetails(event) {
  const { shower, epoch, life } = event;
  const content = el("div");
  const art = meteorModel(event);
  const data = [
    ["Atlas time", stamp(epoch)],
    ["Trail animation", (life / 1000).toFixed(2) + " s"],
  ];
  const scale = el("details", null);
  scale.className = "object-scale";
  paintScale(scale, { label: "Illustrative meteoroid diameter", km: 0.00001 });
  scale.append(el("p", "foot", "A 1 cm reference for this simulation. The trail has no measured particle size."));
  content.append(
    scale,
    art,
    el(
      "p",
      null,
      shower
        ? "Parallel paths appear to meet near " +
            shower.radiant +
            ". The radiant marks the direction the stream appears to come from."
        : "A meteoroid produces a bright streak as it enters the atmosphere. A fragment that reaches the ground is called a meteorite.",
    ),
  );
  if (shower) {
    data.push(
      ["Entry speed", shower.speedKmS + " km/s"],
      ["Near peak radiant", shower.radiant],
      ["Right ascension", shower.ra + "°"],
      ["Declination", (shower.dec >= 0 ? "+" : "") + shower.dec + "°"],
      ["Associated body", shower.parentBody],
      ["Ideal peak rate", shower.zhr + " per hour"],
    );
  }
  content.append(
    facts(data),
    el(
      "p",
      "foot",
      "The atlas simulates each meteor. Trail lengths, timings and numbers belong to this animation. " +
        (shower
          ? "The AMS 2026 peak rate assumes a dark sky with the radiant overhead. The finder uses peak coordinates and omits daily drift. It does not predict your local sky."
          : "This sporadic meteor has no assigned parent."),
    ),
  );
  if (shower)
    content.append(link("American Meteor Society · Showers", SOURCES.showers));
  if (shower && !shower.nasaPage)
    content.append(
      link(
        "AMS · Meteor shower calendar",
        "https://www.amsmeteors.org/calendar/",
      ),
    );
  else
    content.append(
      link(
        "NASA · " + (shower ? shower.name : "Meteors"),
        METEORS + (shower?.nasaPage || "facts") + "/",
      ),
    );
  return content;
}

function createPanel(onLocate) {
  const dialog = el("dialog", "dialog");
  dialog.setAttribute("aria-labelledby", "enc-heading");
  const toolbar = el("div", "toolbar");
  const heading = el("h2");
  heading.id = "enc-heading";
  heading.tabIndex = -1;
  const caption = el("span", "unit");
  const title = el("div");
  title.append(caption, heading);
  const back = button("Back to results", null, "round", "back");
  const close = button("Close inspector", dismiss, "round", "close");
  const contents = button("Contents", null, "round", "book");
  contents.dataset.atlasOpen = "contents";
  contents.setAttribute("aria-haspopup", "dialog");
  toolbar.append(back, title, contents, close);
  const main = el("div", "view");
  dialog.append(toolbar, main);
  document.body.append(dialog);
  function dismiss() {
    if (!dialog.open || dialog.classList.contains("enc-out")) return;
    dialog.classList.add("enc-out");
    const finish = () => {
      if (dialog.classList.contains("enc-out")) dialog.close();
    };
    const leaving = dialog
      .getAnimations()
      .find((a) => a.animationName === "enc-out");
    if (leaving) leaving.finished.then(finish, finish);
    else finish();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    const restore = main.querySelector(".enc-expanded .enc-enlarge");
    if (restore) return restore.click();
    dismiss();
  };
  dialog.onclose = () => {
    // A later route may have reopened this dialog before close dispatch.
    if (dialog.open) return;
    dialog.classList.remove("enc-out");
    back.onclick = null;
    main.replaceChildren();
  };
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dismiss();
  };
  window.addEventListener("hashchange", () => {
    // The Deep Sky router reuses this inspector for belt-to-belt links.
    // Its listener can run first and has already installed the next model.
    if (!location.hash.startsWith("#sol?belt=")) dismiss();
  });
  function show(kicker, label, content, goBack) {
    dialog.classList.remove("enc-out");
    caption.textContent = kicker;
    heading.textContent = label;
    back.hidden = !goBack;
    back.onclick = goBack || null;
    main.replaceChildren(content);
    if (!dialog.open) dialog.showModal();
    main.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }
  // Keep the previous list, query, focus and scroll offset intact on Back.
  function returnToList() {
    const top = main.scrollTop,
      focus = document.activeElement,
      previous = main.firstElementChild;
    const kicker = caption.textContent,
      label = heading.textContent;
    return () => {
      show(kicker, label, previous);
      main.scrollTop = top;
      if (previous.contains(focus)) focus.focus({ preventScroll: true });
    };
  }
  function browse(ms, nearby, visible = true) {
    const pageSize = 32;
    const list = el("div");
    const form = el("div", "filter");
    const search = el("input");
    search.type = "search";
    search.placeholder = "Name or number";
    search.setAttribute("aria-label", "Search the main belt");
    const count = el("small");
    count.setAttribute("role", "status");
    const sort = el("select");
    sort.setAttribute("aria-label", "Sort belt objects");
    for (const text of [
      nearby ? "Closest first" : "Number",
      "Largest",
      "Shortest year",
      "Highest tilt",
    ]) {
      sort.append(el("option", null, text));
    }
    const pager = el("nav", "pager");
    pager.setAttribute("aria-label", "Belt result pages");
    const previous = button(
      "Previous page",
      () => renderPage(page - 1),
      "round",
      "prev",
    );
    const next = button(
      "Next page",
      () => renderPage(page + 1),
      "round",
      "next",
    );
    pager.append(previous, count, next);
    form.append(search, sort, pager);
    const all = button(
      "All " + belt.length + " objects",
      () => browse(ms, undefined, visible),
      "chip",
      "search",
    );
    const results = el("div", "results");
    let items = [],
      page = 0;
    const locate = visible
      ? (body) => {
          onLocate(body);
          dismiss();
        }
      : null;
    function open(body, goBack) {
      show(
        numberLabel(body),
        body.name,
        asteroidDetails(body, ms, locate),
        goBack,
      );
    }
    function numberLabel(body) {
      return (
        (body.number === 1 ? "Dwarf planet" : "Main belt") + " · " + body.number
      );
    }
    function renderPage(index) {
      const lastPage = Math.max(0, Math.ceil(items.length / pageSize) - 1);
      page = Math.min(lastPage, Math.max(0, index));
      const start = page * pageSize;
      const end = Math.min(start + pageSize, items.length);
      count.textContent = items.length
        ? start + 1 + "–" + end + " of " + items.length
        : "No matches";
      const focus = document.activeElement;
      previous.disabled = page === 0;
      next.disabled = page === lastPage;
      if (focus === previous && previous.disabled)
        next.focus({ preventScroll: true });
      if (focus === next && next.disabled)
        previous.focus({ preventScroll: true });
      results.replaceChildren();
      for (const body of items.slice(start, end)) {
        const marker =
          sort.selectedIndex === 2
            ? Math.round(body.period) + " d"
            : sort.selectedIndex === 3
              ? body.i.toFixed(2) + "°"
              : km(body.diameter);
        const node = row(
          body.number + " " + body.name,
          body.a.toFixed(2) +
            " AU · " +
            (body.period / 365.25).toFixed(2) +
            " yr",
          marker,
          () => open(body, returnToList()),
        );
        results.append(node);
      }
      if (!items.length)
        results.append(
          el("p", null, "No match in this sample. Try another name or number."),
        );
      main.scrollTop = 0;
    }
    function refresh() {
      const query = search.value.trim().toLowerCase();
      items = (nearby || belt).filter((b) =>
        (b.number + " " + b.name).toLowerCase().includes(query),
      );
      if (sort.selectedIndex === 1)
        items.sort((a, b) => b.diameter - a.diameter);
      if (sort.selectedIndex === 2) items.sort((a, b) => a.period - b.period);
      if (sort.selectedIndex === 3) items.sort((a, b) => b.i - a.i);
      renderPage(0);
    }
    sort.onchange = refresh;
    search.oninput = refresh;
    search.onkeydown = (e) => {
      if (e.key === "Enter" && items.length) {
        e.preventDefault();
        open(items[0], returnToList());
      }
    };
    if (nearby?.length === 1) {
      open(nearby[0], () => browse(ms, undefined, visible));
      return;
    }
    list.append(form);
    if (nearby) list.append(all);
    else
      list.append(
        el(
          "p",
          null,
          "Between Mars and Jupiter, each dot marks a cataloged body. Explore " +
            belt.length +
            " numbered objects from JPL. Markers are enlarged and map distances are compressed.",
        ),
      );
    list.append(
      results,
      link(
        "NASA · The main asteroid belt",
        NASA + "solar-system/asteroids/facts/",
      ),
    );
    show("Solar system", nearby ? "Near your tap" : "Main asteroid belt", list);
    refresh();
  }
  function meteor(item, goBack) {
    show(
      "Simulated meteor · " + item.number,
      item.shower?.name || "Sporadic meteor",
      meteorDetails(item),
      goBack,
    );
  }
  function meteors(list) {
    const content = el("div");
    content.append(
      el(
        "p",
        null,
        list.length
          ? "Choose a simulated trail to inspect its timing and origin. Newest first."
          : "No trails yet. Return to the sky to watch for a meteor.",
      ),
    );
    for (const m of [...list].sort((a, b) => b.number - a.number)) {
      content.append(
        row(
          "Trail " + m.number,
          m.shower?.name || "Sporadic meteor",
          stamp(m.epoch).slice(11),
          () => meteor(m, returnToList()),
        ),
      );
    }
    content.append(link("NASA · Meteors and meteorites", METEORS + "facts/"));
    show("Earth · Simulation", "Meteor trails", content);
  }
  return { browse, meteor, meteors };
}
