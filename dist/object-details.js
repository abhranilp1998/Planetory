import { hosts, measurements, papers, retrieved } from "./planet-studies.js";
import { smallNote, smallSources } from "./model-view.js";
import { exoplanetView } from "./materials.js";
import { volumeNote } from "./volumes.js";
import {
  objects,
  galaxyIds,
  starIds,
  holeIds,
  moonIds,
  asteroidIds,
} from "./cosmic-objects.js";
import { orbitalPosition, SOURCES, twoBodyAxisAU } from "./astronomy.js";

// NASA's metric Planetary Fact Sheet. Average orbital speed (km/s),
// axial tilt (degrees), density (kg/m³) and mean temperature (°C).
const physical = {
  mercury: [47.4, 0.034, 5429, 167],
  venus: [35, 177.4, 5243, 464],
  earth: [29.8, 23.4, 5514, 15],
  mars: [24.1, 25.2, 3934, -65],
  jupiter: [13.1, 3.1, 1326, -110],
  saturn: [9.7, 26.7, 687, -140],
  uranus: [6.8, 97.8, 1270, -195],
  neptune: [5.4, 28.3, 1638, -200],
};
// Each row uses the source attached to the object or its Hubble Messier entry.
const messier = { andromeda: 31, triangulum: 33, whirlpool: 51, sombrero: 104 };
const highlights = {
  "milky-way": [
    ["Our location", "Orion Spur"],
    ["Central black hole", "Sagittarius A*"],
    ["Distance to center", "≈26,000 light-years"],
  ],
  andromeda: [
    ["Constellation", "Andromeda"],
    ["Apparent magnitude", "3.1"],
    ["Stellar association", "NGC 206"],
  ],
  triangulum: [
    ["Star-forming region", "NGC 604"],
    ["Apparent magnitude", "5.7"],
    ["Constellation", "Triangulum"],
  ],
  lmc: [
    ["Star-forming region", "Tarantula Nebula"],
    ["Orbits", "Milky Way"],
  ],
  whirlpool: [
    ["Companion galaxy", "NGC 5195"],
    ["Apparent magnitude", "8.4"],
    ["Recorded by", "Charles Messier, 1773"],
  ],
  sombrero: [
    ["Diameter", "≈50,000 light-years"],
    ["Apparent magnitude", "8.0"],
    ["Viewing angle", "≈6° above the disk"],
  ],
  pinwheel: [
    ["Diameter", "≈170,000 light-years"],
    ["Estimated stars", "At least 1 trillion"],
    ["Apparent magnitude", "7.9"],
  ],
  "centaurus-a": [
    ["Constellation", "Centaurus"],
    ["Inner filaments", "≈30,000 ly from center"],
    ["Outer filaments", "≈65,000 ly from center"],
  ],
  m87: [
    ["Black hole mass", "≈6.5 billion Suns"],
    ["Globular clusters", "≈15,000"],
    ["Apparent magnitude", "9.6"],
  ],
  sculptor: [
    ["Telescope", "ESO’s VISTA"],
    ["Prominent in infrared", "Cool red stars"],
  ],
  cigar: [
    ["Constellation", "Ursa Major"],
    ["Core star formation", "≈10× the Milky Way’s total"],
    ["Apparent magnitude", "8.4"],
  ],
  bodes: [
    ["Constellation", "Ursa Major"],
    ["Black hole mass", "≈70 million Suns"],
    ["Apparent magnitude", "6.9"],
  ],
  cartwheel: [
    ["Expanding rings", "Two"],
    ["Dust in the spokes", "Silicates"],
    ["Instruments", "NIRCam and MIRI"],
  ],
  "stephans-quintet": [
    ["Interacting galaxies", "Four of the five"],
    ["Source of shock waves", "NGC 7318B"],
  ],
  "ngc-1300": [
    ["Bar center", "Galactic nucleus"],
    ["Visible features", "Gas and dark dust lanes"],
  ],
  "proxima-centauri": [
    ["Proxima b orbit", "≈11 Earth days"],
    ["Distance to Proxima b", "≈7 million km"],
  ],
  "barnards-star": [
    ["Detection method", "Radial velocity"],
    ["Barnard b temperature", "≈125 °C (estimate)"],
  ],
  sirius: [
    ["Sirius B diameter", "≈12,100 km"],
    ["Orbit semimajor axis", "19.7 AU"],
  ],
  vega: [
    ["Dust halo radius", "≈37 billion km"],
    ["Disk observations", "Hubble and Webb"],
  ],
  fomalhaut: [
    ["Dust belts", "Three"],
    ["Inner belts discovered by", "Webb"],
  ],
  polaris: [
    ["Primary mass", "≈5 solar masses"],
    ["Close companion’s orbit", "≈30 years"],
  ],
  antares: [
    ["Estimated mass", "≈12 solar masses"],
    ["Diameter", "≈700 times the Sun’s"],
  ],
  betelgeuse: [
    ["Companion", "Siwarha"],
    ["Companion’s orbit", "≈6 years"],
  ],
  rigel: [
    ["Constellation", "Orion"],
    ["Color", "Blue-white"],
  ],
  "crab-pulsar": [
    ["Supernova seen in", "1054 CE"],
    ["Emissions", "Radio and visible light"],
  ],
  "eta-carinae": [
    ["Nebula length", "≈1 light-year"],
    ["Cloud expansion", "Over 2 million km/h"],
  ],
};
export const fmt = (x, digits = 2) =>
  x.toLocaleString("en-US", { maximumFractionDigits: digits });
export const planets = [...objects.values()]
  .filter((o) => o.body && !o.satellite)
  .map((o) => o.id);
export const systems = [...objects.values()]
  .filter((o) => o.system)
  .map((o) => o.id);
export const groups = {
  Planets: planets,
  Moons: moonIds,
  Asteroids: asteroidIds,
  Stars: starIds,
  Galaxies: galaxyIds,
  Systems: systems,
  "Black holes": holeIds,
};
export const groupOf = (n) =>
  n.satellite
    ? "Moons"
    : n.asteroid
      ? "Asteroids"
      : n.category === "black-holes"
        ? "Black holes"
        : n.body
          ? "Planets"
          : n.system
            ? "Systems"
            : n.starType
              ? "Stars"
              : n.category === "galaxies"
                ? "Galaxies"
                : null;
export const infoLabel = (n) =>
  n.satellite
    ? "Moon info"
    : {
        Planets: "Planet info",
        Asteroids: "Asteroid info",
        Systems: "System info",
        Galaxies: n.id === "stephans-quintet" ? "Group info" : "Galaxy info",
        Stars: "Star info",
        "Black holes": "Black hole info",
      }[groupOf(n)] || "Field notes";
export const displayName = (n) =>
  n.system && n.id !== "sol" ? n.name + " system" : n.name;
const systemRange = (n) => {
  const p = n.system.planets;
  return [p[0], p.at(-1)];
};
function withErrors(value, upper, lower, unit) {
  if (upper == null || lower == null) return value + " " + unit + " · uncertainty unlisted";
  const error = upper === -lower ? " ± " + upper : " +" + upper + "/−" + (-lower);
  return value + error + " " + unit;
}
export function factsFor(n) {
  const rows = [...n.facts];
  const p = n.body;
  if (physical[n.id]) {
    const [speed, tilt, density, temp] = physical[n.id];
    rows.push(
      ["Solar day", fmt(p.dayHours) + " hours"],
      ["Equatorial gravity", fmt(p.gravity) + " m/s²"],
      ["Average orbital speed", fmt(speed) + " km/s"],
      ["Axial tilt", fmt(tilt, 3) + "°"],
      ["Mean density", fmt(density) + " kg/m³"],
      ["Mean temperature", fmt(temp) + " °C"],
      ["Sidereal rotation", fmt(Math.abs(p.rotationHours), 3) + " hours"],
      ["Spin", p.rotationHours < 0 ? "Retrograde" : "Prograde"],
    );
  } else if (p?.letter) {
    const system = objects.get(n.parent).system;
    const [, , , , , , , , upper, lower, axisHigh, axisLow] = measurements[p.id];
    if (p.catalogDistanceAU != null) {
      const index = rows.findIndex(([label]) => label === "Modeled semimajor axis");
      rows.splice(index + 1, 0, ["Catalog semimajor axis", withErrors(p.catalogDistanceAU, axisHigh, axisLow, "AU")]);
    }
    if (p.year) rows.push(["Discovery year", String(p.year)]);
    rows.push(
      ["Radius", withErrors(fmt(p.radiusEarth, 3), upper, lower, "Earth radii")],
      ["Host distance", fmt(system.distanceLy) + " light-years"],
      ["Orbits per Earth year", fmt(365.256 / p.periodDays)],
      ["Detection method", "Transit"],
    );
  } else if (n.system) {
    const [first, last] = systemRange(n);
    rows.push(
      ["Galaxy", "Milky Way"],
      ["Innermost planet", first.name],
      ["Outermost planet", last.name],
      ["Shortest year", fmt(first.periodDays, 3) + " Earth days"],
      ["Longest year", fmt(last.periodDays, 3) + " Earth days"],
    );
    if (n.id === "sol") rows.push(["Galactic location", "Orion Spur"]);
  } else if (highlights[n.id]) rows.push(...highlights[n.id]);
  if (n.companionOf) {
    rows.push(["Stellar type", n.kind]);
    if (n.id === "antares-b")
      rows.push(["Illuminates", "Gas shed by Antares A"]);
  }
  if (n.starType) rows.push(["Galaxy", "Milky Way"]);
  if (n.starType && n.parent !== "stars")
    rows.push(["Planetary system", displayName(objects.get(n.parent))]);
  if (n.category === "galaxies") {
    rows.push(["Image", n.medium]);
    if (n.parent === "local-group") rows.push(["Galaxy group", "Local Group"]);
  }
  return rows;
}
// Group columns by paper so two different solutions never share a credit.
function studiesFor(n) {
  const system = hosts[n.id] || hosts[n.parent];
  if (!system) return [];
  const columns = new Map();
  function include(indices, names) {
    indices.forEach((index, i) => {
      if (!columns.has(index)) columns.set(index, []);
      columns.get(index).push(names[i]);
    });
  }
  if (n.body?.letter)
    include(measurements[n.id].slice(4, 8), ["radius", "period", "catalog axis", "transit epoch"]);
  include(system.slice(3, 6), ["stellar radius", "temperature", "mass"]);
  return Array.from(columns, ([index, names]) => {
    const [label, code] = papers[index];
    return [label + " · " + names.join(", "),
      "https://ui.adsabs.harvard.edu/abs/" + encodeURIComponent(code) + "/abstract"];
  });
}

const usesModel = (n) => n.body?.catalogDistanceAU != null ||
  n.system?.planets[0]?.catalogDistanceAU != null;

export function orbitCaveat(n) {
  const host = n.body?.letter ? n.parent : n.system ? n.id : null;
  if (!host || host === "sol") return "";
  if (usesModel(n)) {
    const intro = "The catalog’s central values imply different masses for the same star. ";
    const mass = hosts[host][2];
    if (!n.body) return intro + "The map derives each orbit from its period and one stellar mass (" +
      mass + " solar masses). The orbits are circular and transit times are approximate.";
    return intro + "A two-body model using " + mass + " solar masses gives " +
      Number(n.body.distanceAU.toPrecision(3)) + " AU. The catalog lists " + Number(n.body.catalogDistanceAU.toPrecision(5)) +
      " AU. Light time, starlight and the map use the modeled semimajor axis.";
  }
  return "The catalog may combine measurements from different studies." + (n.body
    ? " Light time and starlight estimates use the listed semimajor axis."
    : " Circular orbits illustrate the timing. Transit times are approximate.");
}
// Apply the same signed published offsets as the sensitivity paragraph.
// The slider spans input bounds together and does not imply a probability.
export function axisTrace(n, fraction=0) {
  if (n.body?.catalogDistanceAU == null) return;
  const row = measurements[n.id], host = hosts[n.parent];
  const sign = fraction < 0 ? 1 : 0;
  const errors = [host[6+sign], row[12+sign]];
  const supported = [host[6],host[7],row[12],row[13]].every(Number.isFinite);
  const offset = supported ? Math.min(1,Math.abs(fraction)) : 0;
  const mass = host[2] + offset * (errors[0] || 0);
  const days = row[1] + offset * (errors[1] || 0);
  return {mass,days,axis:twoBodyAxisAU(mass,days),archived:row[2],supported,
    source:papers[row[5]][0], massSource:papers[host[5]][0]};
}
function orbitSensitivity(n) {
  const [, , mass, , , , massHigh, massLow] = hosts[n.parent];
  const row = measurements[n.id];
  const [periodHigh, periodLow] = row.slice(12);
  if ([massHigh, massLow, periodHigh, periodLow].some(x => x == null))
    return "Incomplete input errors prevent an orbit sensitivity estimate.";
  const edge = (dm, dp) => Number(twoBodyAxisAU(mass + dm, row[1] + dp).toPrecision(3));
  return "Kepler’s third law uses the star’s mass (" + withErrors(mass, massHigh, massLow, "solar masses") +
    ") and the planet’s period (" + withErrors(row[1], periodHigh, periodLow, "days") +
    "). Varying both to their quoted limits gives " + edge(massLow, periodLow) +
    "–" + edge(massHigh, periodHigh) + " AU. This sensitivity check excludes planet mass, " +
    "mutual interactions and alternative stellar fits. It gives no confidence interval.";
}
const planetSheet = id => SOURCES.facts + id + "fact.html";
export function referencesFor(n) {
  const refs = [[n.sourceLabel, n.source], ...studiesFor(n), ...(n.additionalSources || [])];
  if (orbitCaveat(n))
    refs.push([
      "NASA Exoplanet Archive · Combining measurements",
      "https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html",
    ]);
  if (usesModel(n)) {
    refs.push(["NASA · Kepler’s laws", "https://science.nasa.gov/resource/orbits-and-keplers-laws/"]);
    if (!n.body) refs.push(["JPL · Solar gravity and units", "https://ssd.jpl.nasa.gov/astro_par.html"]);
    const host = n.body ? n.parent : n.id;
    if (host === "kepler-186")
      refs.push(["Bolmont et al. · Kepler-186, solution B", "https://arxiv.org/abs/1404.4368"]);
    if (host === "kepler-90")
      refs.push(["Shaw et al. · Timing variations of g and h", "https://arxiv.org/abs/2507.13588"]);
  }
  if (physical[n.id])
    refs.push(
      ["NASA · " + n.name + " dimensions and sidereal orbit", planetSheet(n.id)],
      ["NASA · Planetary fact sheet", SOURCES.facts],
      ["JPL · Planet positions", SOURCES.orbits],
    );
  if (n.id === "mercury")
    refs.push(["JPL · Equatorial and mean radii", "https://ssd.jpl.nasa.gov/planets/phys_par.html"]);
  if (n.id === "sol")
    refs.push(
      ["NASA · Mercury’s sidereal orbit", planetSheet("mercury")],
      ["NASA · Neptune’s sidereal orbit", planetSheet("neptune")],
    );
  if (n.id === "sun" || n.id === "neptune")
    refs.push(["JPL · Rotation model", "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc"]);
  if (n.id === "neptune")
    refs.push(["Karkoschka · Neptune’s rotation", "https://www.sciencedirect.com/science/article/abs/pii/S0019103511001783"]);
  if (n.id === "mars")
    refs.push(["NASA PDS · Smith and the MOLA team, Mars topography", "https://doi.org/10.17189/1z1b-kv84"]);
  if (["saturn", "uranus", "neptune", "jupiter"].includes(n.id))
    refs.push(
      ["JPL · Planet radii", "https://ssd.jpl.nasa.gov/planets/phys_par.html"],
      [
        "Ring structure · " + n.name,
        "https://en.wikipedia.org/wiki/Rings_of_" + n.name,
      ],
    );
  if (n.body)
    refs.push(
      ["JPL · Light time and units", "https://ssd.jpl.nasa.gov/astro_par.html"],
      ...(n.body.letter ? [] : [["Planet texture credits", "./assets/textures/credits.html"]]),
    );
  if (n.body?.letter)
    refs.push(
      [
        "NASA Exoplanet Archive · " + objects.get(n.parent).name,
        objects.get(n.parent).source,
      ],
      [
        "Transit depths and light curves · University of Nebraska–Lincoln",
        "https://astro.unl.edu/newRTs/Transits/background/Transit1.html",
      ],
      [
        "Mean solar and Earth radii · NASA",
        "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html",
      ],
    );
  if (n.id === "milky-way" || n.id === "sol")
    refs.push(["NASA · The Sun’s location", objects.get("sun").source]);
  if (n.id === "milky-way")
    refs.push(
      ["NASA · Solar System", objects.get("sol").source],
      ["NASA · Galactic center", objects.get("galactic-center").source],
    );
  if (messier[n.id])
    refs.push([
      "NASA / Hubble · Messier " + messier[n.id],
      "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-" +
        messier[n.id] +
        "/",
    ]);
  refs.push(...smallSources(n));
  if (n.imageSource) refs.push([n.medium, n.imageSource]);
  if (n.starType) refs.push(["NASA · Star types", objects.get("stars").source]);
  if (n.category === "galaxies")
    refs.push(["NASA · Galaxy types", objects.get("galaxies").source]);
  return [...new Map(refs.map((pair) => [pair[1], pair])).values()];
}
export function representation(n) {
  if (n.body?.letter) {
    const view = exoplanetView(n.body);
    return [view.label,view.note];
  }
  if (n.satellite) {
    if (n.id === "moon") return ["Mapped Moon",
      "The globe shows image detail. Brightness alone cannot give surface height. Shading, lighting and orbital size are display choices."];
    return [n.id === "titan" ? "Visible haze" :
      ["miranda","triton"].includes(n.id) ? "Partial coverage" : "Spacecraft model",smallNote(n)];
  }
  if (n.starType) return ["Stellar illustration",n.evidence];
  if (n.asteroid) return ["Shape model",smallNote(n)];
  if (n.body) return ["Planetary globe",n.evidence];
  if (n.system) return ["Orbit model","Symbols are enlarged and spacing is compressed. Positions and orbital timing use different assumptions for each system."];
  if (volumeNote(n)) return [n.remnant ? "Reconstructed volume" : "Modelled depth",volumeNote(n)];
  return null;
}

export function notesFor(n) {
  const method = smallNote(n) || volumeNote(n);
  const notes = [...(method ? [method] : []), n.evidence + "."];
  const caveat = orbitCaveat(n);
  if (caveat) notes.push(caveat);
  if (n.body?.catalogDistanceAU != null) notes.push(orbitSensitivity(n));
  if (hosts[n.id] || hosts[n.parent])
    notes.push("NASA Exoplanet Archive composite values checked " + retrieved +
      ". The host uses the innermost planet’s catalog entry." +
      (n.body?.letter ? " Catalog errors follow the cited fits. Starlight is estimated from stellar radius, temperature and orbital distance." : ""));
  if (physical[n.id] || n.id === "sol")
    notes.push(
      "Orbital periods are sidereal years, measured against the stars. Semimajor axes use JPL’s J2000 elements rounded to 0.001 AU. The model calculates distances at the displayed time using a fit for 1800–2050. One AU is about 149.6 million km.",
    );
  if (physical[n.id]) {
    if (n.id === "mercury")
      notes.push("JPL gives an equatorial radius of 2,440.53 km and a mean radius of 2,439.4 km. The globe uses a rounded equatorial diameter of 4,881 km and NASA’s flattening of 0.0009.");
    if (n.id === "neptune")
      notes.push("NASA’s 16.1-hour rotation estimate comes from Voyager radio measurements. The globe follows JPL’s reference meridian, about 15.97 hours per turn. The deep interior’s rotation remains uncertain.");
    if (["saturn", "uranus", "neptune", "jupiter"].includes(n.id))
      notes.push(
        "The rings share the planet’s equator. Drag to change your viewing angle. The model shows the main bands and enhances faint rings for visibility. Lighting and starting angle are illustrative.",
      );
    if (n.id === "earth")
      notes.push("The model uses the Earth–Moon barycenter.");
    if (n.id === "mars")
      notes.push("Close views can shade slopes from Mars Global Surveyor laser altimetry (1998–2001). The MOLA grid includes interpolated gaps. Shading exaggerates slopes up to 2.5× without changing the globe’s outline. Data saver uses the color map alone.");
    if (["Gas giant", "Ice giant"].includes(n.kind))
      notes.push(
        "Giant planets have no solid surface. Atmospheric temperature and effective gravity are given at a pressure of one bar.",
      );
  }
  if (n.id === "sun")
    notes.push("Solar plasma turns in about 25 days at the equator and 36 days at the poles. The globe uses one reference rotation of about 25.4 days.");
  if (n.body?.letter)
    notes.push(
      "" +
        exoplanetView(n.body).note +
        " Diameter uses the catalog radius in Earth units. The transit model compares the area of the planet with that of the star, assuming a central crossing and uniform stellar brightness.",
    );
  if (n.system)
    notes.push(
      "The map enlarges planets and compresses orbital spacing for visibility.",
    );
  if (n.id === "whirlpool")
    notes.push(
      "Distance follows the NASA Hubble Messier catalog. Other estimates vary.",
    );
  if (factsFor(n).some(([k]) => k === "Apparent magnitude"))
    notes.push(
      "Lower apparent magnitudes mean brighter objects as seen from Earth.",
    );
  if (n.credit) notes.push(n.credit);
  if (n.acknowledgments) notes.push(n.acknowledgments);
  return notes.join(" ");
}
// Round the model to a meaningful resolution. The result is a calculated
// one-way light time, independent of NOAA's measured solar wind.
export function orbitReading(n, epoch) {
  const au = n.body.letter ? n.body.distanceAU : orbitalPosition(n.id, epoch).r;
  const sec = au * 499.004783836;
  const rounded = Math.round(sec);
  const duration =
    sec < 60
      ? fmt(sec, 1) + " s"
      : Math.floor(rounded / 60) +
        " min " +
        String(rounded % 60).padStart(2, "0") +
        " s";
  return { au, km: au * 149597870.7, seconds: sec, duration };
}
export function relatedObjects(n) {
  if (n.category === "black-holes")
    return n.id === "sgr-a"
      ? ["milky-way", "m87-star", "m87"]
      : ["m87", "sgr-a", "milky-way"];
  if (n.system)
    return [
      n.starId,
      ...n.system.planets.map((p) => p.id),
      ...systems.filter((id) => id !== n.id),
    ];
  if (n.satellite)
    return [
      n.parent,
      ...moonIds.filter(
        (id) => id !== n.id && objects.get(id).parent === n.parent,
      ),
      "sol",
      "sun",
      ...moonIds.filter((id) => objects.get(id).parent !== n.parent),
    ];
  if (n.asteroid)
    return ["sol", "sun", ...asteroidIds.filter((id) => id !== n.id)];
  if (n.body) {
    const system = objects.get(n.parent);
    return [
      n.parent,
      system.starId,
      ...n.children.filter((id) => objects.get(id).satellite),
      ...system.system.planets.map((p) => p.id).filter((id) => id !== n.id),
    ];
  }
  if (n.starType) {
    const host = objects.get(n.parent);
    const pair = n.companionOf || (n.companion ? n.companion.id ?? n.id + "-b" : "");
    return [
      ...(pair ? [pair] : []),
      ...(host.system
        ? [host.id, ...host.system.planets.map((p) => p.id)]
        : []),
      "milky-way",
      ...starIds.filter((id) => id !== n.id && id !== pair),
    ];
  }
  return [
    ...(n.id === "milky-way"
      ? ["sgr-a", ...systems, "sun"]
      : n.id === "m87"
        ? ["m87-star"]
        : []),
    ...galaxyIds.filter((id) => id !== n.id),
  ];
}
export function defaultPeer(o) {
  if (o.satellite) return o.id === "moon" ? "europa" : "moon";
  if (o.asteroid) return o.id === "bennu" ? "vesta" : "bennu";
  if (o.category === "black-holes")
    return o.id === "sgr-a" ? "m87-star" : "sgr-a";
  if (o.body) return o.id === "earth" ? "mars" : "earth";
  if (o.system) return o.id === "sol" ? "trappist-1" : "sol";
  if (o.starType) return o.id === "sirius" ? "betelgeuse" : "sirius";
  return o.id === "andromeda" ? "whirlpool" : "andromeda";
}
function comparisonAxis(p) {
  return p.catalogDistanceAU != null
    ? Number(p.distanceAU.toPrecision(3)) + " AU (model)"
    : fmt(p.distanceAU, 5) + " AU";
}
export function comparisonRows(n) {
  if (n.asteroid) return n.facts;
  if (n.satellite)
    return [
      ["Diameter", fmt(n.sizeKm) + " km"],
      ["Orbits", objects.get(n.parent).name],
      ["Orbital period", fmt(n.period, 5) + " days"],
      ["Semimajor axis", fmt(n.axis) + " km"],
      ["Direction", n.id === "triton" ? "Retrograde" : "Prograde"],
    ];
  if (n.category === "black-holes") return n.facts;
  if (n.body) {
    const p = n.body;
    return [
      ["Diameter", fmt(p.diameterKm) + " km"],
      ["Orbit", fmt(p.periodDays, 3) + " d"],
      [
        "Orbits around",
        objects.get(n.parent).starId
          ? objects.get(objects.get(n.parent).starId).name
          : "Earth",
      ],
      [
        "Semimajor axis",
        p.distanceAU ? comparisonAxis(p) : "384,400 km",
      ],
      ["Solar day", p.dayHours ? fmt(p.dayHours) + " h" : "Unknown"],
      ["Gravity", p.gravity ? fmt(p.gravity) + " m/s²" : "Not listed"],
    ];
  }
  if (n.system) {
    const [inner, outer] = systemRange(n);
    return [
      ["Planets", String(n.system.planets.length)],
      ["Host type", n.system.starType],
      ["Inner orbit", comparisonAxis(inner)],
      ["Outer orbit", comparisonAxis(outer)],
      ["Shortest year", fmt(inner.periodDays, 3) + " d"],
      ["Longest year", fmt(outer.periodDays, 3) + " d"],
    ];
  }
  const distance = n.facts.find(([k]) => /distance/i.test(k))?.[1];
  if (n.starType)
    return [
      ["Type", n.kind],
      ["Earth distance", distance],
      ["Galaxy", "Milky Way"],
      ["Feature", (highlights[n.id]?.[0] || n.facts[1]).join(" · ")],
    ];
  return [
    ["Type", n.kind],
    ["Earth distance", distance || "Our home galaxy"],
    [
      "Location",
      n.parent === "local-group" ? "Local Group" : "Beyond Local Group",
    ],
    ["Image", n.medium],
    ["Feature", highlights[n.id][0].join(" · ")],
  ];
}

// Use the same rounded measures shown in the table, including the interacting
// group distance for Stephan’s Quintet. Spans are never treated as distances.
function distanceLy(n) {
  const value = n.facts.find(([key]) => /distance/i.test(key))?.[1];
  const match = value
    ?.replaceAll(",", "")
    .match(/^≈?([0-9.]+) (million )?light-(years|minutes)$/);
  if (!match) return null;
  return (
    (Number(match[1]) * (match[2] ? 1e6 : 1)) /
    (match[3] === "minutes" ? 365.25 * 24 * 60 : 1)
  );
}
export function comparisonText(a, b) {
  const ratio = (x, y) =>
    (x / y).toLocaleString("en-US", { maximumSignificantDigits: 3 });
  if (a.satellite || a.asteroid) {
    const [big, small] = [a, b].sort((x, y) => y.sizeKm - x.sizeKm);
    return (
      big.name +
      " has about " +
      ratio(big.sizeKm, small.sizeKm) +
      " times the " +
      (a.asteroid ? "effective " : "") +
      "diameter of " +
      small.name +
      ". The models use different scales."
    );
  }
  if (a.body) {
    const [big, small] = [a, b].sort(
      (x, y) => y.body.diameterKm - x.body.diameterKm,
    );
    return (
      big.name +
      " has about " +
      ratio(big.body.diameterKm, small.body.diameterKm) +
      " times the diameter of " +
      small.name +
      (physical[a.id] || physical[b.id]
        ? ". Solar System planets use equatorial diameters and sidereal orbital periods."
        : ".")
    );
  }
  if (a.system) {
    const orbit = (n) => systemRange(n)[1].distanceAU;
    const [wide, compact] = [a, b].sort((x, y) => orbit(y) - orbit(x));
    return (
      "The outermost orbit shown in the " +
      displayName(wide) +
      " is about " +
      ratio(orbit(wide), orbit(compact)) +
      " times as wide as in the " +
      displayName(compact) +
      "."
    );
  }
  if (a.category === "black-holes")
    return "M87* is about 1,600 times as massive as Sagittarius A*. Its much greater distance makes their rings appear similar in size.";
  const d1 = distanceLy(a),
    d2 = distanceLy(b);
  if (!d1 || !d2)
    return "Our Solar System is inside the Milky Way. The models use different scales.";
  if (d1 === d2)
    return "Both lie at about the same distance from Earth. Portraits use different scales.";
  const [far, near] = d1 > d2 ? [a, b] : [b, a];
  return (
    far.name +
    " is about " +
    ratio(distanceLy(far), distanceLy(near)) +
    " times as far from Earth as " +
    near.name +
    ". Portraits use different scales."
  );
}
