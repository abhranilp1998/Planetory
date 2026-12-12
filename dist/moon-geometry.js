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
export function moonNote(id) {
  if (!moonRadii[id]) return "";
  if (id === "mimas")
    return "The 3D shape, crater relief and surface maps come from NASA’s Mimas model.";
  return (
    "The 3D model uses JPL radii and a NASA VTAD surface map." +
    (id === "miranda"
      ? " The grid marks terrain missing from the Voyager 2 map. The opening view looks toward the south pole."
      : id === "titan"
        ? " Haze obscures the surface of Titan."
        : " Map detail varies with spacecraft coverage.")
  );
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
