// Focus points are landmarks in the full, uncropped WebP files shipped with
// this release, measured in pixels from their upper left corner. Each stop
// keeps its text and its position together. Recheck both if an image changes.
const nasa = "https://science.nasa.gov/";
const messier =
  nasa +
  "mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-";
const guides = new Map();

function guide(id, width, height, label, url, stops) {
  guides.set(id, {
    features: stops.map(([, , name, text]) => [name, text]),
    focus: stops.map(([x, y]) => [x / width, y / height]),
    source: [label, url],
  });
}

guide(
  "milky-way",
  1600,
  1600,
  "NASA · Spitzer reconstruction",
  nasa + "photojournal/our-milky-way-gets-a-makeover-artist-concept/",
  [
    [
      800,
      800,
      "Stellar bar",
      "The golden oval shows a long bar of stars. An artist used Spitzer data to picture our galaxy from above.",
    ],
    [
      917,
      691,
      "Arm junction",
      "Follow the bright bend at the bar’s tip. This model connects each end to a major spiral arm.",
    ],
    [
      772,
      531,
      "Fainter arm",
      "Between the bright arcs, a thinner strand traces gas and scattered regions where stars form.",
    ],
  ],
);

guide(
  "andromeda",
  1600,
  1600,
  "NASA · GALEX view of M31",
  nasa + "photojournal/andromeda-galaxy/",
  [
    [
      731,
      783,
      "Old stellar bulge",
      "The warm glow at the center comes from an older population. GALEX mapped near-ultraviolet light to red.",
    ],
    [
      995,
      1110,
      "Blue star clouds",
      "Hot young stars shine in far-ultraviolet light. Follow the blue patches around Andromeda’s almost ring-shaped arms.",
    ],
    [
      1006,
      520,
      "Companion M110",
      "This small oval is another galaxy. Its core shines in far-ultraviolet light inside a halo of older stars.",
    ],
  ],
);

guide(
  "triangulum",
  1600,
  1600,
  "NASA · GALEX view of M33",
  nasa + "photojournal/anatomy-of-a-triangulum/",
  [
    [
      605,
      623,
      "Hot young stars",
      "The bright knot marks a stellar nursery. Much of this ultraviolet light comes from the atmospheres of hot stars.",
    ],
    [
      1062,
      878,
      "Open spiral",
      "Trace the broken curve of blue-white patches. The moderate tilt of M33 lets us see deep into its disk.",
    ],
    [
      696,
      136,
      "Outer clusters",
      "Follow the arm into the faint outskirts. Ultraviolet light picks out recent star formation far from the center.",
    ],
  ],
);

guide(
  "lmc",
  1024,
  640,
  "NASA Goddard · Swift mosaic",
  "https://svs.gsfc.nasa.gov/11293/",
  [
    [
      268,
      180,
      "Tarantula Nebula",
      "The brilliant patch marks the most active stellar nursery in the Local Group of galaxies.",
    ],
    [
      678,
      241,
      "Ultraviolet knots",
      "Swift’s ultraviolet filters make the hottest stars stand out. Stars like the Sun look faint at these wavelengths.",
    ],
    [
      440,
      78,
      "Mosaic edge",
      "The scalloped edge marks the limits of the survey. Swift’s team stitched together 2,200 exposures.",
    ],
  ],
);

guide(
  "whirlpool",
  1280,
  888,
  "ESA/Hubble · Whirlpool and companion",
  "https://esahubble.org/images/heic0506a/",
  [
    [
      491,
      431,
      "Yellow nucleus",
      "Older stars dominate the warm center. Follow its light outward until you meet the first dark dust lane.",
    ],
    [
      796,
      299,
      "Pink nurseries",
      "Gas compressed along the spiral arms forms new stars. Look for blue clusters emerging beside the glowing pink clouds.",
    ],
    [
      1065,
      272,
      "Companion NGC 5195",
      "Dark strands cross a second galaxy. The Whirlpool’s arm passes in front of its smaller neighbor.",
    ],
  ],
);

guide("sombrero", 1280, 717, "NASA/Hubble · M104", messier + "104/", [
  [
    388,
    362,
    "Dust across the disk",
    "Look closely at the dark band. Separate strands of dust overlap as we look almost along the disk.",
  ],
  [
    636,
    359,
    "White bulge",
    "Starlight extends far above and below the thin disk, giving the Sombrero its distinctive outline.",
  ],
  [
    937,
    385,
    "Far rim",
    "Trace the faint curve behind the bulge. The slight tilt reveals the far side of the dusty disk.",
  ],
]);

guide("pinwheel", 1280, 1001, "NASA/Hubble · M101", messier + "101/", [
  [
    627,
    511,
    "Face-on core",
    "Start at the pale center. Our view from above the disk makes it easy to trace the arms outward.",
  ],
  [
    204,
    660,
    "Giant nursery",
    "This brilliant patch is one of the Pinwheel’s many birthplaces of stars. New clusters form inside giant clouds of molecular hydrogen.",
  ],
  [
    831,
    767,
    "Blue clusters",
    "Follow the scattered blue knots along the arm. Hot young stars light up this part of the spiral.",
  ],
]);

guide(
  "centaurus-a",
  1280,
  1252,
  "ESO · Centaurus A",
  "https://www.eso.org/public/news/eso1221/",
  [
    [
      650,
      659,
      "Torn dust band",
      "The ragged silhouette may be the remains of a spiral galaxy torn apart in a merger.",
    ],
    [
      715,
      792,
      "Elliptical glow",
      "Compare the smooth light beyond the band with its broken edge. A vast population of cool, old stars produces this glow.",
    ],
    [
      406,
      498,
      "Inner filaments",
      "Faint pink threads lie roughly 30,000 light-years from the nucleus. Young stars form here along the direction of the radio jet.",
    ],
  ],
);

guide(
  "m87",
  1280,
  1025,
  "ESA/Hubble · M87 and its jet",
  "https://esahubble.org/images/heic2411b/",
  [
    [
      608,
      513,
      "Jet origin",
      "Trace the thin blue line back to the nucleus. Plasma streams out from near the supermassive black hole M87*.",
    ],
    [
      836,
      423,
      "Knots in the jet",
      "The jet brightens and bends along its path. This Hubble image follows the plasma for about 3,000 light-years.",
    ],
    [
      488,
      650,
      "Diffuse starlight",
      "The fading amber glow comes from trillions of stars. Thousands of compact star clusters also orbit in M87.",
    ],
  ],
);

guide(
  "sculptor",
  1280,
  852,
  "ESO · VISTA infrared view",
  "https://www.eso.org/public/images/eso1025a/",
  [
    [
      621,
      426,
      "Starburst core",
      "Look for the compact glow at the center. Sculptor is forming stars at an unusually high rate.",
    ],
    [
      462,
      391,
      "Dusty spiral arm",
      "Thin, mottled lanes still mark the arms. Infrared light passes through much of the dust that obscures them in visible light.",
    ],
    [
      770,
      453,
      "Cooler stars",
      "Follow the faint sweep of the disk. VISTA’s infrared filters reveal cool red stars usually hidden by dust.",
    ],
  ],
);

guide("cigar", 1280, 997, "NASA/Hubble · M82", messier + "82/", [
  [
    677,
    473,
    "Burst of star formation",
    "Gravity from nearby M81 helped trigger intense star formation in this bright central region.",
  ],
  [
    474,
    553,
    "Dark streaks",
    "Clumps of dust and gas block parts of the blue-white stellar disk. Look for dark branches against its light.",
  ],
  [
    744,
    693,
    "Galactic wind",
    "Red filaments spread away from the disk. Energy from young stars drives gas outward. Red maps hydrogen and infrared light.",
  ],
]);

guide(
  "bodes",
  1280,
  860,
  "NASA/Hubble · Inside M81",
  nasa + "asset/hubble/detailed-images-of-spiral-galaxy-m81/",
  [
    [
      671,
      339,
      "Inner dust lanes",
      "Faint brown curves interrupt the pale bulge. These narrow lanes of dust wind almost to the nucleus.",
    ],
    [
      445,
      523,
      "Chain of nurseries",
      "Follow the string of bright knots along the arm. M81 forms stars in separate pockets along this curve.",
    ],
    [
      1009,
      389,
      "Young associations",
      "Blue points gather along a dusty arm. These hot, massive stars live for only a small fraction of M81’s age.",
    ],
  ],
);

guide(
  "cartwheel",
  1460,
  1344,
  "NASA/Webb · Cartwheel",
  nasa + "asset/webb/cartwheel-galaxy-nircam-and-miri-composite-image/",
  [
    [
      874,
      711,
      "Inner ring",
      "Find the small oval around the bright core. A collision about 400 million years ago set two rings expanding.",
    ],
    [
      967,
      582,
      "Dust spokes",
      "Webb maps mid-infrared light to red. Glowing dust rich in hydrocarbons traces the remains of earlier spiral arms.",
    ],
    [
      1074,
      948,
      "Outer ring",
      "The expanding rim contains young stars. Look for blue points among the dusty red knots in this infrared composite.",
    ],
  ],
);

guide(
  "stephans-quintet",
  1460,
  1400,
  "NASA/Webb · Stephan’s Quintet",
  nasa + "asset/webb/stephans-quintet-nircam-and-miri-composite-image/",
  [
    [
      493,
      605,
      "Foreground spiral",
      "NGC 7320 looks unusually grainy. At about 40 million light-years away, it is far closer than the other four galaxies.",
    ],
    [
      981,
      597,
      "Shock front",
      "Look for gold and red arcs beside the central pair. NGC 7318B drives shock waves through gas between the galaxies.",
    ],
    [
      822,
      422,
      "Active nucleus",
      "The bright center of NGC 7319 harbors a supermassive black hole actively drawing in material.",
    ],
  ],
);

guide(
  "ngc-1300",
  1280,
  730,
  "NASA/Hubble · NGC 1300",
  nasa + "image-detail/ngc-1300/",
  [
    [
      456,
      282,
      "Stellar bar",
      "A straight band of stars crosses the center. Threadlike lanes of dust run along the bar.",
    ],
    [
      912,
      425,
      "Bend in the arm",
      "Follow the sharp turn where the bar ends. The spiral arms start at the two tips, well away from the nucleus.",
    ],
    [
      624,
      345,
      "Spiral within a spiral",
      "Zoom in on the tiny curl inside the core. This inner spiral measures about 3,300 light-years across.",
    ],
  ],
);

export function galaxyGuide(id) {
  return guides.get(id) ?? null;
}
