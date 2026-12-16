// NASA's layers are ordered from the visible disk outwards. The vertical
// intervals below are controls, not a scale for the thickness of each layer.
const layers = [
  [
    "Photosphere",
    "Visible surface · about 5,500 °C",
    "Most sunlight we see escapes from here. Bright granules mark rising hot gas. Cooler gas sinks along their dark edges. Sunspots appear darker because they are cooler than their surroundings.",
  ],
  [
    "Chromosphere",
    "Reddish glow · up to about 20,000 °C",
    "Above the bright disk, thin gas traces magnetic fields. Hydrogen gives the chromosphere a red edge that can appear as the Moon covers the photosphere during a total eclipse.",
  ],
  [
    "Transition region",
    "A steep rise in temperature",
    "This narrow, uneven boundary separates the cooler chromosphere from the hot corona. Ultraviolet observations reveal structure that visible light misses.",
  ],
  [
    "Corona",
    "Outer atmosphere · up to about 2 million °C",
    "Hot, sparse plasma follows the Sun’s magnetic field. Some of it escapes as the solar wind. How the corona gets so much hotter than the visible surface remains an active research question.",
  ],
];

export const solarLayerNames = layers.map(([name]) => name);

export function solarLayers(container, initial = 0) {
  const nav = document.createElement("div");
  nav.setAttribute("role", "group");
  nav.setAttribute("aria-label", "Solar atmosphere from the disk outward");
  nav.className = "solar-levels";
  const readout = document.createElement("div");
  readout.setAttribute("aria-live", "polite");
  const title = document.createElement("h3"),
    fact = document.createElement("strong"),
    copy = document.createElement("p");
  readout.append(title, fact, copy);
  const controls = layers.map(([name, detail, description], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.onclick = () => {
      for (const item of controls)
        item.setAttribute("aria-pressed", String(item === b));
      title.textContent = name;
      fact.textContent = detail;
      copy.textContent = description;
    };
    b.onkeydown = (e) => {
      if (!["ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(e.key))
        return;
      e.stopPropagation();
      e.preventDefault();
      const next = controls[(i + (/Right|Down/.test(e.key) ? 1 : 3)) % 4];
      next.focus();
      next.click();
    };
    nav.append(b);
    return b;
  });
  const citation = document.createElement("a");
  citation.href =
    "https://science.nasa.gov/blogs/the-sun-spot/2023/09/26/layers-of-the-sun/";
  citation.textContent = "NASA · Layers of the Sun ↗";
  citation.rel = "noopener noreferrer";
  citation.target = "_blank";
  const note = document.createElement("p");
  note.className = "solar-note";
  note.textContent =
    "The atlas simulates surface patterns and activity. Layer spacing is illustrative.";
  container.append(
    nav,
    readout,
    note,
    citation,
    document.createTextNode("  ·  "),
  );
  (controls[initial] || controls[0]).click();
}
