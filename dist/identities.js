import chart from "./bright-stars.js";
import { EXOPLANET_SYSTEMS } from "./astronomy.js";
import { systemPose } from "./orbit-camera.js";
import { sampleOrbits, projectOrbits } from "./deep-projection.js";
// Pair each system with a primary source and a question the orbits can answer.
// Planet comparisons use the same NASA Archive snapshot as the orbit renderer.
// Radius ratios give relative widths. Their squares give the relative depth
// of two central transits across the same uniform disk.
const profiles = {
  sol: {
    tag: "Rocky worlds and outer giants",
    intro:
      "Follow the rocky planets out to Mars. Across the main asteroid belt, Jupiter marks the start of the giant planets.",
    source: [
      "NASA · Main asteroid belt",
      "https://science.nasa.gov/solar-system/asteroids/facts/",
    ],
  },
  "trappist-1": {
    tag: "Seven rocky worlds",
    intro:
      "All seven planets would fit inside Mercury’s orbit. Watch how many times b crosses this tiny red star during one year on h.",
    source: [
      "NASA · The TRAPPIST-1 system",
      "https://science.nasa.gov/exoplanets/trappist1/",
    ],
    planets: {
      b: "The innermost planet makes about twelve trips around its star while h makes one. From here the star would look ten times as wide as our Sun does from Earth.",
      c: "Nearly the size of b, this planet orbits farther out. It receives just over half as much starlight per square metre as b.",
      d: "Smaller than its neighbors c and e, this planet crosses the star about 90 times in one Earth year. Look for the shallower dip in its transit.",
      e: "Compare this world with d. Their timing nearly repeats after two orbits of e and three of d.",
      f: "Just a little wider than Earth, f circles a much smaller star. Its silhouette can cover about 0.64% of the stellar disk.",
      g: "The widest of these seven planets lies one orbit in from the edge. Its transit is deeper than that of its smaller neighbor h.",
      h: "At the far end of this compact family, h receives only about 3.5% as much starlight per square metre as b.",
    },
  },
  "kepler-186": {
    tag: "A distant fifth planet",
    intro:
      "The first four planets circle this red dwarf in less than 23 days each. Across a wide gap, Kepler-186 f takes 130 days.",
    source: [
      "NASA · Kepler-186 f",
      "https://science.nasa.gov/exoplanet-catalog/kepler-186-f/",
    ],
    planets: {
      b: "The closest planet is barely wider than Earth. A year here passes in less than four Earth days.",
      c: "Compare c with e. They have nearly identical radii, but c makes just over three circuits for each one by e.",
      d: "The largest planet in this system sits in the middle. It covers about 70% more of the star’s disk than b does in a central transit.",
      e: "This orbit marks the outer edge of the close group. The gap between the orbits of e and f is nearly three times the distance from e to the star.",
      f: "The fifth world takes nearly six times as long as e to circle the star. It is about 17% wider than Earth.",
    },
  },
  "toi-700": {
    tag: "Two Earth-size outer planets",
    intro:
      "TESS found planet e between c and d on a second look. Both e and d orbit where liquid water could persist given the right atmosphere.",
    source: [
      "NASA · TESS discovers TOI 700 e",
      "https://www.nasa.gov/universe/exoplanets/nasas-tess-discovers-planetary-systems-second-earth-size-world/",
    ],
    planets: {
      b: "This inner world is nearly Earth’s size. Its sun would span roughly six times the width of the Sun in Earth’s sky.",
      c: "The largest silhouette in this system belongs to the second planet. It covers nearly eight times as much of the star’s disk as e.",
      e: "The fourth planet discovered here takes third place in orbital order. Its faint transit emerged after TESS collected an extra year of data.",
      d: "The outermost of the four planets takes about 37 days per orbit. Its neighbor e makes nearly four circuits for every three by d.",
    },
  },
  "hd-110067": {
    tag: "Six planets in resonance",
    intro:
      "Six planets keep time through their mutual gravity. When the outer planet finishes one orbit, the innermost has made almost exactly six.",
    source: [
      "ESA · Cheops and orbital resonance",
      "https://www.esa.int/ESA_Multimedia/Images/2023/11/Cheops_unlocks_family_of_six_exoplanets_in_harmonic_rhythm",
    ],
    planets: {
      b: "Start the count here. Three trips by the innermost planet take about as long as two by c.",
      c: "Planet c links its two neighbors. In about 41 days, b makes four and a half orbits, c makes three and d makes two.",
      d: "The third planet makes the deepest modeled transit in this chain. Its silhouette covers more than twice the area of e’s.",
      e: "The smallest planet marks a change in rhythm. Four trips by e take about as long as six by d and three by f.",
      f: "Compare f and g in the transit model. Their sizes almost match, but f crosses the star four times for every three crossings by g.",
      g: "At the slow end of the chain, one circuit lasts nearly 55 days. The inner planet b needs only a little over nine.",
    },
  },
  "kepler-444": {
    tag: "Five worlds smaller than Earth",
    intro:
      "Vibrations in this star suggest an age of about 11 billion years. Its five small planets show how early such worlds could form.",
    source: [
      "Campante et al. · Dating Kepler-444",
      "https://arxiv.org/abs/1501.06227",
    ],
    planets: {
      b: "The smallest member of this ancient system is only about 40% as wide as Earth. Its transit blocks roughly 24 parts per million of the starlight in the model.",
      c: "Half Earth’s width, this planet completes about 80 orbits per Earth year. Its closest neighbor b makes more than a hundred.",
      d: "This middle planet is close to Mars in size. Five circuits take about as long as four by its neighbor e.",
      e: "Its diameter differs from d’s by only about 200 km in the catalog. Their nearly matching silhouettes produce similar dips in starlight.",
      f: "Even the largest of the five is smaller than Earth. Its orbit spans just over one fifth of Mercury’s distance from the Sun.",
    },
  },
  "kepler-102": {
    tag: "A super-Earth and a sub-Neptune",
    intro:
      "Compare d and e in the middle of this compact system. The larger planet e covers more than three times as much of the star during a central transit.",
    source: [
      "Brinkman et al. · Kepler-102 d and e",
      "https://arxiv.org/abs/2211.05196",
    ],
    planets: {
      b: "The shortest year and smallest silhouette go together here. In the model, b blocks only about 34 millionths of the star’s light.",
      c: "Planet c sits just outside b. Three trips around the star take almost exactly as long as four by b.",
      d: "This super-Earth is just over twice as wide as its inner neighbor c. The outer neighbor e nearly doubles the width again.",
      e: "The largest of the five is second from the outside. Astronomers measured its mass by tracing the small shifts in its star’s motion.",
      f: "Beyond the much larger planet e, the planetary sizes drop back below Earth’s. The outermost orbit still takes less than a month.",
    },
  },
  "k2-138": {
    tag: "A citizen science discovery",
    intro:
      "Citizen scientists spotted five planets whose neighboring orbits nearly repeat in a three-to-two rhythm. Spitzer helped confirm a sixth across a wide gap.",
    source: [
      "Hardegree-Ullman et al. · Spitzer finds a sixth planet",
      "https://arxiv.org/abs/2102.08978",
    ],
    planets: {
      b: "The fastest planet here makes about 155 trips around the star each Earth year. Its outer neighbor c makes about 103.",
      c: "Count the orbits over eleven Earth days. Planet c makes just over three trips while d makes about two.",
      d: "This planet and c differ in radius by less than 5%. Look for the larger jump in size between d and e.",
      e: "The widest world here lies in the middle of the chain. Its central transit covers about five times as much of the star as b’s.",
      f: "This is the last planet in the tight inner group. The next known orbit takes more than three times as long.",
      g: "Spitzer helped confirm this distant sixth planet. A crossing by g looks much like one by f, but the interval between crossings stretches to nearly 42 days.",
    },
  },
  "kepler-62": {
    tag: "Two temperate candidates",
    intro:
      "Three planets orbit close to the star. Kepler-62 e and f lie much farther out, where an atmosphere could allow liquid water.",
    source: [
      "NASA · Comparing Kepler-62 with the Solar System",
      "https://science.nasa.gov/photojournal/kepler-62-and-the-solar-system/",
    ],
    planets: {
      b: "The first planet in this system makes about 64 circuits per Earth year. That is more than twice the pace of c.",
      c: "This Mars-size planet sits between two larger worlds. Compare the narrow dip it makes with the much deeper transit of d.",
      d: "The largest planet in this system circles the star nearly seven times while its neighbor e goes around once.",
      e: "The first of the outer pair makes nearly three circuits each Earth year. At its orbit, the star would look half again as wide as our Sun does from Earth.",
      f: "The outermost planet’s orbit is similar in size to Venus’s. The cooler, smaller star delivers much less energy at that distance than the Sun does.",
    },
  },
  "kepler-32": {
    tag: "A year under 18 hours",
    intro:
      "All five worlds orbit within about a third of Mercury’s distance from the Sun. The closest, Kepler-32 f, finishes a circuit in under 18 hours.",
    source: [
      "Swift et al. · The compact Kepler-32 system",
      "https://arxiv.org/abs/1301.0023",
    ],
    planets: {
      f: "This planet lies just over five stellar radii from the star’s center. It makes nearly 500 trips around that red dwarf each Earth year.",
      e: "One year here lasts nearly four years on f. In the other direction, b needs just over twice as long as e for an orbit.",
      b: "This is the third planet out. One orbit takes about twice as long as e’s, and three take about as long as two by c.",
      c: "About twice as wide as Earth, c is slightly smaller than both of its immediate neighbors. An orbit takes less than nine days.",
      d: "The largest and outermost planet here still makes about sixteen trips around its red dwarf each Earth year.",
    },
  },
  "kepler-18": {
    tag: "Two low-density planets",
    intro:
      "The two outer planets tug on each other. Kepler saw their transits arrive early and late as c made nearly two circuits for each one by d.",
    source: [
      "Cochran et al. · Timing Kepler-18’s transits",
      "https://arxiv.org/abs/1110.0820",
    ],
    planets: {
      b: "Twice as wide as Earth, b is still the smallest of the three. The next planet, c, covers more than seven times the area on the star.",
      c: "The inner member of the low-density pair crosses the star roughly every 7.6 days. Gravitational pulls from d shift the timing.",
      d: "This world has nearly seven times Earth’s radius. Compare the large transit it produces with the much smaller dip from b.",
    },
  },
  "kepler-11": {
    tag: "Five orbits inside Mercury’s",
    intro:
      "Five of these six orbits would fit inside Mercury’s path. Tiny shifts in transit times revealed how the inner planets pull on one another.",
    source: [
      "Lissauer et al. · Six planets around Kepler-11",
      "https://arxiv.org/abs/1102.0291",
    ],
    planets: {
      b: "The first two orbits differ in size by only 0.016 AU. The smaller planet b makes about five circuits while c makes four.",
      c: "At its orbital distance, Kepler-11 would look about ten times as wide as the Sun in Earth’s sky. This is the second planet out.",
      d: "Compare d with c. They differ in width by less than 10%, yet d takes nearly ten extra days to circle the star.",
      e: "The deepest transit comes from this fourth world. Over one 32-day orbit, the innermost planet b circles the star about three times.",
      f: "The last of the five tight inner orbits lies a quarter of an Earth–Sun distance from the star. Planet f is smaller than either neighbor.",
      g: "A wide gap separates g from the inner cluster. This is the only one of the six with a larger orbit than Mercury’s.",
    },
  },
  "kepler-90": {
    tag: "An eighth planet found with AI",
    intro:
      "Eight planets fit within Earth’s distance from the Sun. A neural network helped spot the faint signal of i, third in line from the star.",
    source: [
      "NASA · Finding Kepler-90 i in Kepler data",
      "https://www.nasa.gov/news-release/artificial-intelligence-nasa-data-used-to-discover-eighth-planet-circling-distant-star/",
    ],
    planets: {
      b: "The innermost planet takes almost exactly one Earth week per orbit. The outermost takes more than 47 times as long.",
      c: "The smallest of these eight worlds also has the shallowest modeled transit. Five orbits of b take about as long as four of c.",
      i: "Astronomers used machine learning to spot this subtle transit in Kepler data. A year on i lasts just over two Earth weeks.",
      d: "The trip from i to d crosses a broad gap. Here the planets more than double in size and the year stretches to nearly 60 days.",
      e: "The middle member of a trio of similar-size planets completes almost four orbits each Earth year. Compare its silhouette with d and f.",
      f: "The last of the midsize trio, f is nearly the same width as d. Yet a year here lasts more than twice as long.",
      g: "The first of two giants covers about seven times as much of the star as its inner neighbor f in the transit model.",
      h: "This Jupiter-size world is the widest of the eight. Its orbit is a little smaller than Earth’s and its year is about a month shorter.",
    },
  },
  "kepler-33": {
    tag: "Five transits, one broad star",
    intro:
      "Five planets cross a star nearly twice the Sun’s width. The largest planet, d, sits in the middle of the lineup.",
    source: [
      "Sikora et al. · Sizes and masses in Kepler-33",
      "https://arxiv.org/abs/2211.00703",
    ],
    planets: {
      b: "From this inner orbit, the star would look about 27 times as wide as our Sun does from Earth. One circuit takes less than six days.",
      c: "The second planet here is wider than three Earths. Planet b completes more than two circuits while c makes one.",
      d: "Its silhouette is almost ten times the area of b’s. Compare this central planet’s transit with those of its four smaller neighbors.",
      e: "Between two larger neighbors, e takes about a month per orbit. Its star would look more than eight times as wide as the Sun in Earth’s sky.",
      f: "The outermost world has more than four times Earth’s radius. During its 41-day year, b makes just over seven orbits.",
    },
  },
  "kepler-223": {
    tag: "A four-planet resonance",
    intro:
      "The orbital periods rise in a ratio close to 3, 4, 6 and 8. In about 59 days the planets complete eight, six, four and three orbits respectively.",
    source: [
      "Mills et al. · A resonant chain of four planets",
      "https://arxiv.org/abs/1612.07376",
    ],
    planets: {
      b: "The smallest member sets the fastest pace. For every four trips by b, c makes nearly three.",
      c: "Compare the two sides of this orbit. Planet b makes about four trips in the time c makes three and d makes two.",
      d: "The third planet produces the largest transit. Its year is almost exactly twice the length of b’s.",
      e: "This is the slow end of the four-planet chain. Over three circuits by e, the innermost planet b makes about eight.",
    },
  },
};

const hosts = new Map(EXOPLANET_SYSTEMS.map((s) => [s.id, s]));
const planetHosts = new Map(
  EXOPLANET_SYSTEMS.flatMap((s) => s.planets.map((p) => [p.id, s])),
);
export function systemTag(system) {
  return profiles[system.id]?.tag ?? system.starType;
}
export function systemIntro(system) {
  return profiles[system.id]?.intro ?? system.description;
}
export function systemSource(system) {
  return (
    profiles[system.id]?.source ?? ["NASA Exoplanet Archive", system.source]
  );
}
export function planetIntro(body) {
  return (
    profiles[planetHosts.get(body.id)?.id]?.planets?.[body.letter] ??
    body.description
  );
}

// Effective temperature and radius come from the same NASA Exoplanet Archive
// snapshot as the orbits. See IAU 2015 Resolution B3 for the 5772 K nominal Sun.
// For compact systems without a temperature column, use the published values:
// https://exoplanetarchive.ipac.caltech.edu/overview/K00571.01
// https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1
const temperatures = { sol: 5772, "kepler-186": 3881, "trappist-1": 2566 };
const clamp = (x) => Math.max(0, Math.min(1, x));
const hex = (rgb) =>
  "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const channels = (color) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
function blend(a, b, k) {
  const right = channels(b);
  return hex(channels(a).map((v, i) => v + (right[i] - v) * k));
}

// A continuous illustrative palette. Neither this color nor the strength of
// the animated halo is a photometric measurement of a star.
const styleCache = new WeakMap();
export function hostStyle(system) {
  if (styleCache.has(system)) return styleCache.get(system);
  const temp = system.temp ?? temperatures[system.id] ?? 5772;
  const radius = system.radius ?? 1;
  const color =
    temp < 3900
      ? blend("#ff7345", "#ffc184", clamp((temp - 2400) / 1500))
      : temp < 5500
        ? blend("#ffc184", "#ffe0ad", (temp - 3900) / 1600)
        : blend("#ffe0ad", "#fff7ed", clamp((temp - 5500) / 610));
  const style = {
    color,
    radius,
    temp,
    flare: clamp(0.23 + 0.28 * radius + 0.45 * clamp((4000 - temp) / 1400)),
  };
  styleCache.set(system, style);
  return style;
}

// Flux relative to Earth at the semimajor axis, using the Stefan–Boltzmann
// luminosity and inverse square dilution. This estimates the light arriving at
// the orbit independently of the planet's unknown albedo or atmosphere.
export function incidentFlux(body) {
  const host = planetHosts.get(body.id);
  const { radius, temp } = hostStyle(host || { id: "sol" });
  return (radius / body.distanceAU) ** 2 * (temp / 5772) ** 4;
}
const paletteCache = new WeakMap();
export function paletteColor(body) {
  if (!body.letter) return body.color;
  if (paletteCache.has(body)) return paletteCache.get(body);
  const warmth = Math.log2(incidentFlux(body));
  const color = blend(
    body.color,
    warmth > 0 ? "#f99857" : "#aed4ef",
    0.42 * clamp(Math.abs(warmth) / 8),
  );
  paletteCache.set(body, color);
  return color;
}

// For stars without a longer individual profile, give an observing comparison
// based on HYG v4.0. The angle is on the J2000 sky, not a physical separation.
const rad = Math.PI / 180;
function separation(a, b) {
  const dy = (a[8] - b[8]) * rad,
    dx = (a[7] - b[7]) * 15 * rad;
  const h =
    Math.sin(dy / 2) ** 2 +
    Math.cos(a[8] * rad) * Math.cos(b[8] * rad) * Math.sin(dx / 2) ** 2;
  return (2 * Math.asin(Math.sqrt(clamp(h)))) / rad;
}
// IAU constellation abbreviations in the HYG subset.
// https://www.iau.org/IAU/Astronomy-FAQs/Constellations.aspx
const constellation = {
  And: "Andromeda",
  Aql: "Aquila",
  Ari: "Aries",
  Aur: "Auriga",
  Boo: "Boötes",
  CMa: "Canis Major",
  CMi: "Canis Minor",
  Car: "Carina",
  Cas: "Cassiopeia",
  Cen: "Centaurus",
  Cep: "Cepheus",
  Cet: "Cetus",
  Col: "Columba",
  CrB: "Corona Borealis",
  Cru: "Crux",
  Crv: "Corvus",
  Cyg: "Cygnus",
  Dra: "Draco",
  Eri: "Eridanus",
  Gem: "Gemini",
  Gru: "Grus",
  Hya: "Hydra",
  Leo: "Leo",
  Lep: "Lepus",
  Lib: "Libra",
  Lyr: "Lyra",
  Oph: "Ophiuchus",
  Ori: "Orion",
  Pav: "Pavo",
  Peg: "Pegasus",
  Per: "Perseus",
  Phe: "Phoenix",
  PsA: "Piscis Austrinus",
  Pup: "Puppis",
  Sco: "Scorpius",
  Ser: "Serpens",
  Sgr: "Sagittarius",
  Tau: "Taurus",
  TrA: "Triangulum Australe",
  UMa: "Ursa Major",
  UMi: "Ursa Minor",
  Vel: "Vela",
  Vir: "Virgo",
};

export function starIntro(n) {
  const rotation = rapidRotators[n.id];
  if (rotation) {
    if (n.id === "vega")
      return "We see this fast rotator almost pole-on. Tilt Vega to see its wider equator and the dust disk observed by Hubble and Webb.";
    const excess = Math.round((1 / rotation.ratio - 1) * 100);
    const description = {
      achernar: "Its bright poles swing into view as you tilt the star.",
      altair: "Compare the cooler equator with the bright polar regions.",
      regulus:
        "Turn the star to see how its flattened outline looks almost circular from above a pole.",
    };
    return (
      n.name +
      " spins so fast that its equator is about " +
      excess +
      "% wider than its pole-to-pole diameter. " +
      description[n.id]
    );
  }
  const host = hosts.get(n.parent);
  if (host) {
    const { temp, radius } = hostStyle(host);
    const widest = host.planets.reduce((a, b) =>
      a.radiusEarth > b.radiusEarth ? a : b,
    );
    const dip = ((widest.radiusEarth * 6371) / (radius * 695700)) ** 2 * 100;
    return (
      "At " +
      temp.toLocaleString("en-US") +
      " K, this star is about " +
      Number((100 * radius).toFixed(1)) +
      "% as wide as the Sun. The largest planet here, " +
      widest.name +
      ", can cover about " +
      Number(dip.toPrecision(2)) +
      "% of its disk."
    );
  }
  const s = chart.find((row) => row[1] === n.hip);
  if (!s) return n.description;
  let nearest,
    distance = 181;
  for (const row of chart) {
    if (row === s) continue;
    const d = separation(s, row);
    if (d < distance) {
      distance = d;
      nearest = row;
    }
  }
  const angle =
    distance < 0.1
      ? Math.round(distance * 3600) + " arcseconds"
      : distance.toFixed(1) + "°";
  const con = constellation[s[2]] ?? s[2],
    center = n.name;
  const neighbor = nearest[0];
  const lat = Math.abs(s[8]),
    pole = s[8] < 0 ? "south" : "north";
  const description = `${center} in ${con} appears ${angle} from ${neighbor} on the J2000 chart.`;
  // The apparent distance to the celestial pole gives the latitude beyond
  // which the star is always above a level geometric horizon.
  if (lat > 52 && distance > 1) {
    const limit = Math.ceil(90 - lat);
    return `${center} in ${con} lies ${(90 - lat).toFixed(1)}° from the ${pole} celestial pole. At latitudes beyond ${limit}° ${pole}, it stays above a level horizon all day and night.`;
  }
  if (lat < 7)
    return `Look for ${center} in ${con}, ${lat.toFixed(1)}° ${pole} of the celestial equator. From Earth’s equator it passes nearly overhead.`;
  if (distance >= 1 && Math.abs(s[6] - nearest[6]) > 0.9) {
    const [red, blue] =
      s[6] > nearest[6] ? [center, neighbor] : [neighbor, center];
    return `${description} Their measured colors differ sharply, with ${red} much redder than ${blue}.`;
  }
  if (distance > 1 && Math.max(s[4] / nearest[4], nearest[4] / s[4]) > 4) {
    const [far, near] = s[4] > nearest[4] ? [s, nearest] : [nearest, s];
    return `${description} In space, ${far[0]} is about ${Number((far[4] / near[4]).toPrecision(2))} times as far from us as ${near[0]}.`;
  }
  // Pogson magnitude scale. Five magnitudes correspond to a factor of 100.
  const brightness = 10 ** (0.4 * Math.abs(nearest[5] - s[5]));
  if (brightness < 1.15)
    return `${description} They look almost equally bright despite lying ${s[4]} and ${nearest[4]} light-years from Earth, respectively.`;
  const ratio = Number(brightness.toPrecision(2));
  const [brighter, fainter] =
    s[5] < nearest[5] ? [center, neighbor] : [neighbor, center];
  return `${description} ${brighter} appears about ${ratio} times as bright as ${fainter} in visible light.`;
}

// Cached, deterministic spherical markings for the small host in both maps.
// Larger, full-page stars use the stellar photosphere shader.
const hostCache = new WeakMap();
const tau = 2 * Math.PI;
function markings(system) {
  const style = hostStyle(system);
  const phase = style.temp * 0.023 + style.radius * 31;
  const cells = Array.from({ length: 84 }, (_, i) => {
    const v = (i + 0.5) / 42 - 1;
    const lon = phase + i * 2.399963;
    return {
      v,
      w: Math.sqrt(1 - v * v),
      lon,
      size: 0.036 + 0.028 * Math.sin(3.24 * i + phase),
      dark: i % 13 === 0,
    };
  });
  const result = { ...style, cells };
  hostCache.set(system, result);
  return result;
}
export function drawHost(c, system, x, y, r, t = 0, pose = {}) {
  if (!(r > 0)) return;
  const { color, temp, flare, cells } =
    hostCache.get(system) ?? markings(system);
  c.save();
  c.translate(x, y);
  c.rotate(-(pose.roll || 0));
  c.scale(r, r);
  const glow = c.createRadialGradient(0, 0, 0.7, 0, 0, 3 + flare);
  for (const [pos, opacity] of [
    [0, "dd"],
    [0.13, "66"],
    [0.36, "25"],
    [1, "00"],
  ])
    glow.addColorStop(pos, color + opacity);
  c.fillStyle = glow;
  c.fillRect(-4, -4, 8, 8);
  const disk = c.createRadialGradient(0, 0, 0.08, 0, 0, 1);
  disk.addColorStop(0, blend(color, "#ffffff", temp / 11000));
  disk.addColorStop(0.72, color);
  disk.addColorStop(1, blend(color, "#b75228", 0.47));
  c.fillStyle = disk;
  c.beginPath();
  c.arc(0, 0, 1, 0, tau);
  c.fill();
  c.clip();
  if (r > 5) {
    const angle = pose.lat || 0,
      u = Math.sin(angle),
      v = Math.cos(angle);
    const spin = (pose.yaw || 0) + t * 0.042;
    for (const cell of cells) {
      const a = cell.lon - spin,
        z = cell.w * Math.cos(a),
        depth = cell.v * u + z * v;
      if (depth <= 0) continue;
      const px = cell.w * Math.sin(a),
        py = z * u - cell.v * v;
      c.fillStyle = cell.dark ? "#6225037a" : "#fff8d273";
      c.beginPath();
      c.ellipse(
        px,
        py,
        cell.size * depth,
        cell.size,
        Math.atan2(py, px),
        0,
        tau,
      );
      c.fill();
    }
  }
  c.restore();
}

const rounded = (n) => Number(n.toFixed(1));
export function systemArt(system, epoch = Date.now()) {
  const pose = systemPose(system);
  const r = Math.min(
    97,
    46 / Math.hypot(Math.sin(pose.lat), Math.sin(pose.roll)),
  );
  const tracks = projectOrbits(
    system,
    pose,
    { x: 110, y: 52, r },
    sampleOrbits(system, epoch, 52),
  );
  const { color, radius } = hostStyle(system);
  const starRadius = 3.8 + 3.2 * Math.sqrt(radius);
  const gradient = "host-" + system.id;
  const planets = [];
  const orbits = tracks.map(({ x, y, depth, path }, index) => {
    const body = system.planets[index];
    const points = path.map((p) => rounded(p.x) + "," + rounded(p.y));
    const size = rounded(1.6 + 1.55 * Math.sqrt(body.diameterKm / 12742));
    const ring =
      body.id === "saturn"
        ? '<ellipse rx="' +
          rounded(size * 1.95) +
          '" ry="' +
          rounded(size * 0.36) +
          '" transform="rotate(-19)" stroke="#edcb94" stroke-width="1.4" fill="none"/>'
        : "";
    planets.push({
      depth,
      svg:
        '<g transform="translate(' +
        rounded(x) +
        " " +
        rounded(y) +
        ')"><circle r="' +
        size +
        '" fill="' +
        paletteColor(body) +
        '"/><circle r="' +
        size +
        '" fill="url(#shade-' +
        gradient +
        ')"/>' +
        ring +
        "</g>",
    });
    return '<polygon points="' + points.join(" ") + '"/>';
  });
  const rr = rounded(5 * starRadius);
  planets.push({
    depth: 0,
    svg:
      '<circle cx="110" cy="52" r="' + rr + '" fill="url(#' + gradient + ')"/>',
  });
  return (
    '<svg class="mini-scene" viewBox="0 0 220 104" aria-hidden="true"><defs>' +
    '<radialGradient id="' +
    gradient +
    '"><stop stop-color="#fff8e4"/><stop offset=".18" stop-color="' +
    color +
    '"/><stop offset=".21" stop-color="' +
    color +
    '" stop-opacity=".56"/><stop offset="1" stop-color="' +
    color +
    '" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="shade-' +
    gradient +
    '" cx=".24" cy=".22" r=".82"><stop stop-color="#fff" stop-opacity=".45"/><stop offset=".54" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#020611" stop-opacity=".88"/></radialGradient></defs>' +
    '<g stroke="#c2cfde" stroke-opacity=".43" stroke-width=".92" fill="none">' +
    orbits.join("") +
    "</g>" +
    planets
      .sort((a, b) => a.depth - b.depth)
      .map((p) => p.svg)
      .join("") +
    "</svg>"
  );
}

// Fast rotators whose equatorial and polar radii have both been resolved.
// The polar/equatorial ratios come from interferometric fits. Use one fit
// per star, rather than mixing equatorial and polar radii from different models.
const rapidRotators = {
  vega: {
    ratio: 2.42 / 2.73,
    source: [
      "Takeda · Vega, Table 1 (Monnier et al. 2012 fit)",
      "https://arxiv.org/pdf/2105.05109#page=2",
    ],
  },
  altair: {
    ratio: 1.634 / 2.029,
    source: [
      "Monnier et al. · Altair, Table 1",
      "https://arxiv.org/pdf/0706.0867#page=11",
    ],
  },
  achernar: {
    ratio: 6.78 / 9.16,
    source: [
      "Domiciano de Souza et al. · Achernar",
      "https://www.aanda.org/articles/aa/pdf/2014/09/aa24144-14.pdf#page=9",
    ],
  },
  regulus: {
    ratio: 1 / 1.32,
    source: [
      "McAlister et al. · Regulus",
      "https://arxiv.org/abs/astro-ph/0501261",
    ],
  },
};
export function stellarReferences(star) {
  const record = rapidRotators[star.id];
  return record ? [record.source] : [];
}
export function polarRatio(star) {
  return rapidRotators[star.id]?.ratio ?? 1;
}
