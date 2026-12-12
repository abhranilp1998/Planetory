import { galaxies } from "./galaxies.js";
import { stars } from "./stars.js";
import { fields } from "./fields.js";
import { COSMIC_CATALOG } from "./cosmic-catalog.js";
import { PLANETS, EXOPLANET_SYSTEMS, SOURCES } from "./astronomy.js";
const asset = (id) =>
  "./assets/deep-sky/" + id + (id === "galactic-center" ? ".jpg" : ".webp");
export const objects = new Map(
  Object.entries(COSMIC_CATALOG).map(([key, record]) => [key, { ...record }]),
);
const add = (record) => objects.set(record.id, record);
const at = (id) => objects.get(id);
const photo = (id, credit, url, medium) =>
  Object.assign(at(id), { image: asset(id), credit, imageSource: url, medium });
photo(
  "milky-way",
  "NASA/JPL-Caltech",
  "https://science.nasa.gov/photojournal/our-milky-way-gets-a-makeover-artist-concept/",
  "Artist’s reconstruction",
);
photo(
  "andromeda",
  "NASA/JPL/California Institute of Technology",
  "https://science.nasa.gov/photojournal/andromeda-galaxy/",
  "GALEX ultraviolet mosaic",
);
photo(
  "triangulum",
  "NASA/JPL-Caltech",
  "https://science.nasa.gov/photojournal/anatomy-of-a-triangulum/",
  "GALEX ultraviolet observation",
);
photo(
  "lmc",
  "NASA/Swift/S. Immler (Goddard) and M. Siegel (Penn State)",
  "https://svs.gsfc.nasa.gov/11293/",
  "Swift ultraviolet mosaic",
);
photo(
  "ngc-206",
  "NASA, ESA, B. Williams (U. of Washington). Cropped from panel b. CC BY 4.0.",
  "https://esahubble.org/images/heic2501b/",
  "Hubble stellar mosaic",
);
at("ngc-206").additionalSources = [
  ["Image license · CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
];
photo(
  "ngc-604",
  "NASA, ESA, CSA, STScI",
  "https://science.nasa.gov/asset/webb/ngc-604-nircam-image/",
  "Webb near-infrared observation",
);
photo(
  "tarantula",
  "NASA, ESA, CSA, STScI, Webb ERO Production Team",
  "https://science.nasa.gov/asset/webb/tarantula-nebula-nircam-image/",
  "Webb near-infrared observation",
);
for (const id of at("local-group").children) {
  at(id).thumb = asset(id + "-thumb");
  at(id).category = "galaxies";
}
at("milky-way").children = [
  "solar-neighborhood",
  "galactic-center",
  "stars",
  "veil",
];
add({
  id: "galaxies",
  name: "Galaxies",
  kind: "Extragalactic atlas",
  parent: "universe",
  children: galaxies.map((g) => g.id),
  description:
    "Some galaxies grow long blue arms. Others turn into rings after a collision or feed jets of plasma from their cores.",
  facts: [
    ["Milky Way", "Barred spiral"],
    ["M87", "Giant elliptical"],
    ["Cartwheel", "Ring galaxy"],
  ],
  source: "https://science.nasa.gov/universe/galaxies/types/",
  sourceLabel: "NASA · Galaxy types",
  evidence: "Selected galaxies and groups · sizes and locations are schematic",
});
for (const galaxy of galaxies)
  add({
    ...galaxy,
    category: "galaxies",
    parent: "galaxies",
    children: [],
    evidence: "Archived telescope image · distance rounded",
  });
add({
  id: "stars",
  name: "Stars",
  kind: "Inside the Milky Way",
  parent: "milky-way",
  children: stars.filter((star) => star.id !== "sun").map((star) => star.id),
  description:
    "Meet the Sun’s nearest neighbors, the bright supergiants of Orion and a rotating remnant of a stellar explosion.",
  facts: [
    ["Nearest star to Earth", "The Sun"],
    ["Nearest beyond the Sun", "Proxima Centauri"],
    ["Stellar remnant", "Crab Pulsar"],
  ],
  source: "https://science.nasa.gov/universe/stars/types/",
  sourceLabel: "NASA · Types of stars",
  evidence: "Illustrated stars · relative sizes and locations are schematic",
});
for (const star of stars)
  add({
    ...star,
    category: "stars",
    parent: star.id === "sun" ? "sol" : "stars",
    children: [],
    evidence:
      "Stellar illustration · colors, motion, companion sizes and spacing are illustrative",
  });
for (const field of fields) {
  add({
    ...field,
    category: "fields",
    parent: field.id === "veil" ? "milky-way" : "universe",
    children: [],
    image: asset(field.id),
    thumb: asset(field.id + "-thumb"),
    evidence: "Archived observation · composite colors",
    additionalSources: [
      [
        "Image license · CC BY 4.0",
        "https://creativecommons.org/licenses/by/4.0/",
      ],
    ],
  });
}
add({
  id: "fields",
  name: "Telescope views",
  kind: "Archived observations",
  parent: "universe",
  children: ["smacs-0723", "hudf", "jades"],
  description:
    "Look into deep fields captured by Hubble and Webb. The Veil Nebula lies in our own galaxy, much closer than the galaxies in the deep fields.",
  facts: [
    ["Telescopes", "Hubble and Webb"],
    ["Wavelengths", "Visible and infrared"],
  ],
  source: "https://science.nasa.gov/mission/webb/early-universe/",
  sourceLabel: "NASA · Studying the early universe",
  evidence: "Archived observations · fields shown at different magnifications",
});
for (const id of at("fields").children) at(id).parent = "fields";
at("universe").children = at("universe")
  .children.filter((id) => !at("fields").children.includes(id))
  .concat("fields");
export const modelNames = new Map([
  ["lambda-cdm", "Matter + dark energy"],
  ["matter-only", "Matter"],
  ["radiation-only", "Radiation"],
  ["vacuum-only", "Vacuum energy"],
]);
export const starIds = stars.map((s) => s.id);
export const galaxyIds = [
  ...at("local-group").children,
  ...galaxies.map((g) => g.id),
];
export const fieldIds = fields.map((f) => f.id);

add({
  id: "solar-neighborhood",
  name: "Star systems",
  kind: "Orbit maps",
  parent: "milky-way",
  children: ["sol", ...EXOPLANET_SYSTEMS.map((s) => s.id)],
  description:
    "Travel from the Sun to two planetary systems in our galaxy. Their distances are measured from Earth.",
  facts: [
    ["Home arm", "Orion Spur"],
    ["Systems in this view", "3"],
  ],
  source: "https://science.nasa.gov/solar-system/solar-system-facts/",
  sourceLabel: "NASA · Solar system facts",
  evidence: "Stellar destinations · schematic positions",
});
add({
  id: "galactic-center",
  name: "Galactic center",
  kind: "Galactic nucleus",
  parent: "milky-way",
  children: [],
  description:
    "At the center of our galaxy lies Sagittarius A*, the supermassive black hole around which nearby stars orbit.",
  facts: [
    ["Distance from Earth", "≈26,000 light-years"],
    ["Central black hole", "Sagittarius A*"],
  ],
  source:
    "https://science.nasa.gov/asset/webb/galactic-center-in-near-infrared-hubble/",
  sourceLabel: "NASA · Galactic center in near-infrared",
  evidence: "Observed galactic nucleus · near-infrared light",
});
photo(
  "galactic-center",
  "NASA, ESA, STScI, Q.D. Wang (UMass)",
  "https://science.nasa.gov/asset/webb/galactic-center-in-near-infrared-hubble/",
  "Hubble near-infrared observation",
);
const solar = {
  id: "sol",
  name: "Solar System",
  starType: "G-type main-sequence star",
  color: "#ffca85",
  planets: PLANETS,
  description:
    "Eight planets orbit the Sun. Follow the inner rocky worlds or travel outward to the gas and ice giants.",
  source: "https://science.nasa.gov/solar-system/solar-system-facts/",
};
for (const system of [solar, ...EXOPLANET_SYSTEMS]) {
  const isSolar = system === solar;
  add({
    id: system.id,
    name: system.name,
    kind: "Star system",
    parent: "solar-neighborhood",
    children: [...system.planets.map((p) => p.id), ...(isSolar ? ["sun"] : [])],
    description: system.description,
    system,
    facts: [
      ["Central star", isSolar ? "Sun" : system.starType],
      ["Planets in this system", String(system.planets.length)],
      ...(isSolar
        ? []
        : [["Distance from Earth", system.distanceLy + " light-years"]]),
    ],
    source: system.source,
    sourceLabel: isSolar
      ? "NASA · Solar system facts"
      : "NASA Exoplanet Archive",
    additionalSources: isSolar
      ? [["JPL · Approximate planetary positions", SOURCES.orbits]]
      : [],
    evidence: isSolar
      ? "Orbits computed for current UTC · distances compressed"
      : "Circular reconstruction from measured periods and transits",
  });
  for (const p of system.planets) {
    add({
      id: p.id,
      name: p.name,
      kind: isSolar ? p.type : "Exoplanet",
      parent: system.id,
      children: [],
      body: p,
      description:
        p.description ||
        p.name +
          " circles its star in " +
          p.periodDays.toLocaleString("en-US", { maximumFractionDigits: 2 }) +
          " Earth days. Its measured radius is " +
          p.radiusEarth +
          " times Earth’s.",
      facts: [
        [
          isSolar ? "Equatorial diameter" : "Estimated diameter",
          p.diameterKm.toLocaleString("en-US") + " km",
        ],
        [
          "Orbital period",
          p.periodDays.toLocaleString("en-US", { maximumFractionDigits: 3 }) +
            " Earth days",
        ],
        ["Semimajor axis", p.distanceAU + " AU"],
      ],
      source: p.source,
      sourceLabel: "NASA · Planet record",
      evidence: isSolar
        ? "Textured globe · illustrative lighting"
        : "Measured orbit and size · illustrative surface",
    });
  }
}
export const defaultChild = (id) =>
  ({
    universe: "local-group",
    "local-group": "milky-way",
    "milky-way": "solar-neighborhood",
    "solar-neighborhood": "sol",
    sol: "earth",
    stars: "sirius",
    galaxies: "whirlpool",
  })[id] || at(id)?.children[0];
export function pathTo(id) {
  const path = [];
  for (let node = at(id); node; node = at(node.parent)) path.unshift(node);
  return path;
}
