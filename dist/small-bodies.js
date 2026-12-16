// Reference radii and mean elements from JPL. Sidereal periods are rounded to
// match the NASA satellite fact sheets. Image keys point at NASA's archive.
const solar = "https://science.nasa.gov/";
const radii = "https://ssd.jpl.nasa.gov/sats/phys_par/";
const elements = "https://ssd.jpl.nasa.gov/sats/elem/";
const jpl = "NASA/JPL";
const ssi = "NASA/JPL-Caltech/Space Science Institute";
const mro = "NASA/JPL-Caltech/University of Arizona";
const near = "NASA/JHUAPL";
const fmt = (number) =>
  number.toLocaleString("en-US", { maximumFractionDigits: 5 });
const sheets = {
  jupiter: "jovian",
  saturn: "saturnian",
  uranus: "uranian",
  neptune: "neptunian",
};
// The comparison image is separate from the resampled model texture.
const voyagerPhotos = {
  miranda: {
    imageSource: "https://science.nasa.gov/photojournal/mirandas-icy-face/",
    medium: "Voyager 2 · PIA18185",
    evidence: "Full image shows the Voyager 2 narrow-angle view from 24 January 1986. Drag the model to compare its map with this photograph",
  },
  triton: {
    imageSource: "https://science.nasa.gov/resource/global-color-mosaic-of-triton/",
    medium: "Voyager 2 · PIA00317",
    evidence: "Full image shows a reduced mosaic from the 1989 flyby. The orange, violet and ultraviolet filters are displayed as red, green and blue. These are synthesized colors",
  },
};
function observation(id, mission, credit, source, archive) {
  const path = "./assets/bodies/" + id;
  return {
    image: path + ".jpg",
    thumb: path + "-thumb.jpg",
    credit,
    mission,
    medium: mission + " observation",
    imageSource: archive
      ? "https://images.nasa.gov/details/" + archive
      : source,
    evidence:
      "Drag to rotate the model. Full image opens the spacecraft observation at its original framing. The map enlarges small objects",
    ...voyagerPhotos[id],
  };
}
function moon(
  name,
  host,
  radius,
  axis,
  period,
  density,
  mission,
  credit,
  description,
  archive,
) {
  const id = name.toLowerCase(),
    parent = host.toLowerCase();
  const source = solar + parent + "/moons/" + id + "/";
  const additionalSources = [
    ["JPL · Satellite radii and densities", radii],
    ["JPL · Mean elements", elements],
  ];
  const previewSource =
    id === "titan"
      ? "https://science.nasa.gov/photojournal/titan-in-natural-color/"
      : undefined;
  if (previewSource)
    additionalSources.push([
      "Titan preview · Cassini · " + credit,
      previewSource,
    ]);
  if (sheets[parent])
    additionalSources.push([
      "NASA · Satellite orbits",
      "https://nssdc.gsfc.nasa.gov/planetary/factsheet/" +
        sheets[parent] +
        "satfact.html",
    ]);
  return {
    id,
    name,
    parent,
    previewSource,
    category: "moons",
    satellite: true,
    children: [],
    kind: "Moon of " + host,
    description,
    sizeKm: 2 * radius,
    period,
    axis,
    facts: [
      ["Mean diameter", fmt(2 * radius) + " km"],
      ["Orbital period", fmt(period) + " days"],
      ["Orbits", host],
      ["Semimajor axis", fmt(axis) + " km"],
      ["Mean density", fmt(density) + " g/cm³"],
      ["Orbit direction", id === "triton" ? "Retrograde" : "Prograde"],
      ["Spacecraft", mission],
    ],
    source,
    sourceLabel: "NASA · " + name,
    additionalSources,
    ...observation(id, mission, credit, source, archive),
  };
}
export const satellites = [
  moon(
    "Phobos",
    "Mars",
    11.08,
    9375,
    0.3189,
    1.872,
    "MRO",
    mro,
    "Phobos travels around Mars faster than the planet turns. Its orbit is slowly shrinking, drawing this grooved moon closer to Mars.",
    "PIA10368",
  ),
  moon(
    "Deimos",
    "Mars",
    6.2,
    23457,
    1.2624,
    1.471,
    "MRO",
    mro,
    "A blanket of loose debris softens the outlines of Deimos’s craters. The Mars Reconnaissance Orbiter recorded this enhanced-color view.",
  ),
  moon(
    "Io",
    "Jupiter",
    1821.49,
    421800,
    1.76914,
    3.528,
    "Galileo",
    "NASA/JPL/University of Arizona",
    "Jupiter’s gravity flexes Io as it orbits. The heat feeds hundreds of volcanoes that continually change the moon’s surface.",
    "PIA02308",
  ),
  moon(
    "Europa",
    "Jupiter",
    1560.8,
    671100,
    3.55118,
    3.013,
    "Galileo",
    "NASA/JPL-Caltech/SETI Institute",
    "Bands of fractured ice cross Europa. Magnetic measurements point to a salty ocean beneath the crust.",
    "PIA19048",
  ),
  moon(
    "Ganymede",
    "Jupiter",
    2631.2,
    1070400,
    7.15455,
    1.942,
    "Galileo",
    jpl,
    "Ganymede is larger than Mercury. Its own magnetic field forms a small magnetosphere within Jupiter’s much larger one.",
    "PIA00716",
  ),
  moon(
    "Callisto",
    "Jupiter",
    2410.3,
    1882700,
    16.68902,
    1.834,
    "Galileo",
    "NASA/JPL/DLR",
    "Bright impact scars cover Callisto’s dark surface. Concentric rings around the Valhalla basin record one particularly large collision.",
    "PIA03456",
  ),
  moon(
    "Mimas",
    "Saturn",
    198.2,
    186000,
    0.9424,
    1.15,
    "Cassini",
    "NASA/JPL/Space Science Institute",
    "The crater Herschel cuts across nearly a third of Mimas’s diameter. Its central peak rises several kilometers above the crater floor.",
  ),
  moon(
    "Enceladus",
    "Saturn",
    252.1,
    238400,
    1.3702,
    1.61,
    "Cassini",
    "NASA/JPL/Space Science Institute",
    "Sunlight catches jets of water vapor and ice spraying from fractures near the south pole. Some of that ice escapes and feeds Saturn’s E ring.",
  ),
  moon(
    "Dione",
    "Saturn",
    561.4,
    377700,
    2.7369,
    1.478,
    "Cassini",
    ssi,
    "The pale streaks on Dione’s trailing side resolve into bright ice cliffs along fractures. This moon completes one orbit for about every two by Enceladus.",
  ),
  moon(
    "Rhea",
    "Saturn",
    763.5,
    527200,
    4.5175,
    1.237,
    "Cassini",
    "NASA/JPL/Space Science Institute",
    "Craters overlap across the icy plains of Rhea, Saturn’s second-largest moon. Cassini detected a thin exosphere of oxygen and carbon dioxide.",
  ),
  moon(
    "Titan",
    "Saturn",
    2574.76,
    1221900,
    15.9455,
    1.881,
    "Cassini",
    "NASA/JPL/Space Science Institute",
    "An orange haze hides Titan’s surface. Beneath the haze, methane falls as rain and fills lakes and seas with liquid hydrocarbons.",
  ),
  moon(
    "Iapetus",
    "Saturn",
    734.3,
    3561700,
    79.331,
    1.089,
    "Cassini",
    ssi,
    "Two views of one moon reveal a dark leading side and a much brighter icy side. A mountain ridge traces part of the equator.",
  ),
  moon(
    "Miranda",
    "Uranus",
    235.8,
    129846,
    1.41348,
    1.178,
    "Voyager 2",
    "NASA/JPL-Caltech",
    "Ridges and deep canyons cut through Miranda’s patchwork terrain. Voyager 2 photographed this small moon during its 1986 flyby.",
  ),
  moon(
    "Triton",
    "Neptune",
    1352.6,
    354800,
    5.87685,
    2.065,
    "Voyager 2",
    "NASA/JPL/USGS",
    "Triton travels opposite Neptune’s rotation, a clue that Neptune captured it. Voyager 2 observed plumes rising above its frozen surface.",
  ),
];
// JPL Small-Body Database. The diameter is an effective size, not the
// end-to-end span of an elongated object. The osculating periods can change.
function asteroid(
  name,
  number,
  group,
  diameter,
  axis,
  period,
  rotation,
  eccentricity,
  mission,
  credit,
  description,
  archive,
) {
  const id = name.toLowerCase();
  const source =
    solar +
    (id === "gaspra"
      ? "resource/ida-and-gaspra/"
      : "solar-system/asteroids/" + number + "-" + id + "/");
  return {
    id,
    name,
    category: "asteroids",
    asteroid: true,
    parent: "asteroids",
    children: [],
    kind: group + " asteroid",
    sizeKm: diameter,
    period,
    description,
    number,
    facts: [
      ["Effective diameter", fmt(diameter) + " km"],
      ["Orbital period", "≈" + fmt(period) + " days"],
      ["Number", String(number)],
      ["Orbit class", group],
      ["Semimajor axis", axis + " AU"],
      ["Rotation period", fmt(rotation) + " h"],
      ["Eccentricity", String(eccentricity)],
      ["Spacecraft", mission],
    ],
    source,
    sourceLabel: "NASA · " + name,
    additionalSources: [
      [
        "JPL · Small-Body Database",
        "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=" + number,
      ],
      [
        "JPL · Data record",
        "https://ssd-api.jpl.nasa.gov/sbdb.api?des=" + number + "&phys-par=1",
      ],
    ],
    ...observation(id, mission, credit, source, archive),
  };
}
export const asteroids = [
  asteroid(
    "Vesta",
    4,
    "Main-belt",
    522.77,
    2.36,
    1330,
    5.342,
    0.0902,
    "Dawn",
    "NASA/JPL-Caltech/UCLA/MPS/DLR/IDA",
    "Vesta melted and separated into layers early in its history. A huge impact excavated the Rheasilvia basin near its south pole.",
  ),
  asteroid(
    "Bennu",
    101955,
    "Near-Earth",
    0.48444,
    1.13,
    437,
    4.296,
    0.204,
    "OSIRIS-REx",
    "NASA/Goddard/University of Arizona",
    "Bennu is a loose collection of boulders and smaller fragments held together by gravity. OSIRIS-REx delivered a sample to Earth in 2023.",
  ),
  asteroid(
    "Eros",
    433,
    "Near-Earth",
    16.84,
    1.46,
    643,
    5.27,
    0.223,
    "NEAR Shoemaker",
    near,
    "Eros was the first asteroid orbited by a spacecraft. NEAR Shoemaker finished its mission by touching down on the rocky surface in 2001.",
  ),
  asteroid(
    "Ida",
    243,
    "Main-belt",
    32,
    2.86,
    1770,
    4.634,
    0.0461,
    "Galileo",
    jpl,
    "The small point beside Ida is Dactyl. Galileo’s flyby provided the first direct evidence of a moon orbiting an asteroid.",
  ),
  asteroid(
    "Gaspra",
    951,
    "Main-belt",
    12.2,
    2.21,
    1200,
    7.042,
    0.174,
    "Galileo",
    "NASA/JPL/USGS",
    "In 1991 Galileo flew past Gaspra on its way to Jupiter. This was the first close spacecraft encounter with an asteroid.",
    "PIA00119",
  ),
  asteroid(
    "Mathilde",
    253,
    "Main-belt",
    52.8,
    2.65,
    1570,
    417.7,
    0.264,
    "NEAR Shoemaker",
    jpl,
    "Mathilde takes more than 17 Earth days to turn once. Its enormous impact craters survived on a body with a very low bulk density.",
  ),
];
