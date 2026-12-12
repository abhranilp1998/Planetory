import { blackHoles, chartStars } from "./discoveries.js";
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

// The edit link should open the source record, including for objects
// that are assembled into the map from several different catalogs.
export function sourceFileFor(record) {
  if (record.hip) return "bright-stars.js";
  if (record.category === "black-holes") return "discoveries.js";
  const host = record.system || at(record.parent)?.system;
  if (host?.temp) return "measured-systems.js";
  if (Object.hasOwn(COSMIC_CATALOG, record.id)) return "cosmic-catalog.js";
  if (
    (record.body && !record.satellite) ||
    (record.system && record.id !== "sol")
  )
    return "astronomy.js";
  if (stars.some((s) => s.id === record.id)) return "stars.js";
  if (galaxies.some((g) => g.id === record.id)) return "galaxies.js";
  if (fieldIds.includes(record.id)) return "fields.js";
  return "cosmic-objects.js";
}

add({
  id: "solar-neighborhood",
  name: "Star systems",
  kind: "Orbit maps",
  parent: "milky-way",
  children: ["sol", ...EXOPLANET_SYSTEMS.map((s) => s.id)],
  description:
    "Explore planetary systems in the Milky Way. Their distances are measured from Earth.",
  facts: [
    ["Home arm", "Orion Spur"],
    ["Systems in this view", String(1 + EXOPLANET_SYSTEMS.length)],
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
  const starId = isSolar ? "sun" : system.id + "-star";
  if (system.temp) {
    add({
      id: starId,
      name: system.name,
      kind: system.starType,
      starType: "star",
      color: system.color,
      parent: system.id,
      children: [],
      category: "stars",
      description: system.description,
      facts: [
        ["Distance from Earth", "≈" + system.distanceLy + " light-years"],
        ["Effective temperature", system.temp + " K"],
        ["Radius", system.radius + " solar radii"],
        ["Mass", system.mass + " solar masses"],
        ["Known planets", String(system.planets.length)],
        ["Detection method", "Transit"],
      ],
      source: system.source,
      sourceLabel: "NASA Exoplanet Archive · " + system.name,
      evidence:
        "Illustrated stellar disk · catalog parameters from the Planetary Systems Composite Data table",
    });
    starIds.push(starId);
  } else if (!isSolar) {
    const isTrappist = system.id === "trappist-1";
    add({
      id: starId,
      name: system.name,
      kind: system.starType,
      starType: "dwarf",
      color: system.color,
      parent: system.id,
      category: "stars",
      children: [],
      description: isTrappist
        ? "A star barely larger than Jupiter lights seven rocky planets. Astronomers measure the tiny dips in its brightness as each planet passes in front of it."
        : "Kepler watched this cool star dim in five repeating patterns. Four planets circle close to the star. The fifth, Kepler-186 f, takes about 130 days to complete an orbit.",
      facts: [
        ["Distance from Earth", system.distanceLy + " light-years"],
        ["Radius", isTrappist ? "≈0.12 solar radii" : "≈0.52 solar radii"],
        isTrappist
          ? ["Mass", "≈0.09 solar masses"]
          : ["Effective temperature", "≈3,880 K"],
        ["Known planets", String(system.planets.length)],
        ["Detection method", "Transits"],
      ],
      source: system.source,
      sourceLabel: "NASA Exoplanet Archive · " + system.name,
      additionalSources: [
        isTrappist
          ? [
              "NASA · The TRAPPIST-1 system",
              "https://science.nasa.gov/exoplanets/trappist1/",
            ]
          : [
              "NASA · Kepler-186 and the Solar System",
              "https://science.nasa.gov/photojournal/kepler-186-and-the-solar-system/",
            ],
      ],
      evidence:
        "Stellar illustration · radius rounded from the NASA Exoplanet Archive",
    });
    starIds.push(starId);
  }
  add({
    id: system.id,
    name: system.name,
    kind: "Star system",
    parent: "solar-neighborhood",
    starId,
    children: [...system.planets.map((p) => p.id), starId],
    description: system.description,
    system,
    facts: [
      ["Central star", isSolar ? "Sun" : system.name],
      ["Stellar type", system.starType],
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
        ["Host star", isSolar ? "Sun" : system.name],
      ],
      source: p.source,
      sourceLabel: isSolar ? "NASA · Planet record" : "NASA · Exoplanet record",
      evidence: isSolar
        ? "Textured globe · illustrative lighting"
        : "Measured orbit and size · illustrative surface",
    });
  }
}
at("earth").children.push("moon");
add({
  id: "moon",
  name: "Moon",
  kind: "Natural satellite",
  parent: "earth",
  children: [],
  satellite: true,
  body: {
    id: "moon",
    name: "Moon",
    color: "#b6b5ae",
    diameterKm: 3475,
    gravity: 1.6,
    periodDays: 27.3,
    dayHours: 708.7,
  },
  description:
    "The Moon turns once in the time it takes to orbit Earth, so we see nearly the same face throughout the month. Its dark plains are ancient lava flows.",
  facts: [
    ["Diameter", "3,475 km"],
    ["Mean distance to Earth", "384,400 km"],
    ["Orbital period", "27.3 Earth days"],
    ["Solar day", "29.5 Earth days"],
    ["Gravity", "1.6 m/s²"],
    ["Light time to Earth", "≈1.28 seconds"],
  ],
  source: "https://science.nasa.gov/moon/facts/",
  sourceLabel: "NASA · Moon facts",
  additionalSources: [["NASA · Planetary fact sheet", SOURCES.facts]],
  evidence: "The Moon’s position and size in the scene are illustrative",
});
at("sun").facts.push(
  ["Diameter", "≈1.4 million km"],
  ["Photosphere", "≈5,500 °C"],
  ["Galactic location", "Orion Spur"],
);
for (const [id, kind] of [
  ["milky-way", "Barred spiral galaxy"],
  ["andromeda", "Spiral galaxy"],
  ["triangulum", "Spiral galaxy"],
  ["lmc", "Dwarf irregular galaxy"],
])
  at(id).kind = kind;
export const holeIds = blackHoles.map((h) => h.id);
for (const hole of blackHoles) {
  add(hole);
  at(hole.parent).children.push(hole.id);
}
const worldIds = [...objects.values()].filter((o) => o.body).map((o) => o.id);
add({
  id: "worlds",
  name: "Worlds",
  kind: "Planet atlas",
  parent: "universe",
  children: worldIds,
  description:
    "Select a world to inspect it. Exoplanets use transit measurements and illustrative surfaces.",
  source: "https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html",
  sourceLabel: "NASA Exoplanet Archive · Composite Data",
  facts: [
    ["Solar planets", "8"],
    ["Moons in this view", "1"],
    ["Exoplanets", String(worldIds.length - 9)],
  ],
  evidence:
    "Illustrations at different scales. Exoplanet surfaces, spins and colors are unknown",
});
add({
  id: "black-holes",
  name: "Black holes",
  kind: "EHT observations",
  parent: "universe",
  children: holeIds,
  description:
    "Two galaxies, two black holes. Select an image to inspect the glowing gas around the shadow.",
  source: "https://www.eso.org/public/news/eso2208-eht-mw/",
  sourceLabel: "ESO · Event Horizon Telescope",
  facts: [
    ["Instrument", "Event Horizon Telescope"],
    ["Radio wavelength", "1.3 mm"],
    ["Observed", "April 2017"],
  ],
  evidence:
    "EHT Collaboration. Reconstructed radio brightness in false color. Images shown at different scales",
});
for (const id of ["vega", "fomalhaut"])
  at(id).evidence =
    "Stellar illustration with a compressed debris disk. The star is greatly enlarged relative to the dust. Belt colors and brightness are illustrative";
for (const star of chartStars) {
  const entry = at(star.id);
  if (entry.hip) continue;
  entry.coordinates = star.coordinates;
  entry.facts = [
    ...entry.facts,
    ...star.facts.filter(
      ([label]) => label.includes("J2000") || label === "Hipparcos ID",
    ),
  ];
  entry.additionalSources = [
    ...(entry.additionalSources || []),
    ...star.additionalSources,
  ];
}
add({
  id: "star-chart",
  name: "Star chart",
  kind: "Equatorial coordinates",
  parent: "universe",
  children: chartStars.map((s) => s.id),
  description:
    "The north and south celestial poles sit at the centers of the two disks. Their rims meet at the celestial equator. Zoom in and drag to separate nearby stars.",
  facts: [
    ["Named stars", String(chartStars.length)],
    ["Coordinates", "J2000.0"],
    ["Projection", "Azimuthal equidistant"],
    ["Grid", "2 hours × 30°"],
  ],
  source: "https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md",
  sourceLabel: "HYG v4.0 · David Nash",
  additionalSources: [
    [
      "Catalog extract · CC BY-SA 4.0",
      "https://creativecommons.org/licenses/by-sa/4.0/",
    ],
    [
      "Reading an equatorial chart",
      "https://en.wikipedia.org/wiki/Equatorial_coordinate_system",
    ],
  ],
  evidence:
    "Selected HYG v4.0 data by David Nash · CC BY-SA 4.0. Positions use the J2000 epoch. Flare size approximates apparent brightness. This chart shows the whole sky independent of your location",
});
at("universe").children.push("worlds", "black-holes", "star-chart");
export const defaultChild = (id) =>
  ({
    universe: "local-group",
    "local-group": "milky-way",
    "milky-way": "solar-neighborhood",
    "solar-neighborhood": "sol",
    sol: "earth",
    stars: "sirius",
    galaxies: "whirlpool",
  })[id] || (at(id)?.body ? undefined : at(id)?.children[0]);
export function pathTo(id) {
  const path = [];
  for (let node = at(id); node; node = at(node.parent)) path.unshift(node);
  return path;
}
