const gaia = [
  "ESA/Gaia/DPAC · data access and credits",
  "https://www.cosmos.esa.int/web/gaia/data-access",
];
const by = [
  "Dataset license · CC BY 4.0",
  "https://creativecommons.org/licenses/by/4.0/",
];

export const clusters = {
  pleiades: {
    name: "Pleiades",
    kind: "Open star cluster",
    aliases: "M45 · Seven Sisters",
    parent: "clusters",
    coordinates: { ra: 3.7833, dec: 24.1167, mag: 1.6 },
    distance: 135,
    description:
      "The Seven Sisters are the bright face of a much larger young cluster in Taurus. Turn the model to see how Gaia distances spread the stars along and across our line of sight.",
    facts: [
      ["Catalog names", "M45 · Seven Sisters"],
      ["Constellation", "Taurus"],
      ["Distance from Earth", "≈135 pc · 440 light-years"],
      ["Age", "≈125 million years"],
    ],
    evidence:
      "Gaia EDR3 candidate members with published Bayesian distance estimates",
    method:
      "Positions use Gaia EDR3 angles and the distances corrected for parallax uncertainty in the published StarGO sample. The view includes candidates within 17 pc of the adopted centre. Named bright stars absent from the Gaia sample use Bright Star Catalogue positions and the cluster distance. Their details identify that assumption.",
    sourceLabel: "Li, Pang & Wang · StarGO Pleiades sample",
    source: "https://zenodo.org/records/6336049",
    additionalSources: [gaia, by],
  },
  hyades: {
    name: "Hyades",
    kind: "Open star cluster",
    aliases: "Melotte 25 · Collinder 50",
    parent: "clusters",
    coordinates: { ra: 4.45, dec: 15.87, mag: 0.5 },
    distance: 47.03,
    description:
      "The nearest major open cluster forms the familiar V in Taurus. Its members spread through a broad volume. The bright foreground star Aldebaran lines up with the V from Earth.",
    facts: [
      ["Catalog names", "Melotte 25 · Collinder 50"],
      ["Constellation", "Taurus"],
      ["Cluster centre distance", "≈47 pc · 153 light-years"],
      ["Nearby foreground star", "Aldebaran"],
    ],
    evidence:
      "Gaia DR2 member candidates within 15 pc of the published cluster centre",
    method:
      "The reconstruction uses Lodieu et al.’s three-dimensional candidate selection and distances derived from Gaia parallaxes. It shows the cluster and its near surroundings out to 15 pc from the study centre. Bright named members absent from the Gaia sample use Bright Star Catalogue positions and the cluster distance.",
    sourceLabel: "Lodieu et al. · Gaia DR2 Hyades membership",
    source: "https://doi.org/10.26093/cds/vizier.36230035",
    additionalSources: [
      gaia,
      [
        "Torres et al. · Hyades binary population",
        "https://doi.org/10.3847/1538-4365/ae4fbb",
      ],
    ],
  },
  m13: {
    name: "Messier 13",
    kind: "Globular star cluster",
    aliases: "NGC 6205 · Hercules Cluster · M13",
    parent: "clusters",
    coordinates: { ra: 16.6949, dec: 36.4613, mag: 5.8 },
    distance: 7600,
    description:
      "The Hercules Cluster crowds more than 100,000 stars into a nearly spherical swarm. This view uses a sample of its measured core and shows why the centre looks so dense from Earth.",
    facts: [
      ["Catalog names", "M13 · NGC 6205"],
      ["Constellation", "Hercules"],
      ["Distance from Earth", "≈7.6 kpc · 25,000 light-years"],
      ["Apparent visual magnitude", "5.8"],
    ],
    evidence: "Measured Hubble sky positions · modelled depth",
    method:
      "The model preserves the measured Hubble sky positions and optical photometry of a subset of proper-motion-selected sources. Individual line-of-sight distances are unresolved. The 3D view assigns repeatable depths using a spherical density model. Earth view projects the measured positions.",
    sourceLabel: "STScI/MAST · HACKS HST proper-motion catalog",
    source: "https://doi.org/10.17909/jpfd-2m08",
    additionalSources: [
      [
        "NASA/Hubble · Messier 13",
        "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-13/",
      ],
    ],
  },
  r136: {
    name: "R136",
    kind: "Young massive star cluster",
    aliases: "Radcliffe 136 · NGC 2070 core",
    parent: "tarantula",
    coordinates: { ra: 5.6451, dec: -69.1009, mag: null },
    distance: 49600,
    description:
      "In the heart of the Tarantula Nebula, very young O stars and hydrogen-rich Wolf–Rayet stars bathe their surroundings in ultraviolet light. Select R136a1 and its neighbours to compare the published measurements.",
    facts: [
      ["Host", "Tarantula Nebula · Large Magellanic Cloud"],
      ["Constellation", "Dorado"],
      ["Distance from Earth", "≈49.6 kpc · 162,000 light-years"],
      ["Core age estimate", "≈1.5 million years"],
    ],
    evidence: "Measured sky positions and Hubble photometry · modelled depth",
    method:
      "This is an optical and ultraviolet census of the bright central population. The view preserves the published positions on the sky. Individual line-of-sight distances are unresolved, so 3D depth is modelled with a centrally concentrated distribution. Colors represent photometry or documented spectral classes.",
    sourceLabel: "Crowther et al. · Hubble/STIS census of R136",
    source: "https://doi.org/10.1093/mnras/stw273",
    additionalSources: [
      [
        "Hunter et al. · Hubble astrometry",
        "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/ApJ/448/179",
      ],
      [
        "Kalari et al. · Resolving the R136 core",
        "https://doi.org/10.3847/1538-4357/ac8424",
      ],
    ],
  },
};
export const clusterIds = Object.keys(clusters);
