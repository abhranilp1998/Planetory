import { hipparcos } from "./hipparcos-flags.js";
import { skyPairs, radiusPairs } from "./stellar-companions.js";
import measurements from "./measured-systems.js";
import { alphaCentauriSource, chartDirections } from "./chart-directions.js";

const descriptions = {
  "TOI-700":
    "This cool red dwarf hosts four transiting worlds. Planet e orbits between c and d despite its later discovery.",
  "HD 110067":
    "The six known planets form a resonant chain. The innermost circles its star about six times for each orbit of the outermost.",
  "Kepler-444":
    "Five planets smaller than Earth orbit this star. Even the slowest completes a circuit in under ten days.",
  "Kepler-102":
    "The five known worlds all orbit within about 0.17 AU. The smallest are closer in size to Mercury than Earth.",
  "K2-138":
    "Five inner worlds have successive periods close to a three-to-two ratio. A wider gap separates the outer planet g.",
  "Kepler-62":
    "Three inner planets circle in less than 20 days. The outer two take about 122 and 267 days.",
  "Kepler-32":
    "This red dwarf’s innermost known planet completes an orbit in less than 18 hours.",
  "Kepler-18":
    "Planet c takes about half as long to orbit as planet d. Both are much larger than the inner planet b.",
  "Kepler-11":
    "The first five planets orbit closer to their star than Mercury does to the Sun. Planet g takes about 118 days to orbit.",
  "Kepler-90":
    "Also called KOI-351, this star has eight confirmed planets. The last to be identified, i, is third in orbital order.",
  "Kepler-33":
    "Five worlds transit a star nearly twice the Sun’s radius. Their years range from under six days to just over forty.",
  "Kepler-223":
    "Four planets form a chain with orbital periods close to the ratio 3 to 4 to 6 to 8.",
};

export const moreSystems = measurements.map(
  ([host, distanceLy, temp, radius, mass, rows]) => {
    const name = host === "KOI-351" ? "Kepler-90" : host;
    const id = name.toLowerCase().replaceAll(" ", "-");
    const source =
      "https://exoplanetarchive.ipac.caltech.edu/overview/" +
      encodeURIComponent(host);
    const starType =
      temp <= 3900
        ? "Red dwarf"
        : temp < 5300
          ? "Cool host star"
          : temp < 6000
            ? "Sun-like temperature"
            : "Warm host star";
    const planets = rows.map(
      (
        [letter, periodDays, distanceAU, radiusEarth, transitJD, year],
        index,
      ) => {
        const color =
          radiusEarth > 3
            ? ["#92bcd5", "#bfa9e0", "#a5cfcc"][index % 3]
            : [
                "#e3a07a",
                "#d5ae84",
                "#ccb9a8",
                "#a7b8c2",
                "#e7be9f",
                "#95b6bd",
              ][index % 6];
        return {
          id: id + "-" + letter,
          name: name + " " + letter,
          letter,
          color,
          periodDays,
          distanceAU,
          radiusEarth,
          transitJD,
          diameterKm: Math.round(12742 * radiusEarth),
          year,
          source:
            "https://exoplanetarchive.ipac.caltech.edu/overview/" +
            encodeURIComponent(
              (host === "KOI-351" && letter === "i" ? name : host) +
                " " +
                letter,
            ),
          description:
            "A transit reveals a planet about " +
            Number(radiusEarth.toFixed(2)) +
            " times Earth’s radius. Its year lasts " +
            Number(periodDays.toFixed(2)) +
            " Earth days. Surface appearance is illustrative.",
        };
      },
    );
    return {
      name,
      id,
      distanceLy,
      starType,
      source,
      planets,
      temp,
      radius,
      mass,
      color:
        temp < 4000
          ? "#ffad7e"
          : temp < 5300
            ? "#ffcf98"
            : temp < 6000
              ? "#fff0ce"
              : "#fff5ed",
      description: descriptions[name],
    };
  },
);

// Some HYG spectral fields describe a companion or a composite spectrum.
// Retain the catalog's astrometry and photometry. Identify the subject of
// each illustration separately, keyed by Hipparcos number.
const bsc = (hr) => [
  "Yale Bright Star Catalog · HR " + hr,
  "https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html",
];
const doubleStars = [
  "The Evening Sky Map · Telescopic doubles",
  "https://nightsky.jpl.nasa.gov/media/documents/attachments/tesmn16031.pdf#page=2",
];
const giantProfiles = {
  24608: {
    kind: "Pair of giants",
    spectrum: "G8 III + G0 III",
    intro: "Capella’s two bright giants circle each other in about 104 days. In Deep Sky, compare the larger, cooler Aa with hotter Ab. Their spacing is compressed.",
    reference: [
      "Torres et al. · Capella’s binary orbit",
      "https://doi.org/10.1088/0004-637X/700/2/1349",
    ],
  },
  54061: {
    kind: "K giant",
    spectrum: "K0 IIIa",
    intro: "Dubhe marks a corner of the Big Dipper’s bowl. Trace a line from Merak through Dubhe and continue toward Polaris. The disk illustrates the bright giant in the system.",
    reference: bsc(4301),
    guide: ["NASA · Pointer stars", "https://nightsky.jpl.nasa.gov/news/236/"],
  },
  9640: {
    kind: "Bright giant",
    spectrum: "K3− IIb",
    intro: "Almach’s warm hue comes from the bright giant Gamma¹ Andromedae. This view isolates that star from its bluer neighbor Gamma² Andromedae.",
    reference: bsc(603),
    guide: doubleStars,
  },
  72105: {
    kind: "K giant",
    spectrum: "K0− II–III",
    intro: "The orange point of light called Izar in Boötes includes a cooler giant and a hotter companion. The illustration shows the giant alone.",
    reference: bsc(5506),
    guide: doubleStars,
  },
  39429: {
    kind: "O supergiant",
    spectrum: "O4 I(n)fp",
    intro: "Changes in the brightness of Naos, also called Zeta Puppis, trace the link between its hot surface and its powerful stellar wind.",
    reference: [
      "Ramiaramanantsoa et al. · Zeta Puppis",
      "https://doi.org/10.1093/mnras/stx2671",
    ],
  },
};

// VLTI/PIONIER limb-darkened radii from Kervella et al. (2017).
// Use the same parallax solution for both disks. No orbital phase inferred.
const alphaA = 1.2234, alphaB = 0.8632;
const alphaCentauri = {
  71683: {
    profileIntro: "Rigil Kentaurus is Alpha Centauri A. In Deep Sky, its companion Toliman is about 71% as wide. The spacing is compressed. Proxima lies far beyond this pair.",
    companion: { id: "toliman", ratio: alphaB / alphaA },
  },
  71681: {
    profileIntro: "Toliman is Alpha Centauri B, the smaller, cooler member of the close pair. Visit Rigil Kentaurus in Deep Sky to compare their disks.",
    companionOf: "rigil-kentaurus",
  },
};

// The archive solution describes a catalog entry. The literature determines
// what the illustration can reasonably represent today.
const componentNotes = {
  69673: [
    "Hipparcos suggested a companion to Arcturus. Later infrared interferometry found no evidence for the proposed star. The model shows the orange giant alone.",
    "Lacour et al. · Arcturus in the infrared",
    "https://www.aanda.org/articles/aa/pdf/2008/26/aa09611-08.pdf#page=8",
  ],
  36850: [
    "Castor consists of three pairs of stars. Deep Sky compares Castor Aa and Ba, the brightest stars of two pairs, with the gap greatly compressed.",
  ],
  28360: [
    "Menkalinan’s two bright stars eclipse each other. Compare their sizes in Deep Sky. Star B is about 93% as wide as A. Their spacing is compressed.",
  ],
  65378: [
    "Mizar A and Mizar B each contain a close pair. This one disk stands in for all four stars.",
    "Mamajek et al. · Mizar and Alcor",
    "https://arxiv.org/pdf/0911.5028#page=3",
  ],
  14576: [
    "Algol dims when one star eclipses another. A third star orbits the pair. This disk illustrates the hotter primary, Algol A.",
    "Baron et al. · Imaging the Algol triple",
    "https://arxiv.org/abs/1205.0754",
  ],
};
const hipSolution = {
  "2C": "Two-component fit",
  "1C": "Linked catalog entry",
  "1O": "Orbital fit",
  "1G": "Acceleration fit",
  "1X": "Stochastic fit",
};

// Interpolate the existing display palette in B−V. Fixed bins gave
// Alpha Centauri A (0.71) and B (0.90) the same tint. These RGB stops
// are illustrative and do not correct for reddening or blended spectra.
const starPalette = [
  [-0.26, 168, 200, 255],
  [-0.04, 204, 220, 255],
  [0.20, 236, 241, 255],
  [0.65, 255, 244, 223],
  [0.94, 255, 219, 172],
  [1.30, 255, 191, 139],
  [1.70, 255, 166, 121],
];
function chartTint(index) {
  let i = 1;
  while (i < starPalette.length - 1 && index > starPalette[i][0]) i++;
  const a = starPalette[i - 1], b = starPalette[i];
  const t = Math.min(1, Math.max(0, (index - a[0]) / (b[0] - a[0])));
  return "#" + [1, 2, 3].map((k) =>
    Math.round(a[k] + t * (b[k] - a[k])).toString(16).padStart(2, "0"),
  ).join("");
}

// Preserve the detailed profiles for seven stars already in the atlas.
export const chartStars = chartDirections.map(
  ([name, hip, con, catalogSpectrum, ly, mag, ci, ra, dec]) => {
    const id = name.toLowerCase().replaceAll(" ", "-");
    const profile = giantProfiles[hip];
    const pair = alphaCentauri[hip];
    const skyPair = skyPairs[hip];
    const radiusPair = radiusPairs[hip];
    const note = componentNotes[hip];
    const flag = hipparcos[hip];
    const solution = flag && hipSolution[flag.slice(0, 2)];
    const two = flag?.startsWith("2C");
    const spectrum = profile?.spectrum ?? catalogSpectrum;
    const color = chartTint(ci);
    const type = profile || /I[ab]|II/.test(spectrum) ? "giant" : "star";
    return {
      id,
      name,
      kind: profile?.kind ?? spectrum + " star",
      profileIntro: note?.[0] ?? profile?.intro,
      starType: type,
      color,
      ...pair,
      ...(skyPair && { skyPair: { ...skyPair, quality: flag[2] } }),
      ...(radiusPair && { radiusPair }),
      hip,
      coordinates: { ra, dec, mag },
      description:
        name +
        " is about " +
        ly.toLocaleString("en-US") +
        " light-years from Earth. Its catalogued visual magnitude is " +
        mag +
        ". " +
        (ci < 0
          ? "Its light is especially strong in the blue part of the spectrum."
          : ci > 1
            ? "Its high color index gives it a warm hue."
            : "It is one of the brighter named stars in Earth’s sky."),
      facts: [
        [
          "Distance from Earth",
          "≈" + ly.toLocaleString("en-US") + " light-years",
        ],
        ["Spectral type", spectrum],
        ...(pair ? [
          ["Designation", pair.companion ? "Alpha Centauri A" : "Alpha Centauri B"],
          ["Radius", (pair.companion ? alphaA : alphaB) + " solar radii"],
        ] : []),
        ["Apparent magnitude", String(mag)],
        ["Color index (B−V)", String(ci)],
        ["Constellation (IAU)", con],
        ["Right ascension (J2000)", ra + " h"],
        ["Declination (J2000)", dec + "°"],
        ["Hipparcos ID", "HIP " + hip],
        ...(solution ? [["Hipparcos fit (1997)", solution]] : []),
        ...(two ? [["Model scope", radiusPair ? "Two disks in Deep Sky" : "One illustrative disk"]] : []),
        ...(radiusPair ? [radiusPair.first, radiusPair.second].map((star) => [
          star.label + " radius", star.radius + " ± " + star.error + " solar radii",
        ]) : []),
      ],
      source: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=HIP+" + hip,
      sourceLabel: "SIMBAD · HIP " + hip,
      additionalSources: [
        ...(note?.[1] ? [note.slice(1)] : []),
        ...(radiusPair ? [radiusPair.reference] : []),
        ...(skyPair ? [["ESA · Component labels, angles and brightness",
          "https://hipparcos-tools.cosmos.esa.int/pstex/sect2_01.pdf#page=28"]] : []),
        ["ESA · Hipparcos " + hip,
          "https://hipparcos-tools.cosmos.esa.int/cgi-bin/HIPcatalogueSearch.pl?hipId=" + hip],
        ...(flag ? [["ESA · Hipparcos solution types and quality",
          "https://hipparcos-tools.cosmos.esa.int/pstex/sect2_01.pdf#page=24"]] : []),
        ...(pair ? [
          alphaCentauriSource,
          ["Kervella et al. · VLTI radii", "https://arxiv.org/abs/1610.06185"],
          ["ESO · Alpha Centauri family", "https://www.eso.org/public/news/eso0307/"],
        ] : []),
        ...(profile ? [profile.reference] : []),
        ...(profile?.guide ? [profile.guide] : []),
        [
          "HYG v4.0 · David Nash",
          "https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT",
        ],
        [
          "Catalog extract · CC BY-SA 4.0",
          "https://creativecommons.org/licenses/by-sa/4.0/",
        ],
      ],
      credit:
        "Selected and rounded HYG v4.0 data by David Nash · CC BY-SA 4.0. Star colors approximate the catalog color index." +
        (two ? " The 1997 Hipparcos entry used two components (fit quality " + flag[2] +
          "). This fit alone does not establish a bound pair or count every member." : "") +
        (radiusPair ? " Deep Sky preserves the published radius ratio. Spacing, depth, surface detail, tints and motion are illustrative. A single portrait stands for the system elsewhere." : "") +
        (pair ? " The chart uses approximate J2000 positions from the orbit fitted by Akeson et al. The rounded HYG positions differed by about 15–18 arcseconds. The two-disk comparison compresses their separation. The chart is unsuitable for astrometry." : ""),
    };
  },
);

export const blackHoles = [
  {
    id: "sgr-a",
    name: "Sagittarius A*",
    parent: "galactic-center",
    mass: 4,
    size: 51.8,
    ringError: 2.3,
    host: "Milky Way",
    distance: "≈27,000 light-years",
    year: 2022,
    description:
      "Gas around our galaxy’s black hole changes in minutes. The EHT averaged many reconstructions to reveal a thick, uneven ring.",
    imageSource: "https://www.eso.org/public/images/eso2208-eht-mwa/",
    source: "https://www.eso.org/public/news/eso2208-eht-mw/",
  },
  {
    id: "m87-star",
    name: "M87*",
    parent: "m87",
    mass: 6500,
    size: 42,
    ringError: 3,
    host: "Messier 87",
    distance: "≈55 million light-years",
    year: 2019,
    description:
      "In the 2017 EHT image, the ring glows more brightly to the south. A year later the brightest patch had shifted by about 30°.",
    imageSource: "https://www.eso.org/public/images/eso1907a/",
    source: "https://www.eso.org/public/news/eso1907/",
  },
].map((n) => ({
  ...n,
  category: "black-holes",
  kind: "Supermassive black hole",
  children: [],
  image: "./assets/deep-sky/" + n.id + ".jpg",
  thumb: "./assets/deep-sky/" + n.id + ".jpg",
  medium: "EHT · April 2017 radio reconstruction",
  credit: "EHT Collaboration",
  sourceLabel: "ESO · Event Horizon Telescope",
  evidence:
    "Full image shows the EHT reconstruction from April 2017 at 1.3 mm. Orange represents radio brightness. The model illustrates light bending and Doppler brightening around a non-spinning mass. " +
    (n.id === "sgr-a"
      ? "The real flow varies within an hour. Individual bright knots and their motion in this animation are speculative"
      : "Gas near M87* can take days to weeks to orbit. The slower animation compresses that time. The starting tilt assumes alignment with the jet"),
  facts: [
    ["Distance from Earth", n.distance],
    ["Mass", n.mass === 4 ? "≈4 million Suns" : "≈6.5 billion Suns"],
    ["Host galaxy", n.host],
    ["Ring diameter", n.size + " ± " + n.ringError + " microarcseconds"],
    ["Observed", "April 2017"],
    ["Image released", String(n.year)],
    ["Wavelength", "1.3 mm"],
    ["For a non-spinning hole", "Shadow diameter ≈2.60 horizon diameters"],
    ["Model axis at reset", (n.id === "sgr-a" ? "49°" : "17°") + " from the line of sight"],
    ["Disk angle control", "Illustrative view ≈6° above the disk"],
  ],
  additionalSources: [
    [
      "EHT · Ring measurement",
      n.id === "sgr-a"
        ? "https://arxiv.org/abs/2311.08680"
        : "https://arxiv.org/abs/1906.11238",
    ],
    ...(n.id === "m87-star" ? [
      [
        "EHT · Changes between 2017 and 2018",
        "https://eventhorizontelescope.org/M87-one-year-later-proof-of-a-persistent-black-hole-shadow",
      ],
      [
        "Walker et al. · Jet inclination",
        "https://www.aoc.nrao.edu/~cwalker/M87/Walker_etal_2018_M87_ApJ_855_128.pdf",
      ],
      ["ESO · Comparing orbital times", "https://www.eso.org/public/news/eso2208-eht-mw/"],
    ] : []),
    [
      "Image license · CC BY 4.0",
      "https://creativecommons.org/licenses/by/4.0/",
    ],
    [
      "NASA · Black hole anatomy",
      "https://science.nasa.gov/universe/black-holes/anatomy/",
    ],
  ],
}));

export const brightStars = chartStars.filter(
  (s) =>
    ![
      "polaris",
      "sirius",
      "rigel",
      "betelgeuse",
      "antares",
      "vega",
      "fomalhaut",
    ].includes(s.id),
);
