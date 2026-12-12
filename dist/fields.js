// Archived telescope observations. The three deep fields sample small patches of sky.
export const fields = [
  {
    id: "jades",
    name: "JADES · GOODS-South",
    kind: "Deep field",
    description:
      "Webb found more than 45,000 galaxies in this patch of sky. Its infrared camera picks up ancient starlight stretched to longer wavelengths as the universe expanded.",
    facts: [
      ["Visible galaxies", "Over 45,000"],
      ["Survey", "JADES"],
      ["Instrument", "Webb NIRCam"],
    ],
    source: "https://esawebb.org/images/JADES2/",
    sourceLabel: "ESA/Webb · GOODS-S field",
    credit:
      "NASA, ESA, CSA, B. Robertson (UC Santa Cruz), B. Johnson (Center for Astrophysics, Harvard & Smithsonian), S. Tacchella (University of Cambridge), M. Rieke (Univ. of Arizona), D. Eisenstein (Center for Astrophysics, Harvard & Smithsonian), A. Pagan (STScI)",
    imageSource: "https://esawebb.org/images/JADES2/",
    medium: "Webb near-infrared mosaic",
  },
  {
    id: "smacs-0723",
    name: "SMACS 0723",
    kind: "Galaxy cluster",
    description:
      "Look for the orange arcs near the bright central galaxy. The cluster’s gravity bends light from more distant galaxies, stretching and sometimes duplicating their images.",
    facts: [
      ["Field of view", "2.27 × 2.31 arcminutes"],
      ["Constellation", "Volans"],
      ["Effect", "Gravitational lensing"],
    ],
    source: "https://esawebb.org/images/weic2209a/",
    sourceLabel: "ESA/Webb · Webb’s First Deep Field",
    credit: "NASA, ESA, CSA, and STScI",
    imageSource: "https://esawebb.org/images/weic2209a/",
    medium: "Webb near-infrared observation",
  },
  {
    id: "hudf",
    name: "Hubble Ultra Deep Field",
    kind: "Deep field",
    description:
      "Hubble returned to this patch of sky over 400 orbits around Earth. Combining 800 exposures brought nearly 10,000 galaxies into view.",
    facts: [
      ["Visible galaxies", "Nearly 10,000"],
      ["Total exposure", "11.3 days"],
      ["Observed", "September 2003 – January 2004"],
    ],
    source: "https://esahubble.org/images/heic0611b/",
    sourceLabel: "ESA/Hubble · Ultra Deep Field",
    credit: "NASA, ESA, and S. Beckwith (STScI) and the HUDF Team",
    imageSource: "https://esahubble.org/images/heic0611b/",
    medium: "Hubble deep-field composite",
  },
  {
    id: "veil",
    name: "Veil Nebula",
    kind: "Supernova remnant",
    description:
      "Around 10,000 years ago a massive star exploded in Cygnus. Shock waves from that blast sculpted the fine strands of glowing gas seen here.",
    facts: [
      ["Constellation", "Cygnus"],
      ["Remnant age", "About 10,000 years"],
      ["Larger structure", "Cygnus Loop"],
    ],
    source: "https://esahubble.org/images/potw2113a/",
    sourceLabel: "ESA/Hubble · Return to the Veil Nebula",
    credit: "ESA/Hubble & NASA, Z. Levay",
    imageSource: "https://esahubble.org/images/potw2113a/",
    medium: "Hubble visible-light composite",
  },
];
