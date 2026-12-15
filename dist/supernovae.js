// Model and reference image are independent records. Never imply that a
// depth reconstruction or simulation was measured by the image instrument.
export const supernovae = [
  {
    id: "cassiopeia-a",
    name: "Cassiopeia A",
    aliases: "Cas A · 3C 461 · SN 1680 · supernova remnant",
    description:
      "A shattered shell surrounds a compact neutron star. Turn the model to follow the narrow streams of stellar debris beyond the main shell.",
    distance: "≈11,000 light-years",
    event: "Late 1600s (estimated)",
    location: "Cassiopeia",
    type: "Core collapse",
    detail: ["3D method", "Multiwavelength reconstruction"],
    model: "cassiopeia-a-supernova",
    modelLabel: "NASA · 3D reconstruction",
    evidence:
      "The reconstruction combines Chandra, Spitzer and ground-based data. Model colors highlight structure. The 2024 composite includes newer Webb observations",
    photo: "2024/casa",
    medium: "Chandra, Webb, Hubble and Spitzer",
    credit:
      "X-rays by NASA/CXC/SAO. Optical by NASA/ESA/STScI. Infrared by NASA/ESA/CSA/STScI/Milisavljevic et al. and NASA/JPL/Caltech. Processing by NASA/CXC/SAO/J. Schmidt and K. Arcand.",
    extra: [
      "Chandra · Velocity reconstruction",
      "https://chandra.harvard.edu/photo/2009/casa2/",
    ],
  },
  {
    id: "sn-1987a",
    name: "SN 1987A",
    aliases: "Supernova 1987A · 1987 A · Sanduleak · Large Magellanic Cloud",
    description:
      "The star shed gas long before it exploded. The shock caught up with the inner ring, lighting it up knot by knot. Rotate the ring to see debris above and below it.",
    distance: "≈168,000 light-years",
    event: "February 1987",
    location: "Large Magellanic Cloud",
    type: "Core collapse",
    detail: ["Model epoch", "2017 · 30 years after discovery"],
    model: "sn-1987a",
    modelLabel: "NASA · Orlando simulation",
    evidence:
      "Salvatore Orlando’s simulation shows the inner ring and its shocked debris after 30 years. The central ejecta and the two outer rings are outside this model. The composite shows a wider field",
    photo: "2017/sn1987a",
    medium: "Chandra, Hubble and ALMA",
    credit:
      "X-rays by NASA/CXC/SAO/PSU/K. Frank et al. Optical by NASA/STScI. Millimeter by ESO/NAOJ/NRAO/ALMA.",
    extra: [
      "Webb · Rings and central ejecta",
      "https://science.nasa.gov/asset/webb/supernova-1987a-nircam-image/",
    ],
  },
  {
    id: "crab-nebula",
    name: "Crab Nebula",
    aliases: "M1 · Messier 1 · NGC 1952 · SN 1054 · Taurus",
    description:
      "A pulsar spinning about 30 times a second powers this nebula. Follow the two jets out of the tilted disk, then open the full image to see the surrounding filaments.",
    distance: "≈6,500 light-years",
    event: "1054 CE",
    location: "Taurus",
    type: "Core collapse",
    detail: ["Central engine", "Crab Pulsar · ≈30 turns per second"],
    model: "crab-nebula",
    modelLabel: "NASA · X-ray model",
    evidence:
      "The 3D model represents the pulsar wind, disk and jets in Chandra X-rays. The multiwavelength composite includes the larger optical nebula",
    photo: "2017/crab",
    medium: "Radio to X-rays · five observatories",
    credit:
      "NASA/CXC/SAO, NASA/STScI, NASA/JPL/Caltech, NSF/NRAO/VLA and ESA/XMM-Newton.",
    extra: [
      "Chandra · The Crab in different bands",
      "https://chandra.harvard.edu/edu/formal/composites/crab_overlays.html",
    ],
  },
  {
    id: "tycho",
    name: "Tycho’s remnant",
    aliases: "Tycho · Tycho Brahe · SN 1572 · B Cassiopeiae · thermonuclear",
    description:
      "A white dwarf exploded in 1572 as seen from Earth. The blue outer shock runs ahead of the clumpy stellar debris shown here in gold.",
    distance: "≈13,000 light-years",
    event: "1572 CE",
    location: "Cassiopeia",
    type: "Type Ia · thermonuclear",
    detail: ["3D components", "Ejecta and outer shock"],
    model: "tycho-supernova-remnant",
    modelLabel: "NASA · Type Ia simulation",
    evidence:
      "The model matches a Type Ia simulation to Chandra data. Four printable parts were aligned into two shells. The viewing orientation and colors are illustrative. Distance estimates vary",
    photo: "2011/tycho",
    medium: "Chandra X-rays and optical sky survey",
    credit: "X-rays by NASA/CXC/Rutgers/K. Eriksen et al. Optical by DSS.",
    extra: [
      "NASA · Type Ia supernova",
      "https://science.nasa.gov/resource/type-ia-supernova/",
    ],
  },
].map(
  ({
    id,
    model,
    modelLabel,
    detail,
    event,
    location,
    type,
    photo,
    extra,
    distance,
    ...rest
  }) => ({
    ...rest,
    id,
    remnant: true,
    category: "supernovae",
    parent: "supernovae",
    children: [],
    kind: "Supernova remnant",
    source: "https://science.nasa.gov/3d-resources/" + model + "/",
    sourceLabel: modelLabel,
    imageSource: "https://chandra.harvard.edu/photo/" + photo + "/",
    image: "./assets/deep-sky/" + id + ".webp",
    thumb: "./assets/deep-sky/" + id + "-thumb.webp",
    facts: [
      ["Distance from Earth", distance],
      ["Light reached Earth", event],
      ["Explosion", type],
      ["Sky region", location],
      detail,
    ],
    additionalSources: [
      [
        "Chandra · Supernovae and shock fronts",
        "https://chandra.harvard.edu/xray_sources/supernovas.html",
      ],
      extra,
      [
        "NASA · How stars explode",
        "https://science.nasa.gov/universe/whats-a-nova-inside-the-chaos-of-erupting-and-exploding-stars/",
      ],
    ],
  }),
);
export const remnantIds = new Set(supernovae.map((n) => n.id));
