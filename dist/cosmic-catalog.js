// Catalog distances are rounded, measured from Earth. Extents are identified separately.
const entries = {
  universe: {
    name: "Observable universe",
    kind: "Universe",
    parent: null,
    children: [
      "local-group",
      "galaxies",
      "jades",
      "smacs-0723",
      "hudf",
      "lambda-cdm",
      "matter-only",
      "radiation-only",
      "vacuum-only",
    ],
    description:
      "The oldest light we can see escaped when the universe was about 380,000 years old. Every telescope image is a glimpse into the past.",
    facts: [
      ["Cosmic age", "≈13.8 billion years"],
      ["First freely travelling light", "≈380,000 years after the Big Bang"],
      ["Large-scale structure", "Filaments and voids"],
    ],
    source: "https://science.nasa.gov/exoplanets/what-is-the-universe/",
    sourceLabel: "NASA · What is the universe?",
    additionalSources: [
      [
        "NASA · Could other universes exist?",
        "https://science.nasa.gov/image-article/apod-2006-march-1-multiverses-do-other-universes-exist/",
      ],
      [
        "NASA · The early universe",
        "https://science.nasa.gov/astrophysics/programs/physics-of-the-cosmos/big-bang-and-the-evolution-of-the-universe/",
      ],
      [
        "NASA · Large-scale structures",
        "https://science.nasa.gov/universe/galaxies/large-scale-structures/",
      ],
    ],
    evidence: "Illustrated atlas · relative positions and sizes are schematic",
  },
  "local-group": {
    name: "Local Group",
    kind: "Galaxy group",
    parent: "universe",
    children: ["milky-way", "andromeda", "triangulum", "lmc"],
    description:
      "Gravity binds our neighborhood of galaxies together. The Milky Way and Andromeda are its largest members, with smaller companions gathered around them.",
    facts: [
      ["Member galaxies", "More than 50"],
      ["Galaxies to explore", "4"],
    ],
    source:
      "https://science.nasa.gov/universe/galaxies/large-scale-structures/",
    sourceLabel: "NASA · Large-scale structures",
    evidence: "Observed galaxy group · selected members",
  },
  "milky-way": {
    name: "Milky Way",
    kind: "Galaxy",
    parent: "local-group",
    children: [],
    description:
      "Our Solar System lies inside a barred spiral galaxy. From within its disk, we see the combined light of distant stars as a pale band across the sky.",
    facts: [
      ["Stellar disk span", "Over 100,000 light-years"],
      ["Solar orbit of center", "≈240 million years"],
    ],
    source: "https://science.nasa.gov/universe/galaxies/",
    sourceLabel: "NASA · Galaxies",
    additionalSources: [
      [
        "NASA · Universe glossary",
        "https://science.nasa.gov/universe/glossary/",
      ],
    ],
    evidence: "Observed from within · exterior view reconstructed",
  },
  andromeda: {
    name: "Andromeda",
    kind: "Galaxy",
    parent: "local-group",
    children: ["ngc-206"],
    description:
      "The nearest large galaxy to the Milky Way appears as a tilted spiral from Earth. Within its disk, blue stars trace regions where new stars have formed.",
    facts: [
      ["Distance from Earth", "≈2.5 million light-years"],
      ["Messier catalog", "M31"],
    ],
    source:
      "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/",
    sourceLabel: "NASA / Hubble · Messier 31",
    evidence: "Observed galaxy · rounded distance",
  },
  triangulum: {
    name: "Triangulum",
    kind: "Galaxy",
    parent: "local-group",
    children: ["ngc-604"],
    description:
      "The third-largest galaxy in the Local Group has luminous regions of star formation spread along its spiral arms. One of the most prominent is NGC 604.",
    facts: [
      ["Distance from Earth", "≈2.7 million light-years"],
      ["Messier catalog", "M33"],
    ],
    source:
      "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33/",
    sourceLabel: "NASA / Hubble · Messier 33",
    additionalSources: [
      [
        "NASA / Webb · NGC 604 in M33",
        "https://science.nasa.gov/missions/webb/peering-into-the-tendrils-of-ngc-604-with-nasas-webb/",
      ],
    ],
    evidence: "Observed galaxy · rounded distance",
  },
  lmc: {
    name: "Large Magellanic Cloud",
    kind: "Galaxy",
    parent: "local-group",
    children: ["tarantula"],
    description:
      "This dwarf satellite of the Milky Way is visible from southern latitudes. It contains the Tarantula Nebula, where clusters of massive stars illuminate the surrounding gas.",
    facts: [
      ["Distance from Earth", "≈163,000 light-years"],
      ["Galaxy span", "≈32,000 light-years"],
    ],
    source: "https://science.nasa.gov/universe/glossary/",
    sourceLabel: "NASA · Magellanic Clouds",
    additionalSources: [
      [
        "NASA / Hubble · 30 Doradus",
        "https://science.nasa.gov/asset/hubble/30-doradus-a-massive-star-forming-region/",
      ],
    ],
    evidence: "Observed satellite galaxy · rounded distance",
  },
  "ngc-206": {
    name: "NGC 206",
    kind: "Star cloud",
    parent: "andromeda",
    children: [],
    description:
      "Young, massive blue stars light up this immense patch of Andromeda’s spiral disk. Even at the distance of M31, it stands out against the older stars around it.",
    facts: [
      ["Star cloud span", "≈4,000 light-years"],
      ["Host galaxy", "Andromeda · M31"],
    ],
    source:
      "https://science.nasa.gov/image-article/apod-2014-september-25-ngc-206-and-the-star-clouds-of-andromeda/",
    sourceLabel: "NASA · Star clouds of Andromeda",
    evidence: "Observed stellar association",
  },
  "ngc-604": {
    name: "NGC 604",
    kind: "Stellar nursery",
    parent: "triangulum",
    children: [],
    description:
      "Hot, massive stars carve cavities in the gas of this giant stellar nursery. Webb’s infrared detectors reveal dust and filaments along the edges of those cavities.",
    facts: [
      ["Massive O and B stars", "More than 200"],
      ["Host galaxy", "Triangulum · M33"],
    ],
    source:
      "https://science.nasa.gov/missions/webb/peering-into-the-tendrils-of-ngc-604-with-nasas-webb/",
    sourceLabel: "NASA / Webb · NGC 604",
    evidence: "Observed star-forming region",
  },
  tarantula: {
    name: "Tarantula Nebula",
    kind: "Stellar nursery",
    parent: "lmc",
    children: [],
    description:
      "Also called 30 Doradus, this bright nursery in the Large Magellanic Cloud surrounds the dense star cluster R136. Its hot young stars sculpt the surrounding gas.",
    facts: [
      ["Other designation", "30 Doradus"],
      ["Dense cluster core", "R136"],
    ],
    source:
      "https://science.nasa.gov/asset/hubble/30-doradus-a-massive-star-forming-region/",
    sourceLabel: "NASA / Hubble · 30 Doradus",
    evidence: "Observed star-forming region",
  },
  "lambda-cdm": {
    name: "Matter and dark energy",
    kind: "Expansion model",
    parent: "universe",
    children: [],
    description:
      "Gravity slowed expansion early on. As matter thinned out, the effect of dark energy grew stronger and expansion began to accelerate.",
    facts: [
      ["Matter fraction today", "31.5%"],
      ["Dark energy fraction today", "68.5%"],
      ["Assumptions", "Flat space, negligible radiation"],
    ],
    source: "https://arxiv.org/abs/1807.06209",
    sourceLabel: "Planck Collaboration · Cosmological parameters",
    additionalSources: [
      [
        "Ryden · Matter and a cosmological constant, §6.2",
        "https://sites.astro.caltech.edu/~george/ay21/readings/Ryden_IntroCosmo.pdf#page=117",
      ],
    ],
    evidence: "Flat ΛCDM approximation using Planck 2018 parameters",
    normalization:
      "A late-time approximation with pressureless matter and a cosmological constant. The radiation era is outside this approximation.",
    scaleFactor: (u) => {
      const ratio = Math.sqrt(0.685 / 0.315);
      return (Math.sinh(Math.asinh(ratio) * u) / ratio) ** (2 / 3);
    },
  },
  "radiation-only": {
    name: "Radiation-only universe",
    kind: "Expansion model",
    parent: "universe",
    children: [],
    description:
      "As space expands, radiation spreads out and its wavelengths stretch. In this model, the distance between markers doubles as the universe grows four times as old. Try moving model time from 0.25 to 1.00.",
    facts: [
      ["Scale factor", "a ∝ √t"],
      ["Expansion", "Decelerating"],
      ["Dominant component", "Radiation"],
    ],
    source:
      "https://ned.ipac.caltech.edu/level5/Sept03/Trodden/Trodden2_3.html",
    sourceLabel: "Trodden & Carroll · Cosmological evolution",
    evidence: "Idealized flat universe filled with radiation",
    normalization:
      "Only radiation contributes to the density in this example. The early universe passed through a radiation-dominated period.",
    scaleFactor: (u) => Math.sqrt(u),
  },
  "matter-only": {
    name: "Matter-only universe",
    kind: "Expansion model",
    parent: "universe",
    children: [],
    description:
      "In a flat universe filled with pressureless matter, gravity slows expansion. Watch the spacing between reference points grow at a decreasing rate.",
    facts: [
      ["Scale factor", "a ∝ t²⁄³"],
      ["Expansion", "Decelerating"],
    ],
    source: "https://davidtong.org/teaching/cosmology/cosmohtml/S1",
    sourceLabel: "David Tong, Cambridge · The expanding universe",
    additionalSources: [
      [
        "Caltech · Friedmann models",
        "https://www.tapir.caltech.edu/~chirata/ph236/lec13.pdf",
      ],
    ],
    evidence: "Analytic comparison · idealized flat universe",
    timeLabel: "Normalized time t / tᵣ",
    normalization:
      "The matter-only and vacuum-only examples share an expansion rate of 2/3 per unit of normalized time at t / tᵣ = 1.",
    scaleFactor: (u) => u ** (2 / 3),
  },
  "vacuum-only": {
    name: "Vacuum-energy universe",
    kind: "Expansion model",
    parent: "universe",
    children: [],
    description:
      "A flat universe dominated entirely by positive vacuum energy has a constant Hubble rate. Reference points separate by the same factor in each equal interval of time.",
    facts: [
      ["Scale factor", "a ∝ exp(Ht)"],
      ["Expansion", "Accelerating"],
    ],
    source: "https://davidtong.org/teaching/cosmology/cosmohtml/S1",
    sourceLabel: "David Tong, Cambridge · The expanding universe",
    additionalSources: [
      [
        "Caltech · Friedmann models",
        "https://www.tapir.caltech.edu/~chirata/ph236/lec13.pdf",
      ],
    ],
    evidence: "Analytic comparison · idealized de Sitter universe",
    timeLabel: "Normalized time t / tᵣ",
    normalization:
      "The time origin is arbitrary for this model. At t / tᵣ = 1, its scale factor and expansion rate match the matter-only comparison.",
    scaleFactor: (u) => Math.exp((2 * (u - 1)) / 3),
  },
};

export const COSMIC_CATALOG = Object.fromEntries(
  Object.entries(entries).map(([id, entry]) => [id, { id, ...entry }]),
);
