// Distances are rounded values from the linked observing teams.
// The group distance for Stephan’s Quintet excludes the foreground spiral.
const hubble =
  "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/";
const license = [
  "Image license · CC BY 4.0",
  "https://creativecommons.org/licenses/by/4.0/",
];

export const galaxies = [
  {
    id: "whirlpool",
    name: "Whirlpool Galaxy",
    kind: "Spiral galaxy",
    description:
      "Follow a spiral arm from its dark dust lane through pink clouds of glowing gas to clusters of young blue stars. The smaller galaxy beside the Whirlpool is NGC 5195.",
    facts: [
      ["Distance from Earth", "≈31 million light-years"],
      ["Catalog", "M51 · NGC 5194"],
      ["Constellation", "Canes Venatici"],
    ],
    source: "https://esahubble.org/images/heic0506a/",
    sourceLabel: "ESA/Hubble · Whirlpool and companion",
    credit:
      "NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)",
    medium: "Hubble optical mosaic",
  },
  {
    id: "sombrero",
    name: "Sombrero Galaxy",
    kind: "Nearly edge-on galaxy",
    description:
      "A broad dust lane cuts across the galaxy’s luminous central bulge. From Earth, we look along its disk from just six degrees above the plane.",
    facts: [
      ["Distance from Earth", "≈30 million light-years"],
      ["Catalog", "M104"],
      ["Constellation", "Virgo"],
    ],
    source: "https://esahubble.org/images/opo0328a/",
    sourceLabel: "ESA/Hubble · Sombrero mosaic",
    credit: "NASA/ESA and The Hubble Heritage Team (STScI/AURA)",
    medium: "Hubble optical mosaic",
  },
  {
    id: "pinwheel",
    name: "Pinwheel Galaxy",
    kind: "Spiral galaxy",
    description:
      "Viewed nearly face-on, the Pinwheel exposes immense stellar nurseries across its spiral arms. Clusters of hot young stars trace those arms in blue.",
    facts: [
      ["Distance from Earth", "≈25 million light-years"],
      ["Catalog", "M101"],
      ["Constellation", "Ursa Major"],
    ],
    source: hubble + "messier-101/",
    sourceLabel: "NASA/Hubble · Messier 101",
    imageSource: "https://esahubble.org/images/heic0602a/",
    credit: "European Space Agency & NASA",
    acknowledgments:
      "Project Investigators for the original Hubble data: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), and Y.-H. Chu (University of Illinois, Urbana). Image processing: Davide De Martin (ESA/Hubble). CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum. NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF.",
    medium: "Hubble and ground-based mosaic",
  },
  {
    id: "centaurus-a",
    name: "Centaurus A",
    kind: "Radio galaxy",
    description:
      "A torn band of dust crosses the light of billions of older stars. Astronomers think it contains the remains of a spiral galaxy caught in a merger.",
    facts: [
      ["Distance from Earth", "≈12 million light-years"],
      ["Catalog", "NGC 5128"],
      ["Exposure", "Over 50 hours"],
    ],
    source: "https://www.eso.org/public/news/eso1221/",
    sourceLabel: "ESO · A deeper look at Centaurus A",
    geometrySource: [
      "Quillen et al. · Tilted rings, table 1",
      "https://arxiv.org/pdf/0912.0632#page=7",
    ],
    imageSource: "https://www.eso.org/public/images/eso1221a/",
    credit: "ESO",
    medium: "La Silla Wide Field Imager",
  },
  {
    id: "m87",
    name: "Messier 87",
    kind: "Giant elliptical galaxy",
    description:
      "The narrow blue jet begins near a black hole with the mass of 6.5 billion Suns. A much softer glow comes from the trillions of stars around it.",
    facts: [
      ["Distance from Earth", "≈54 million light-years"],
      ["Galaxy cluster", "Virgo"],
      ["Central black hole", "M87*"],
    ],
    source: hubble + "messier-87/",
    sourceLabel: "NASA/Hubble · Messier 87",
    imageSource: "https://esahubble.org/images/heic2411b/",
    credit:
      "NASA, ESA, A. Lessing (Stanford University), E. Baltz (Stanford University), M. Shara (AMNH), J. DePasquale (STScI)",
    medium: "Hubble observation",
  },
  {
    id: "sculptor",
    name: "Sculptor Galaxy",
    kind: "Starburst spiral galaxy",
    description:
      "Dust shrouds the spiral arms of this prolific star-forming galaxy. In infrared light, cool red stars emerge through the dust.",
    facts: [
      ["Distance from Earth", "≈13 million light-years"],
      ["Catalog", "NGC 253"],
      ["Constellation", "Sculptor"],
    ],
    source: "https://www.eso.org/public/images/eso1025a/",
    sourceLabel: "ESO · Sculptor in infrared",
    credit:
      "ESO/J. Emerson/VISTA. Acknowledgment: Cambridge Astronomical Survey Unit",
    medium: "VISTA infrared observation",
  },
  {
    id: "cigar",
    name: "Cigar Galaxy",
    kind: "Starburst galaxy",
    description:
      "Red filaments of glowing hydrogen stream out above and below the disk. A burst of star formation deep in the center drives this galactic wind.",
    facts: [
      ["Distance from Earth", "≈12 million light-years"],
      ["Catalog", "M82"],
      ["Neighbor", "Bode’s Galaxy · M81"],
    ],
    source: hubble + "messier-82/",
    sourceLabel: "NASA/Hubble · Messier 82",
    geometrySource: [
      "Shopbell & Bland-Hawthorn · Southern wind model, table 3",
      "https://sites.astro.caltech.edu/~shopbell/papers/apj/m82_1/node16.html",
    ],
    imageSource: "https://esahubble.org/images/heic0604a/",
    credit:
      "NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF).",
    medium: "Hubble optical mosaic",
  },
  {
    id: "bodes",
    name: "Bode’s Galaxy",
    kind: "Spiral galaxy",
    description:
      "The spiral arms of M81 wind almost to the nucleus. Hubble resolves individual stars and glowing gas clouds across its disk.",
    facts: [
      ["Distance from Earth", "≈11.6 million light-years"],
      ["Catalog", "M81"],
      ["Neighbor", "Cigar Galaxy · M82"],
    ],
    source: hubble + "messier-81/",
    sourceLabel: "NASA/Hubble · Messier 81",
    imageSource: "https://esahubble.org/images/heic0710a/",
    credit:
      "NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)",
    medium: "Hubble optical and infrared composite",
  },
  {
    id: "cartwheel",
    name: "Cartwheel Galaxy",
    kind: "Ring galaxy",
    description:
      "A smaller galaxy plunged through a spiral, sending two rings outward. The expanding outer ring sweeps up gas and triggers new waves of star formation.",
    facts: [
      ["Distance from Earth", "≈500 million light-years"],
      ["Collision", "≈400 million years ago"],
      ["Constellation", "Sculptor"],
    ],
    source:
      "https://science.nasa.gov/missions/webb/webb-captures-stellar-gymnastics-in-the-cartwheel-galaxy/",
    sourceLabel: "NASA/Webb · The Cartwheel collision",
    imageSource:
      "https://science.nasa.gov/asset/webb/cartwheel-galaxy-nircam-and-miri-composite-image/",
    credit: "NASA, ESA, CSA, STScI, Webb ERO Production Team",
    medium: "Webb NIRCam and MIRI composite",
  },
  {
    id: "stephans-quintet",
    name: "Stephan’s Quintet",
    kind: "Compact galaxy group",
    description:
      "Four galaxies tug at one another, drawing out long tails of stars and gas. The fifth, on the left, lies much closer to Earth and only appears to belong to the group.",
    facts: [
      ["Interacting group distance", "≈290 million light-years"],
      ["Foreground NGC 7320", "≈40 million light-years"],
      ["Catalog", "Hickson Compact Group 92"],
    ],
    source:
      "https://science.nasa.gov/asset/webb/stephans-quintet-nircam-and-miri-composite-image/",
    sourceLabel: "NASA/Webb · Stephan’s Quintet",
    geometrySource: [
      "Canada–France–Hawaii Telescope · Elliptical NGC 7317",
      "https://www.cfht.hawaii.edu/en/news/StephansQuintetLSB/",
    ],
    credit: "NASA, ESA, CSA, STScI",
    medium: "Webb NIRCam and MIRI composite",
  },
  {
    id: "ngc-1300",
    name: "NGC 1300",
    kind: "Barred spiral galaxy",
    description:
      "Trace the straight bar of stars through the center. Each spiral arm begins at one end of that bar and curves back around the galaxy.",
    facts: [
      ["Distance from Earth", "≈60 million light-years"],
      ["Constellation", "Eridanus"],
      ["Structure", "Central bar and two main arms"],
    ],
    source: "https://esahubble.org/images/opo0501a/",
    sourceLabel: "ESA/Hubble · Barred spiral NGC 1300",
    credit: "NASA, ESA, and The Hubble Heritage Team (STScI/AURA)",
    medium: "Hubble optical mosaic",
  },
].map((record) => {
  const imageSource = record.imageSource || record.source;
  const imageBase = "./assets/galaxies/" + record.id;
  return {
    ...record,
    imageSource,
    additionalSources: [
      ...(imageSource.startsWith("https://science.nasa.gov/") ? [] : [license]),
      ...(record.geometrySource ? [record.geometrySource] : []),
    ],
    image: imageBase + ".webp",
    thumb: imageBase + "-thumb.webp",
  };
});
