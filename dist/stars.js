// Stellar colors are illustrative. Alpha Centauri uses fitted relative radii.
// Distances are rounded, with the Sun given in light-minutes for readability.
import { brightStars } from "./discoveries.js";
export const stars = [
  {
    id: "sun",
    name: "Sun",
    kind: "Yellow dwarf",
    description:
      "Deep in the Sun’s core, hydrogen nuclei fuse into helium. Light from its surface takes just over eight minutes to reach Earth.",
    facts: [
      ["Mean distance from Earth", "≈8.3 light-minutes"],
      ["Age", "≈4.5 billion years"],
      ["Core temperature", "≈15 million °C"],
    ],
    source: "https://science.nasa.gov/sun/facts/",
    sourceLabel: "NASA · Sun facts",
    additionalSources: [
      [
        "NASA · Light travel times",
        "https://science.nasa.gov/learn/basics-of-space-flight/chapter1-1/",
      ],
    ],
    color: "#ffd394",
    starType: "dwarf",
  },
  {
    id: "proxima-centauri",
    name: "Proxima Centauri",
    kind: "Red dwarf",
    description:
      "The nearest star beyond the Sun is too faint to see with the naked eye. Its rocky planet Proxima b completes an orbit in just over eleven days.",
    facts: [
      ["Distance from Earth", "≈4.24 light-years"],
      ["Star system", "Alpha Centauri"],
      ["Constellation", "Centaurus"],
    ],
    source: "https://www.eso.org/public/news/eso1629/",
    sourceLabel: "ESO · Proxima Centauri and its planet",
    additionalSources: [
      [
        "NASA · The Sun’s nearest neighbors",
        "https://science.nasa.gov/sun/facts/",
      ],
    ],
    color: "#ff8155",
    starType: "dwarf",
  },
  {
    id: "barnards-star",
    name: "Barnard’s Star",
    kind: "Red dwarf",
    description:
      "A tiny wobble in this nearby star’s motion revealed the pull of a planet. A year on Barnard b lasts just over three Earth days.",
    facts: [
      ["Distance from Earth", "≈6 light-years"],
      ["Stellar neighborhood", "Nearest single star to the Sun"],
      ["Barnard b orbital period", "3.15 Earth days"],
    ],
    source: "https://www.eso.org/public/news/eso2414/",
    sourceLabel: "ESO · A planet around Barnard’s Star",
    color: "#ff966a",
    starType: "dwarf",
  },
  {
    id: "sirius",
    name: "Sirius",
    kind: "Binary star",
    description:
      "The brightest star in the night sky has a companion smaller than Earth. Sirius B is the dense core left behind when a star shed its outer layers.",
    facts: [
      ["Distance from Earth", "≈8.6 light-years"],
      ["Companion", "Sirius B · white dwarf"],
      ["Orbital period", "≈50 years"],
    ],
    source:
      "https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/",
    sourceLabel: "NASA / Hubble · The Dog Star and its companion",
    additionalSources: [
      [
        "NASA / Hubble · Measuring Sirius B",
        "https://science.nasa.gov/missions/hubble/measuring-a-white-dwarf-star/",
      ],
    ],
    color: "#c4dfff",
    starType: "binary",
    companion: { color: "#e1efff", ratio: 0.085 },
  },
  {
    id: "vega",
    name: "Vega",
    kind: "Young star",
    description:
      "A remarkably smooth dust disk encircles Vega. Hubble picked up light scattered by grains as fine as smoke, while Webb saw the glow of warm dust.",
    facts: [
      ["Distance from Earth", "≈25 light-years"],
      ["Constellation", "Lyra"],
      ["Dust disk diameter", "≈160 billion km"],
    ],
    source:
      "https://science.nasa.gov/asset/hubble/hubble-and-webb-observations-of-vega-circumstellar-disk/",
    sourceLabel: "NASA / Hubble and Webb · Vega’s dust disk",
    color: "#bedaff",
    starType: "dwarf",
  },
  {
    id: "fomalhaut",
    name: "Fomalhaut",
    kind: "Young star",
    description:
      "Astronomers knew about a wide ring of debris around Fomalhaut. Webb’s infrared view revealed two more belts tucked inside it.",
    facts: [
      ["Distance from Earth", "≈25 light-years"],
      ["Constellation", "Piscis Austrinus"],
      ["Outer belt distance from star", "≈23 billion km"],
    ],
    source:
      "https://science.nasa.gov/missions/webb/webb-looks-for-fomalhauts-asteroid-belt-and-finds-much-more/",
    sourceLabel: "NASA / Webb · Fomalhaut’s three belts",
    additionalSources: [
      [
        "NASA / Webb · Fomalhaut observations",
        "https://science.nasa.gov/asset/webb/fomalhaut-dusty-debris-disk-miri-image/",
      ],
    ],
    color: "#dde9ff",
    starType: "dwarf",
  },
  {
    id: "polaris",
    name: "Polaris",
    kind: "Cepheid variable",
    description:
      "The North Star looks almost fixed as the sky turns around it. The brightest member of this triple system expands and contracts about once every four days.",
    facts: [
      ["Distance from Earth", "≈446 light-years"],
      ["Pulsation period", "≈4 days"],
      ["Primary star’s radius", "≈46 solar radii"],
    ],
    source: "https://chara.gsu.edu/photos-videos/image-gallery/polaris",
    sourceLabel: "CHARA Array · Measuring Polaris",
    additionalSources: [
      [
        "Evans et al. · Gaia distance and stellar radius",
        "https://arxiv.org/html/2407.09641v1",
      ],
      [
        "NASA · Finding the North Star",
        "https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/",
      ],
    ],
    color: "#ffe7bd",
    starType: "variable",
  },
  {
    id: "antares",
    name: "Antares",
    kind: "Red supergiant",
    description:
      "Astronomers mapped gas rising and falling high above this red supergiant. Light from its blue companion helps illuminate gas that Antares has shed.",
    facts: [
      ["Distance from Earth", "≈550 light-years"],
      ["Constellation", "Scorpius"],
      ["Companion", "Blue star"],
    ],
    source: "https://www.eso.org/public/news/eso1726/",
    sourceLabel: "ESO · Mapping the atmosphere of Antares",
    additionalSources: [
      [
        "NASA · Antares and its surrounding clouds",
        "https://science.nasa.gov/image-article/apod-2012-april-17-antares-and-clouds/",
      ],
    ],
    color: "#ff7545",
    starType: "giant",
    companion: { color: "#a9d6ff", ratio: 0.11 },
  },
  {
    id: "betelgeuse",
    name: "Betelgeuse",
    kind: "Red supergiant",
    description:
      "This ruddy star marks Orion’s shoulder. It is so enormous that astronomers can study features on its surface and follow changes in its outer atmosphere.",
    facts: [
      ["Estimated distance from Earth", "≈650 light-years"],
      ["Constellation", "Orion"],
      ["Brightness", "Variable"],
    ],
    source:
      "https://science.nasa.gov/missions/hubble/nasa-hubble-helps-detect-wake-of-betelgeuses-elusive-companion-star/",
    sourceLabel: "NASA / Hubble · Betelgeuse’s atmosphere",
    additionalSources: [
      [
        "NASA · Betelgeuse and the Crab Nebula",
        "https://science.nasa.gov/solar-system/skywatching/night-sky-network/betelgeuse-and-the-crab-nebula/",
      ],
    ],
    color: "#ff9566",
    starType: "giant",
  },
  {
    id: "rigel",
    name: "Rigel",
    kind: "Blue supergiant",
    description:
      "Rigel shines at Orion’s foot. Its surface runs thousands of degrees hotter than Betelgeuse’s, giving the two stars visibly different colors even from Earth.",
    facts: [
      ["Distance from Earth", "≈860 light-years"],
      ["Estimated age", "≈8 million years"],
      ["Radius", "≈74 solar radii"],
    ],
    source:
      "https://science.nasa.gov/universe/stories/quick-reads/discovering-the-universe-through-the-constellation-orion/",
    sourceLabel: "NASA · Orion’s supergiants",
    additionalSources: [
      [
        "NASA · Rigel’s radius",
        "https://science.nasa.gov/image-article/apod-2023-april-7-rigel-wide/",
      ],
    ],
    color: "#97c5ff",
    starType: "giant",
  },
  {
    id: "crab-pulsar",
    name: "Crab Pulsar",
    kind: "Neutron star",
    description:
      "A supernova seen from Earth in 1054 left a spinning neutron star inside the Crab Nebula. Its beams sweep past Earth about 30 times a second.",
    facts: [
      ["Distance from Earth", "≈6,500 light-years"],
      ["Rotation period", "≈33 milliseconds"],
      ["Host nebula", "Crab Nebula · M1"],
    ],
    source:
      "https://science.nasa.gov/asset/webb/infrared-universe-the-crab-nebula/",
    sourceLabel: "NASA · The Crab’s spinning neutron star",
    additionalSources: [
      [
        "NASA / Hubble · Messier 1",
        "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/",
      ],
    ],
    color: "#80dcff",
    starType: "pulsar",
  },
  {
    id: "eta-carinae",
    name: "Eta Carinae",
    kind: "Massive binary star",
    description:
      "A nineteenth-century eruption threw material from this pair of massive stars into space. Two great lobes of gas and dust still expand around them.",
    facts: [
      ["Distance from Earth", "≈7,500 light-years"],
      ["Orbital period", "≈5.5 years"],
      ["Surrounding cloud", "Homunculus Nebula"],
    ],
    source: "https://science.nasa.gov/svs/mini-nebula/",
    sourceLabel: "NASA · Eta Carinae and the Homunculus",
    additionalSources: [
      [
        "NASA · Eta Carinae’s binary orbit",
        "https://science.nasa.gov/3d-resources/eta-carinae-homunculus-nebula-low-mass-loss-rate/",
      ],
    ],
    color: "#ffe6bf",
    starType: "binary",
    companion: { color: "#b9d6ff", ratio: 0.34 },
  },
  {
    id: "sirius-b",
    name: "Sirius B",
    kind: "White dwarf",
    companionOf: "sirius",
    description:
      "A core smaller than Earth moves around brilliant Sirius A. Hubble separated their light to study this hot stellar remnant.",
    facts: [
      ["Distance from Earth", "≈8.6 light-years"],
      ["Binary period", "≈50 years"],
      ["Companion", "Sirius A"],
      ["Constellation", "Canis Major"],
    ],
    source:
      "https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/",
    sourceLabel: "NASA / Hubble · Sirius B",
    color: "#c9e5ff",
    starType: "dwarf",
  },
  {
    id: "antares-b",
    name: "Antares B",
    kind: "Blue companion star",
    companionOf: "antares",
    description:
      "The red supergiant Antares sheds gas into space. Light from this blue companion makes some of that gas glow.",
    facts: [
      ["Distance from Earth", "≈550 light-years"],
      ["Companion", "Antares A"],
      ["Constellation", "Scorpius"],
    ],
    source:
      "https://science.nasa.gov/image-article/apod-2012-april-17-antares-and-clouds/",
    sourceLabel: "NASA · Antares and its clouds",
    color: "#a9d6ff",
    starType: "star",
  },
  {
    id: "eta-carinae-b",
    name: "Eta Carinae secondary",
    kind: "Massive companion star",
    companionOf: "eta-carinae",
    description:
      "Every five and a half years the two stars of Eta Carinae swing close together. The secondary’s fast wind cuts into the denser outflow from the primary.",
    facts: [
      ["Distance from Earth", "≈7,500 light-years"],
      ["Estimated mass", "≈30 solar masses"],
      ["Binary period", "≈5.5 years"],
      ["Constellation", "Carina"],
    ],
    source:
      "https://science.nasa.gov/3d-resources/eta-carinae-homunculus-nebula-low-mass-loss-rate/",
    sourceLabel: "NASA · Eta Carinae binary model",
    color: "#b9d6ff",
    starType: "star",
  },
  ...brightStars,
];

// Match the temperature endpoints to the radius solutions in identities.js.
// These are interferometric model fits, not resolved latitude maps.
const gravityDarkening = {
  vega: [10070, 8910, "Monnier et al. · Vega, model 3", "https://arxiv.org/pdf/1211.6055#page=13"],
  altair: [8450, 6860, "Monnier et al. · Altair, free β", "https://arxiv.org/pdf/0706.0867#page=11"],
  achernar: [17124, 12673, "Domiciano de Souza et al. · Achernar", "https://www.aanda.org/articles/aa/pdf/2014/09/aa24144-14.pdf#page=9"],
  regulus: [15400, 10314, "McAlister et al. · Regulus", "https://arxiv.org/pdf/astro-ph/0501261#page=44"],
};
for (const star of stars) {
  const fit = gravityDarkening[star.id];
  if (!fit) continue;
  const [pole, equator, label, url] = fit;
  star.gravityDarkening = { pole, equator };
  star.facts.push(
    ["Polar temperature (fit)", "≈" + pole.toLocaleString("en-US") + " K"],
    ["Equatorial temperature (fit)", "≈" + equator.toLocaleString("en-US") + " K"],
    ["Gravity darkening", "Cooler equator, brighter poles"],
  );
  (star.additionalSources ??= []).push([label, url]);
  star.credit = (star.credit ? star.credit + " " : "") +
    "The brightness gradient interpolates between model temperatures. Colors and surface detail are illustrative.";
}
