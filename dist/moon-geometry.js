import { polarNote } from "./polar-surface.js";
// https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc
// Principal radii in kilometres. The longest equatorial radius is one
// render unit. No brightness-to-elevation inference from spacecraft mosaics.
export const moonRadii = {
  io: [1829.4, 1819.4, 1815.7],
  europa: [1562.6, 1560.3, 1559.5],
  ganymede: [2631.2, 2631.2, 2631.2],
  callisto: [2410.3, 2410.3, 2410.3],
  mimas: [207.8, 196.7, 190.6],
  enceladus: [256.6, 251.4, 248.3],
  dione: [563.4, 561.3, 559.6],
  rhea: [765, 763.1, 762.4],
  titan: [2575.15, 2574.78, 2574.47],
  iapetus: [745.7, 745.7, 712.1],
  miranda: [240.4, 234.2, 232.9],
  triton: [1352.6, 1352.6, 1352.6],
};
export function moonSource(id) {
  return [
    "NASA · " + id[0].toUpperCase() + id.slice(1) + " 3D model (VTAD)",
    "https://science.nasa.gov/resource/" + id + "-3d-model/",
  ];
}
export const shapeSource = [
  "JPL · Principal radii (PCK 11)",
  "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc",
];
// The comparison mosaics document observation limits. The textures
// themselves come from VTAD's packaged GLBs via scripts/moon-models.mjs.
const coverage = {
  io: [
    "Galileo’s Io mosaic combines several orbits. Volcanic activity can change the surface.",
    "Galileo’s Io mosaic", "photojournal/highest-resolution-mosaic-of-io",
  ],
  europa: [
    "NASA’s Europa comparison sets close Galileo images within coarser Voyager coverage.",
    "Europa at two resolutions", "science-research/europa-voyager-to-galileo-comparison",
  ],
  ganymede: [
    "NASA’s Ganymede map combines Galileo and both Voyager missions. Detail varies across the globe.",
    "Ganymede map", "photojournal/global-map-of-ganymede",
  ],
  callisto: [
    "Galileo photographed a gap in Voyager’s coverage of Callisto’s trailing hemisphere.",
    "Callisto coverage", "photojournal/view-of-callisto-from-voyager-and-galileo",
  ],
  mimas: [
    "The shape, texture and lighting detail come from NASA’s Mimas model. Its normal map changes shading without adding measured elevations.",
    "Cassini map of Mimas", "resource/mimas-global-map-june-2017",
  ],
  enceladus: [
    "NASA’s 2008 map of Enceladus fills gaps between Cassini images with Voyager views.",
    "Enceladus map", "photojournal/map-of-enceladus",
  ],
  dione: [
    "NASA’s October 2010 map of Dione uses Voyager images where Cassini coverage was missing.",
    "Dione map", "resource/map-of-dione-october-2010",
  ],
  rhea: [
    "Six Voyager images fill gaps near Rhea’s north pole in NASA’s November 2009 map.",
    "Rhea polar coverage", "resource/map-of-rhea-november-2009",
  ],
  titan: [
    "The golden globe shows Titan’s visible haze. It obscures the terrain below.",
    "Titan’s atmosphere", "resource/titan-complex-anti-greenhouse",
  ],
  iapetus: [
    "NASA’s May 2008 map of Iapetus includes Voyager gap fills and areas lit by reflected light from Saturn.",
    "Iapetus map", "resource/map-of-iapetus-may-2008",
  ],
  miranda: [
    polarNote("miranda"), "Miranda’s southern hemisphere", "photojournal/miranda-highest-resolution-color-picture",
  ],
  triton: [
    polarNote("triton"), "Voyager map of Triton", "resource/map-of-triton",
  ],
};
export function moonSources(id) {
  if (!moonRadii[id]) return [];
  const [, title, path] = coverage[id];
  return [
    moonSource(id),
    ...(id === "mimas" ? [] : [shapeSource]),
    ["NASA · " + title, "https://science.nasa.gov/" + path + "/"],
  ];
}
export function moonNote(id) {
  if (!moonRadii[id]) return "";
  if (id === "mimas") return coverage[id][0];
  const model = "The model uses JPL radii and a NASA VTAD texture. ";
  const limit = polarNote(id)
    ? " The boundary follows blank pixels in the texture and only approximates the imaging limit."
    : id === "titan" ? "" : " The model has no measured relief.";
  return model + coverage[id][0] + limit;
}
// Local coordinates are east, north and the reference meridian toward the
// viewer. Rows map them to screen right, screen up and camera depth.
export function basis({ yaw, lat, roll }) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    s = Math.sin(lat),
    c = Math.cos(lat),
    u = Math.cos(roll),
    v = Math.sin(roll);
  return [
    a * u + b * s * v,
    -c * v,
    -b * u + a * s * v,
    a * v - b * s * u,
    c * u,
    -b * v - a * s * u,
    b * c,
    s,
    a * c,
  ];
}
export function ellipsoid(id, cols = 144) {
  const [a, b, c] = moonRadii[id] || [1, 1, 1],
    ry = c / a,
    rx = b / a;
  const rows = cols / 2;
  const vertex = new Float32Array((rows + 1) * (cols + 1) * 8);
  const indices = [];
  for (let j = 0; j <= rows; j++) {
    const phi = Math.PI * (0.5 - j / rows);
    for (let i = 0; i <= cols; i++) {
      const theta = 2 * Math.PI * (i / cols - 0.5),
        x = Math.sin(theta) * Math.cos(phi),
        y = Math.sin(phi),
        z = Math.cos(theta) * Math.cos(phi);
      const k = j * (cols + 1) + i;
      const r = 1 / Math.hypot(x / rx, y / ry, z);
      vertex.set(
        [
          rx * x,
          ry * y,
          z,
          (r * x) / rx,
          (r * y) / ry,
          r * z,
          i / cols,
          j / rows,
        ],
        8 * k,
      );
      if (j < rows && i < cols) {
        if (j > 0) indices.push(k, k + cols + 1, k + 1);
        if (j < rows - 1) indices.push(k + 1, k + cols + 1, k + cols + 2);
      }
    }
  }
  return { vertex, index: Uint16Array.from(indices) };
}
export function unpackMimas({ vertices, triangles }) {
  const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
  const data = new DataView(bytes(vertices).buffer);
  const vertex = new Float32Array((data.byteLength / 13) * 8);
  for (let k = 0, i = 0; k < data.byteLength; k += 13, i += 8) {
    for (let j = 0; j < 3; j++) {
      vertex[i + j] = data.getInt16(k + j * 2, true) / (128 * 209);
      vertex[i + 3 + j] = data.getInt8(k + 6 + j) / 127;
    }
    for (let j = 0; j < 2; j++)
      vertex[i + 6 + j] = data.getUint16(k + 9 + j * 2, true) / 65535;
  }
  const indexBytes = new DataView(bytes(triangles).buffer);
  const index = Uint16Array.from(
    { length: indexBytes.byteLength / 2 },
    (_, i) => indexBytes.getUint16(i * 2, true),
  );
  return { vertex, index };
}
