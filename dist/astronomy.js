// Reference data is bundled so that the simulation works without a network request.
import { moreSystems } from "./discoveries.js";
export const SOURCES = {
  orbits: "https://ssd.jpl.nasa.gov/planets/approx_pos.html",
  facts: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/",
  showers: "https://www.amsmeteors.org/meteor-showers/2020-meteor-shower-list/",
  exoplanets: "https://exoplanetarchive.ipac.caltech.edu/",
};

const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const DAY_MS = 86400000;
const J2000_MS = Date.UTC(2000, 0, 1, 12);

function planet(
  id,
  name,
  type,
  color,
  diameterKm,
  periodDays,
  dayHours,
  rotationHours,
  gravity,
  distanceAU,
  description,
) {
  return {
    id,
    name,
    type,
    color,
    diameterKm,
    radiusKm: diameterKm / 2,
    periodDays,
    dayHours,
    rotationHours,
    gravity,
    distanceAU,
    description,
    source: "https://science.nasa.gov/" + id + "/facts/",
  };
}

// Equatorial diameters in km. Mean solar day and signed sidereal rotation in hours.
// Use the "Sidereal orbit period" row of each NASA <planet>fact.html in days.
// The summary table mixes in tropical years. Semimajor axes are rounded to
// 0.001 AU from the same JPL J2000 elements used below for the moving orbits.
// Gravity is effective equatorial gravity, at the 1-bar level for giant planets.
export const PLANETS = [
  planet(
    "mercury",
    "Mercury",
    "Terrestrial planet",
    "#bdaea1",
    4881,
    87.969,
    4222.6,
    1407.6,
    3.7,
    0.387,
    "The shortest year belongs to a world where the Sun takes two orbits to cross the sky from one sunrise to the next. Its craters preserve billions of years of impacts.",
  ),
  planet(
    "venus",
    "Venus",
    "Terrestrial planet",
    "#ebc289",
    12104,
    224.701,
    2802,
    -5832.5,
    8.9,
    0.723,
    "Sulfuric acid clouds hide a volcanic surface beneath a thick carbon dioxide atmosphere. Venus spins so slowly that it completes an orbit before it turns once.",
  ),
  planet(
    "earth",
    "Earth",
    "Terrestrial planet",
    "#78b5db",
    12756,
    365.256,
    24,
    23.9345,
    9.8,
    1,
    "Oceans cover more than two thirds of this rocky world. Water moves through the thin atmosphere in bright, shifting cloud bands, and one large moon raises tides across the oceans.",
  ),
  planet(
    "mars",
    "Mars",
    "Terrestrial planet",
    "#d88b6b",
    6792,
    686.98,
    24.66,
    24.62,
    3.7,
    1.524,
    "Iron-rich dust gives Mars its rust color. Ancient river valleys cut through the highlands, and the broad volcanic shield of Olympus Mons rises above the western hemisphere.",
  ),
  planet(
    "jupiter",
    "Jupiter",
    "Gas giant",
    "#e1b998",
    142984,
    4332.589,
    9.9,
    9.9,
    23.1,
    5.203,
    "Dark belts and pale zones trace jet streams flowing in opposite directions. The Great Red Spot is a vast storm in the southern hemisphere of this fast-spinning giant.",
  ),
  planet(
    "saturn",
    "Saturn",
    "Gas giant",
    "#dfcb99",
    120536,
    10755.699,
    10.7,
    10.7,
    9.0,
    9.537,
    "Countless pieces of water ice orbit Saturn in thin rings. Moons open gaps in the rings and send waves through them, leaving patterns that trace their gravitational pull.",
  ),
  planet(
    "uranus",
    "Uranus",
    "Ice giant",
    "#9edcde",
    51118,
    30685.4,
    17.2,
    -17.2,
    8.7,
    19.189,
    "Uranus rolls around the Sun on its side. Near each solstice, one pole faces the Sun while the other lies in darkness for years. Methane gives the atmosphere its blue-green tint.",
  ),
  planet(
    "neptune",
    "Neptune",
    "Ice giant",
    "#78a0e8",
    49528,
    60189.018,
    16.1,
    16.1,
    11.0,
    30.07,
    "Winds whip bright clouds across this cold world at the edge of the planetary system. Sunlight takes over four hours to reach Neptune.",
  ),
];

// JPL Table 1: [a, e, I, L, longitude of perihelion, longitude of node] at J2000,
// followed by their rates per Julian century. Fits cover 1800–2050.
// Earth represents the Earth–Moon barycenter at this scale.
const ELEMENTS = {
  mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [
      0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689,
      -0.12534081,
    ],
  ],
  venus: [
    [
      0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718,
      76.67984255,
    ],
    [
      0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329,
      -0.27769418,
    ],
  ],
  earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [
      0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088,
      -0.29257343,
    ],
  ],
  jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [
      -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668,
      0.20469106,
    ],
  ],
  saturn: [
    [
      9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831,
      113.66242448,
    ],
    [
      -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216,
      -0.28867794,
    ],
  ],
  uranus: [
    [
      19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763,
      74.01692503,
    ],
    [
      -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281,
      0.04240589,
    ],
  ],
  neptune: [
    [
      30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227,
      131.78422574,
    ],
    [
      0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464,
      -0.00508664,
    ],
  ],
};

function orbitAt(id, date) {
  const centuries = (Number(date) - J2000_MS) / (DAY_MS * 36525);
  const [base, rate] = ELEMENTS[id];
  const [a, e, inclination, longitude, perihelion, node] = base.map(
    (n, i) => n + rate[i] * centuries,
  );
  return {
    a,
    e,
    tilt: inclination * DEG,
    node: node * DEG,
    peri: (perihelion - node) * DEG,
    mean: ((longitude - perihelion) % 360) * DEG,
  };
}

function pointOnOrbit(orbit, eccentricAnomaly) {
  const { a, e, tilt, node, peri } = orbit;
  const planeX = a * (Math.cos(eccentricAnomaly) - e);
  const planeY = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);
  const alignedX = planeX * Math.cos(peri) - planeY * Math.sin(peri);
  const alignedY = planeX * Math.sin(peri) + planeY * Math.cos(peri);
  const x =
    alignedX * Math.cos(node) - alignedY * Math.cos(tilt) * Math.sin(node);
  const y =
    alignedX * Math.sin(node) + alignedY * Math.cos(tilt) * Math.cos(node);
  const z = alignedY * Math.sin(tilt);
  return {
    x,
    y,
    z,
    r: Math.hypot(planeX, planeY),
    longitude: (Math.atan2(y, x) + TAU) % TAU,
  };
}

// Heliocentric, J2000 ecliptic axes, AU. Date object or Unix milliseconds (UTC).
// UTC substitutes for the dynamical timescale at the precision of this visualization.
export function orbitalPosition(id, date = Date.now()) {
  const orbit = orbitAt(id, date);
  let angle = orbit.mean;
  for (let step = 0; step < 8; step++) {
    const delta =
      (angle - orbit.e * Math.sin(angle) - orbit.mean) /
      (1 - orbit.e * Math.cos(angle));
    angle -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }
  return pointOnOrbit(orbit, angle);
}

export function orbitPath(id, segments = 120, date = Date.now()) {
  const orbit = orbitAt(id, date);
  const count = Math.max(4, Math.trunc(segments));
  return Array.from({ length: count + 1 }, (_, i) =>
    pointOnOrbit(orbit, (TAU * i) / count),
  );
}

// Codes identify the traditional finder pattern. A radiant can be just
// outside the corresponding formal IAU boundary. The final field links
// the parent-body association on NASA Science (AMS calendar for Ursids).
const showerOrigins = {
  QUA: ["Boo", "2003 EH1", "quadrantids"],
  LYR: ["Lyr", "C/1861 G1 Thatcher", "lyrids"],
  ETA: ["Aqr", "1P/Halley", "eta-aquarids"],
  SDA: ["Aqr", "96P/Machholz (suspected)", "delta-aquariids"],
  PER: ["Per", "109P/Swift–Tuttle", "perseids"],
  ORI: ["Ori", "1P/Halley", "orionids"],
  LEO: ["Leo", "55P/Tempel–Tuttle", "leonids"],
  GEM: ["Gem", "3200 Phaethon", "geminids"],
  URS: ["UMi", "8P/Tuttle", null],
};

function shower(
  name,
  code,
  radiant,
  month,
  day,
  start,
  end,
  ra,
  dec,
  speedKmS,
  zhr,
) {
  const [pattern, parentBody, nasaPage] = showerOrigins[code];
  return {
    pattern, parentBody, nasaPage,
    name,
    code,
    id: code.toLowerCase(),
    radiant,
    month,
    day,
    start,
    end,
    ra,
    dec,
    speedKmS,
    zhr,
  };
}

// The AMS 2026 list supplies representative annual windows and approximate peak dates.
// Coordinates are degrees at maximum. ZHR is an ideal zenithal hourly rate.
export const METEOR_SHOWERS = [
  shower(
    "Quadrantids",
    "QUA",
    "Boötes",
    1,
    3,
    [12, 26],
    [1, 16],
    230,
    49.7,
    40.4,
    120,
  ),
  shower("Lyrids", "LYR", "Lyra", 4, 22, [4, 17], [4, 26], 272, 33.3, 46.6, 18),
  shower(
    "Eta Aquariids",
    "ETA",
    "Aquarius",
    5,
    5,
    [4, 15],
    [5, 27],
    337,
    -1.4,
    65.4,
    60,
  ),
  shower(
    "Southern Delta Aquariids",
    "SDA",
    "Aquarius",
    7,
    30,
    [7, 19],
    [8, 13],
    340,
    -16.4,
    40.4,
    25,
  ),
  shower(
    "Perseids",
    "PER",
    "Perseus",
    8,
    13,
    [7, 17],
    [8, 29],
    49.25,
    58.1,
    58.8,
    100,
  ),
  shower(
    "Orionids",
    "ORI",
    "Orion",
    10,
    23,
    [10, 2],
    [11, 12],
    96.25,
    15.8,
    65.5,
    20,
  ),
  shower(
    "Leonids",
    "LEO",
    "Leo",
    11,
    18,
    [10, 28],
    [12, 7],
    154,
    21.8,
    69.7,
    15,
  ),
  shower(
    "Geminids",
    "GEM",
    "Gemini",
    12,
    14,
    [12, 1],
    [12, 21],
    113.25,
    32.4,
    33.8,
    120,
  ),
  shower(
    "Ursids",
    "URS",
    "Ursa Minor",
    12,
    22,
    [12, 13],
    [12, 24],
    219.5,
    75.3,
    33.1,
    10,
  ),
];

// Activity windows and UTC peak days from IMO 2027, Table 5, p.25.
// Keep the annual AMS finder coordinates and speeds independent of dates.
// https://www.imo.net/files/data/calendar/cal2027.pdf#page=25
const dates2027 = {
  QUA: [[12,28],[1,12],4], LYR: [[4,14],[4,30],23], ETA: [[4,19],[5,28],6],
  SDA: [[7,12],[8,23],31], PER: [[7,17],[8,24],13], ORI: [[10,2],[11,7],22],
  LEO: [[11,6],[11,30],18], GEM: [[12,4],[12,20],14], URS: [[12,17],[12,26],23],
};
const calendar2027 = METEOR_SHOWERS.map(s => {
  const [start,end,day] = dates2027[s.code];
  return {...s,start,end,day,peakYear:2027};
});
// Quadrantids start in December of the year BEFORE the January peak.
// Reuse the same objects for season checks and a currently open shower.
const december2026 = METEOR_SHOWERS.map((s,i)=>s.code==="QUA" ? calendar2027[i] : s);
const december2027 = calendar2027.map((s,i)=>s.code==="QUA" ? METEOR_SHOWERS[i] : s);
export function showerCalendar(date) {
  const utc = new Date(date), year = utc.getUTCFullYear();
  if (utc.getUTCMonth()===11) {
    if (year===2026) return december2026;
    if (year===2027) return december2027;
  }
  return year===2027 ? calendar2027 : METEOR_SHOWERS;
}

export function activeShowers(date = Date.now()) {
  const utc = new Date(date);
  const monthDay = (utc.getUTCMonth() + 1) * 100 + utc.getUTCDate();
  return showerCalendar(utc).filter(({ start, end }) => {
    const first = start[0] * 100 + start[1],
      last = end[0] * 100 + end[1];
    return first <= last
      ? monthDay >= first && monthDay <= last
      : monthDay >= first || monthDay <= last;
  });
}

// Periods, semimajor axes, radii and transit midpoints come from the
// NASA Exoplanet Archive Planetary Systems Composite Parameters table.
// Illustration colors are artistic. Circular, coplanar reconstructions use
// a common line of sight, neglect transit-timing variations and light-time corrections.
function exoplanet(
  system,
  letter,
  periodDays,
  distanceAU,
  radiusEarth,
  transitJD,
  color,
) {
  return {
    id: system.toLowerCase() + "-" + letter,
    name: system + " " + letter,
    letter,
    periodDays,
    distanceAU,
    radiusEarth,
    transitJD,
    color,
    diameterKm: Math.round(12742 * radiusEarth),
    source:
      "https://science.nasa.gov/exoplanet-catalog/" +
      system.toLowerCase() +
      "-" +
      letter +
      "/",
  };
}

// Kepler's third law for a negligible planet mass. The stellar mass is in
// solar units. GM_sun (m³/s²) and au (m) from https://ssd.jpl.nasa.gov/astro_par.html
export function twoBodyAxisAU(starMass, periodDays) {
  const seconds = periodDays * 86400;
  return Math.cbrt(1.3271244e20 * starMass * (seconds / TAU) ** 2) / 149597870700;
}

// The archived (a, P) pairs imply widely differing masses within these
// three systems. Keep their original axes alongside a common-mass model.
// Only model the audited cases. See SCI-01 in research/audit/exoplanets.md.
function reconcileOrbits(system) {
  if (!["kepler-186", "kepler-32", "kepler-90"].includes(system.id)) return system;
  return {
    ...system,
    planets: system.planets.map((p) => ({
      ...p,
      catalogDistanceAU: p.distanceAU,
      distanceAU: twoBodyAxisAU(system.mass, p.periodDays),
    })),
  };
}

export const EXOPLANET_SYSTEMS = [
  {
    id: "trappist-1",
    radius: 0.1192,
    temp: 2566,
    mass: 0.0898,
    name: "TRAPPIST-1",
    distanceLy: 40.5,
    starType: "Ultracool red dwarf",
    color: "#e8a279",
    description:
      "Seven rocky worlds crowd around a cool red star. Even the outermost completes its year in less than nineteen Earth days.",
    source: "https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1",
    planets: [
      exoplanet(
        "TRAPPIST-1",
        "b",
        1.510826,
        0.01154,
        1.116,
        2457322.514193,
        "#d97c5c",
      ),
      exoplanet(
        "TRAPPIST-1",
        "c",
        2.421937,
        0.0158,
        1.097,
        2457282.811387,
        "#c9a178",
      ),
      exoplanet(
        "TRAPPIST-1",
        "d",
        4.049219,
        0.02227,
        0.788,
        2457670.146301,
        "#b59588",
      ),
      exoplanet(
        "TRAPPIST-1",
        "e",
        6.101013,
        0.02925,
        0.92,
        2457660.367662,
        "#9cb2bd",
      ),
      exoplanet(
        "TRAPPIST-1",
        "f",
        9.20754,
        0.03849,
        1.045,
        2457671.37373,
        "#8eaeb8",
      ),
      exoplanet(
        "TRAPPIST-1",
        "g",
        12.352446,
        0.04683,
        1.129,
        2457665.362844,
        "#a2bdd6",
      ),
      exoplanet(
        "TRAPPIST-1",
        "h",
        18.772866,
        0.06189,
        0.755,
        2457662.574149,
        "#b3b9ce",
      ),
    ],
  },
  {
    id: "kepler-186",
    radius: 0.472,
    temp: 3788,
    mass: 0.478,
    name: "Kepler-186",
    distanceLy: 579.2,
    starType: "Red dwarf",
    color: "#eab797",
    description:
      "Four close-in planets and a more distant fifth cross the face of this red dwarf as seen from Earth. Those crossings let Kepler measure the rhythm of each orbit.",
    source: "https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-186",
    planets: [
      exoplanet(
        "Kepler-186",
        "b",
        3.8867907,
        0.0343,
        1.07,
        2454966.3304,
        "#df9c70",
      ),
      exoplanet(
        "Kepler-186",
        "c",
        7.267302,
        0.0451,
        1.25,
        2455007.3142,
        "#bc9690",
      ),
      exoplanet(
        "Kepler-186",
        "d",
        13.342996,
        0.0781,
        1.4,
        2455009.9045,
        "#d8c09c",
      ),
      exoplanet(
        "Kepler-186",
        "e",
        22.407704,
        0.11,
        1.27,
        2454986.8006,
        "#a5b7ba",
      ),
      exoplanet(
        "Kepler-186",
        "f",
        129.9441,
        0.432,
        1.17,
        2455789.494,
        "#99b3ce",
      ),
    ],
  },
  ...moreSystems,
].map(reconcileOrbits);

export function exoplanetPosition(body, date = Date.now()) {
  const julianDate = Number(date) / DAY_MS + 2440587.5;
  const cycles = (julianDate - body.transitJD) / body.periodDays;
  const longitude = (((cycles % 1) + 1) % 1) * TAU;
  return {
    x: body.distanceAU * Math.cos(longitude),
    y: body.distanceAU * Math.sin(longitude),
    z: 0,
    r: body.distanceAU,
    longitude,
  };
}
