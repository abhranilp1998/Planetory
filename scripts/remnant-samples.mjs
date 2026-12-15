// Usage and source checksums are in research/remnants.md and remnant-files.json.
// One-time offline conversion. The browser ships no STL reader or Draco decoder.
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const source = resolve(process.argv[2]);
const require = createRequire(source + "/package.json");
const manifest = JSON.parse(read("research/remnant-files.json", "utf8"));
const draco = await require("draco3d").createDecoderModule({});
let seed = 0x1987a;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function get(file) {
  const data = read(resolve(source, file));
  if (createHash("sha256").update(data).digest("hex") !== manifest[file].sha256)
    throw Error("Source checksum failed for " + file);
  return data;
}
function glb(data) {
  const len = data.readUInt32LE(12),
    doc = JSON.parse(data.subarray(20, 20 + len));
  const info =
    doc.meshes[0].primitives[0].extensions.KHR_draco_mesh_compression;
  const view = doc.bufferViews[info.bufferView],
    offset = 28 + len + (view.byteOffset || 0);
  const src = new draco.DecoderBuffer(),
    decoder = new draco.Decoder(),
    mesh = new draco.Mesh();
  const attr = new draco.DracoFloat32Array(),
    face = new draco.DracoInt32Array();
  try {
    src.Init(
      new Int8Array(data.buffer, data.byteOffset + offset, view.byteLength),
      view.byteLength,
    );
    if (!decoder.DecodeBufferToMesh(src, mesh).ok())
      throw Error("Invalid glTF geometry");
    const position = decoder.GetAttributeByUniqueId(
      mesh,
      info.attributes.POSITION,
    );
    decoder.GetAttributeFloatForAllPoints(mesh, position, attr);
    const out = new Float32Array(mesh.num_faces() * 9);
    for (let i = 0; i < mesh.num_faces(); i++) {
      decoder.GetFaceFromMesh(mesh, i, face);
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 3; k++)
          out[9 * i + 3 * j + k] = attr.GetValue(face.GetValue(j) * 3 + k);
    }
    return out;
  } finally {
    for (const obj of [src, decoder, mesh, attr, face]) draco.destroy(obj);
  }
}
function stl(data) {
  const count = data.readUInt32LE(80);
  if (data.length !== 84 + 50 * count) throw Error("Incomplete STL");
  const out = new Float32Array(count * 9);
  for (let t = 0; t < count; t++)
    for (let i = 0; i < 9; i++)
      out[t * 9 + i] = data.readFloatLE(96 + 50 * t + i * 4);
  return out;
}
// Stratify by physical triangle area to avoid overexposing tessellated regions.
// Discard only the flat printing seam of the two Tycho halves.
function sample(file, n, transform, tycho = false) {
  const tris = file.endsWith(".stl") ? stl(get(file)) : glb(get(file));
  const area = new Float64Array(tris.length / 9);
  let total = 0;
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i + 3] - tris[i],
      ay = tris[i + 4] - tris[i + 1],
      az = tris[i + 5] - tris[i + 2];
    const bx = tris[i + 6] - tris[i],
      by = tris[i + 7] - tris[i + 1],
      bz = tris[i + 8] - tris[i + 2];
    if (!tycho || Math.max(tris[i + 2], tris[i + 5], tris[i + 8]) > 0.001)
      total += Math.hypot(
        ay * bz - az * by,
        az * bx - ax * bz,
        ax * by - ay * bx,
      );
    area[i / 9] = total;
  }
  const bytes = Buffer.alloc(4 * n);
  function quantize(v, bits) {
    if (!Number.isFinite(v) || Math.abs(v) >= 0.5)
      throw Error(file + " sample out of bounds " + v);
    return Math.round((v + 0.5) * ((1 << bits) - 1));
  }
  let face = 0;
  for (let i = 0; i < n; i++) {
    const aim = ((i + random()) / n) * total;
    while (area[face] <= aim) face++;
    const a = Math.sqrt(random()),
      b = random();
    const at = (k) =>
      tris[face * 9 + k] * (1 - a) +
      tris[face * 9 + k + 3] * a * (1 - b) +
      tris[face * 9 + k + 6] * a * b;
    const [x, y, z] = transform(at(0), at(1), at(2));
    const bits =
      (quantize(x, 11) | (quantize(y, 11) << 11) | (quantize(z, 10) << 22)) >>>
      0;
    const j = Math.floor(random() * (i + 1)) * 4;
    bytes.writeUInt32LE(bytes.readUInt32LE(j), i * 4);
    bytes.writeUInt32LE(bits, j);
  }
  return bytes;
}
function save(id, parts) {
  for (const preview of [true, false]) {
    const packets = parts.map((b) =>
      (preview ? b.subarray(0, b.length / 16) : b).toString("base64"),
    );
    write(
      "dist/assets/remnants/" + id + (preview ? "-preview" : "") + ".js",
      "// Derived from NASA 3D Resources. See research/remnants.md.\nexport default " +
        JSON.stringify(packets) +
        ";\n",
    );
  }
}
save("crab-nebula", [
  sample("crab-nebula0.glb", 196608, (x, y, z) => [x / 389, y / 389, z / 389]),
]);
save("cassiopeia-a", [
  sample("cassiopeia-a-supernova0.glb", 262144, (x, y, z) => [
    x / 20.8,
    y / 20.8,
    z / 20.8,
  ]),
]);
const angle = (43 * Math.PI) / 180,
  c = Math.cos(angle),
  s = Math.sin(angle);
save("sn-1987a", [
  sample("sn-1987a0.stl", 196608, (x, y, z) => [
    x * 1.97,
    (y * c - z * s) * 1.97,
    (y * s + z * c) * 1.97,
  ]),
]);
save(
  "tycho",
  [0, 1, 2, 3].map((i) =>
    sample(
      "tycho-supernova-remnant" + i + ".stl",
      65536,
      (x, y, z) =>
        i < 2
          ? [(x + 37.78) / 106, (y - 20.44) / 106, z / 106]
          : [(42.22 - x) / 106, (y + 35.1) / 106, -z / 106],
      true,
    ),
  ),
);
