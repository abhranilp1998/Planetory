// The historical projection stays on the sky when the visitor rotates
// the illustrative star. Neither a depth coordinate nor an orbit is fitted.
let commonScale = false;
function element(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}
function svg(tag, attrs, text) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text) el.textContent = text;
  return el;
}
export function stellarComparison(pair, compact = false) {
  const { labels, separation, dx, dy, angle, error, delta, sigma, quality, fluxRatio } = pair;
  const [a, b] = labels;
  const summary = element("div");
  summary.className = compact ? "stellar-pair compact" : "stellar-pair";
  const sky = svg("svg", {
    viewBox: compact ? "-60 -60 120 120" : "-76 -76 152 176",
    "aria-hidden": "true",
  });
  const size = compact ? 10 : 5;
  const pointA = svg("circle", { r: size, fill: "#fff4dd" });
  const pointB = svg("circle", { r: size, fill: "#91c9ff" });
  const line = svg("path", { stroke: "#afd0ff80", "stroke-width": compact ? 3 : 1 });
  sky.append(
    svg("circle", { r: 56, stroke: "#cdddf14a", fill: "none", "stroke-width": compact ? 3 : 1 }),
    svg("path", { d: "M0 -56v8 M-56 0h8", stroke: "#ffcf94", "stroke-width": compact ? 5 : 2 }),
    line, pointA, pointB,
  );
  const text = element("div");
  const heading = element("strong", "Hipparcos fit · " + (compact ? "1991" : "J1991.25"));
  text.append(heading);
  summary.append(sky, text);
  function position(d) {
    const x = dx * d / 2, y = dy * d / 2;
    line.setAttribute("d", "M" + -x + " " + -y + "L" + x + " " + y);
    pointA.setAttribute("cx", -x);
    pointA.setAttribute("cy", -y);
    pointB.setAttribute("cx", x);
    pointB.setAttribute("cy", y);
  }
  if (compact) {
    position(67);
    text.append(element("span", a + "–" + b + " · " + separation.toFixed(3) + "″ · " + angle + "°"));
    return summary;
  }

  sky.append(svg("text", { y: -62 }, "N"), svg("text", { x: -66, y: 4 }, "E"));
  const caption = svg("text", { y: 94 });
  const bar = svg("path", { stroke: "#b7bac3" });
  const left = svg("text", {}, a);
  const right = svg("text", {}, b);
  sky.append(left, right, bar, caption);
  const toggle = element("button", "Common scale");
  toggle.type = "button";
  toggle.title = "Use the same angular scale across all Hipparcos pairs";
  text.append(
    element("span", a + " to " + b + " · " + angle + "°"),
    element("span", separation.toFixed(3) + "″ ± " + error.toFixed(3) + "″"),
    element("span", "Grade " + quality + " · " + ({ A: "good", B: "fair", C: "poor" })[quality]),
    toggle,
  );
  const status = element("small");
  status.setAttribute("role", "status");
  summary.append(
    status,
    element("small", a + " was about " + Number(fluxRatio.toPrecision(2)) + "× as bright as " + b +
      " in the Hipparcos band (ΔHp " + delta.toFixed(2) + " ± " + sigma.toFixed(2) + " mag)."),
    element("small", "Angle runs from north through east. The dots mark fitted directions only. Catalog letters can differ from modern names. The fit alone cannot establish a bound orbit."),
  );
  function update(common) {
    commonScale = common;
    toggle.setAttribute("aria-pressed", String(common));
    const scale = common ? 100 / 16 : 80 / separation;
    const distance = separation * scale;
    position(distance);
    // Keep the labels outside close pairs. Do not force a minimum
    // separation, even when the two dots merge at the shared scale.
    for (const [label, sign] of [[left, -1], [right, 1]]) {
      const offset = distance / 2 + (distance < 45 ? 16 : -16);
      label.setAttribute("x", sign * dx * offset);
      label.setAttribute("y", 4 + sign * dy * offset);
    }
    const arc = [8, 4, 2, 1, 0.5, 0.2, 0.1, 0.05].find(v => v * scale <= 70);
    const half = scale * arc / 2;
    bar.setAttribute("d", "M" + -half + " 71v6m0 -3H" + half + "m0 -3v6");
    caption.textContent = arc + "″";
    status.textContent = common
      ? "Common scale for all pairs." + (distance < 10 ? " The dots overlap at this scale." : "")
      : "Magnified to fit this pair.";
  }
  update(commonScale);
  toggle.onclick = () => update(toggle.getAttribute("aria-pressed") !== "true");
  return summary;
}
