export const explorer = (path = "explorer") => "./#/" + path;
export const deepSky = (id) => "./cosmos.html#" + id;
export const earthDescent = "./atmosphere.html";
export const contentsPage = "./contents.html";
export const collectionsPage = contentsPage + "#collections";
export const beltLink = (number = "") => deepSky("sol?belt=" + number);

const entry = (label, href, keywords = "") => ({ label, href, keywords });

const home = [
  entry("Earth", explorer(), "home local region globe"),
  entry("Earth’s atmosphere", earthDescent, "Earth atmosphere · descent layers ionosphere geolocation"),
  entry("Earth surface", earthDescent + "#surface", "street level walk 3D terrain Kolkata location"),
  entry("Kolkata architecture", earthDescent + "?kolkata=memorial#surface", "Kolkata tour"),
];
const solar = [
  entry("Solar System", explorer("system/sol"), "sun solar orbits"),
  entry("Planets", deepSky("worlds"), "worlds"),
  entry("Moons", deepSky("moons"), "satellites"),
  entry("Main asteroid belt", beltLink(), "minor planets"),
  entry("Asteroids", deepSky("asteroids"), "small bodies"),
];
export const chapters = [
  {
    title: "Explore nearby", icon: "orbit",
    preview: "Earth, planets, moons and asteroids",
    entries: [...home, ...solar],
  },
  {
    title: "Stars & systems", icon: "systems",
    preview: "Exoplanets, star clusters and supernovae",
    entries: [
      entry("Stars", deepSky("stars")),
      entry("Exoplanet systems", deepSky("solar-neighborhood"), "nearby systems other stars"),
      entry("Star clusters", deepSky("clusters"), "open globular"),
      entry("Supernovae",deepSky("supernovae"),"exploding stars stellar remnants supernova"),
    ],
  },
  {
    title: "Deep universe", icon: "deep",
    preview: "Galaxies, black holes and cosmology",
    entries: [
      entry("Universe", deepSky("universe"), "deep sky overview"),
      entry("Milky Way", deepSky("milky-way"), "home galaxy"),
      entry("Local Group", deepSky("local-group"), "galaxy group"),
      entry("Galaxies", deepSky("galaxies")),
      entry("Black holes", deepSky("black-holes")),
      entry("Telescope views", deepSky("fields"), "deep fields hubble webb"),
      entry("Cosmology", deepSky("lambda-cdm"), "expansion models"),
    ],
  },
  {
    title: "Observe from Earth", icon: "night",
    preview: "Night Sky, Aligns, star chart and meteor showers",
    entries: [
      entry("Night Sky", deepSky("night-sky"), "local sky horizon"),
      entry("Aligns", "./aligns.html", "alignments planets moon close approach appulse conjunction calendar"),
      entry("Star Chart", deepSky("star-chart"), "constellations map"),
      entry("Meteor showers", explorer("phenomena"), "meteors phenomena"),
    ],
  },
];

const [, stellar, far, observe] = chapters.map((chapter) => chapter.entries);
export const scaleStops = [
  ["Earth", [...home, ...observe]],
  ["Solar System", solar],
  ["Nearby systems", [stellar[1], stellar[0]]],
  ["Milky Way", [far[1], stellar[2], stellar[3], far[4]]],
  ["Local Group", [far[2], entry("Andromeda", deepSky("andromeda")), far[3]]],
  ["Deep universe", [far[0], far[5], far[6]]],
];

export const collections = [
  ["Solar System", "./assets/textures/earth-poster.webp", solar],
  ["Stars & systems", "./assets/deep-sky/galactic-center.jpg", stellar.slice(0, 2)],
  ["Star clusters", "./assets/deep-sky/tarantula.webp", [
    stellar[2], ...[
      ["Pleiades", "pleiades"], ["Hyades", "hyades"], ["Messier 13", "m13"], ["R136", "r136"],
    ].map(([label, id]) => entry(label, deepSky(id))),
  ]],
  ["Supernovae", "./assets/deep-sky/sn-1987a-thumb.webp", [stellar[3],
    ...[["Cassiopeia A","cassiopeia-a"],["SN 1987A","sn-1987a"],["Crab Nebula","crab-nebula"],["Tycho’s remnant","tycho"],["Veil Nebula","veil"]].map(([label,id])=>entry(label,deepSky(id)))]],
  ["Galaxies & black holes", "./assets/deep-sky/andromeda-thumb.webp", far.slice(1, 5)],
  ["Telescope & cosmology", "./assets/deep-sky/smacs-0723-thumb.webp", [far[0], ...far.slice(5)]],
  ["Observe from Earth", "./assets/textures/stars.webp", [...observe, ...home.slice(1)]],
];
