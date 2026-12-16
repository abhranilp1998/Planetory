// Radius ratio for a model with mean Earth and solar radii, in kilometres.
// Sources are listed in the planet's Sources panel.
export function radiusRatio(planet, system) {
  return (planet.radiusEarth * 6371) / (system.radius * 695700);
}

// Fraction of a uniformly bright stellar disk covered by a smaller opaque
// disk. Handle fully interior and exterior positions before intersecting arcs.
export function blocked(r, separation) {
  const d = Math.abs(separation);
  if (d >= 1 + r) return 0;
  if (d <= 1 - r) return r * r;
  const angle = (cos) => Math.acos(Math.min(1, Math.max(-1, cos)));
  const a = angle((d * d + 1 - r * r) / (2 * d));
  const b = angle((d * d + r * r - 1) / (2 * d * r));
  const triangle =
    Math.sqrt(
      Math.max(0, (1 + r - d) * (d + 1 - r) * (d - 1 + r) * (d + 1 + r)),
    ) / 2;
  return Math.max(0, Math.min(r * r, (a + r * r * b - triangle) / Math.PI));
}

function element(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}
export function makeTransit(planet, system) {
  const r = radiusRatio(planet, system);
  const box = element("details");
  box.className = "oi-transit";
  const summary = element("summary", "Model a transit");
  const chart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chart.setAttribute("viewBox", "0 0 320 174");
  chart.setAttribute("aria-hidden", "true");
  const shape = (tag, attrs) => {
    const s = document.createElementNS(chart.namespaceURI, tag);
    for (const [key, val] of Object.entries(attrs)) s.setAttribute(key, val);
    chart.append(s);
    return s;
  };
  // Both diagrams share the same crossing time. The depth axis is enlarged
  // to show the curve for small planets, including sub-Earth sizes.
  const R = 106,
    x = 160,
    y = 61;
  shape("ellipse", { cx: x, cy: y, rx: R / 2, ry: R / 2, fill: system.color });
  const extent = 1.4;
  const location = (t) => (t * 2 - 1) * extent;
  const column = (t) => x + (location(t) * R) / 2;
  const level = (t) => 128 + (blocked(r, location(t)) / (r * r)) * 31;
  const planetDisk = shape("circle", {
    cy: y,
    r: (R / 2) * r,
    fill: "#05090f",
  });
  const guide = shape("path", {
    stroke: "#f4d8a5",
    "stroke-width": 1,
    fill: "none",
  });
  const scale = (t) => 14 + 292 * t;
  shape("path", {
    d: "M14 128H306M14 159H306",
    stroke: "#394758",
    "stroke-dasharray": "3 3",
  });
  const path = Array.from(
    { length: 601 },
    (_, i) =>
      (i ? "L" : "M") +
      scale(i / 600).toFixed(2) +
      " " +
      level(i / 600).toFixed(2),
  ).join(" ");
  shape("path", {
    d: path,
    fill: "none",
    stroke: "#ffd49a",
    "stroke-width": 1.6,
  });
  const marker = shape("circle", { r: 4, fill: "#fff", stroke: "#b97a3e" });
  const controls = element("div"),
    play = element("button", "Play"),
    scrub = element("input");
  play.type = "button";
  play.setAttribute("aria-label", "Play transit");
  scrub.type = "range";
  scrub.min = "0";
  scrub.max = "1000";
  scrub.value = "500";
  scrub.setAttribute("aria-label", "Transit position");
  const value = element("strong");
  const format = (n) => Math.round(n * 1e6).toLocaleString("en-US") + " ppm";
  function draw(t) {
    planetDisk.setAttribute("cx", column(t));
    guide.setAttribute("d", "M" + (column(t) - 3) + " 119l3 -4 3 4");
    marker.setAttribute("cx", scale(t));
    marker.setAttribute("cy", level(t));
    scrub.value = String(Math.round(t * 1000));
    const amount = format(blocked(r, location(t)));
    scrub.setAttribute("aria-valuetext", amount + " of starlight blocked");
    value.textContent = "Estimated light blocked · " + amount;
  }
  draw(0.5);
  let animation;
  function stop() {
    cancelAnimationFrame(animation);
    animation = null;
    play.textContent = "Play";
    play.setAttribute("aria-label", "Play transit");
  }
  scrub.oninput = () => {
    stop();
    draw(Number(scrub.value) / 1000);
  };
  play.onclick = () => {
    if (animation) {
      stop();
      return;
    }
    const start = performance.now();
    const from =
      Number(scrub.value) === 1000 || Number(scrub.value) === 500
        ? 0
        : Number(scrub.value) / 1000;
    play.textContent = "Pause";
    play.setAttribute("aria-label", "Pause transit");
    const step = (time) => {
      if (
        !box.open ||
        !box.isConnected ||
        !box.closest("dialog[open]") ||
        document.hidden
      ) {
        stop();
        return;
      }
      const t = Math.min(1, from + Math.max(0, time - start) / 6100);
      draw(t);
      if (t === 1) stop();
      else animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  };
  box.ontoggle = () => {
    if (!box.open) stop();
    else if (matchMedia("(min-width:550px) and (max-height:490px)").matches) {
      box.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  };
  controls.append(play, scrub);
  const model = element("div");
  model.className = "transit-model";
  model.append(chart, controls, value);
  box.append(
    summary,
    model,
    element(
      "p",
      "Drag to move the planet across " +
        system.name +
        ". The curve shows the drop in brightness in parts per million (ppm).",
    ),
    element(
      "p",
      "Simulated central crossing using catalog radii and a uniformly bright star. The planet is drawn to scale. Time and brightness are rescaled.",
    ),
  );
  return box;
}
