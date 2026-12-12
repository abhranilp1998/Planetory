// Build-time conversion of NASA VTAD glTF models, downloaded separately.
// Usage: node scripts/moon-models.mjs <directory-of-glbs> with sharp installed.
// Original links: https://science.nasa.gov/resource/<lowercase-name>-3d-model/
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
const src = process.argv[2],
  dest = "dist/assets/models";
const files = [
  "Callisto_1_4821.glb",
  "Dione_1_1123.glb",
  "Enceladus_1_504.glb",
  "Europa_1_3138.glb",
  "Ganymede_1_5268.glb",
  "Iapetus_1_1471.glb",
  "Io_1_3643.glb",
  "Mimas_1_1000.glb",
  "Miranda_1_472.glb",
  "Rhea_1_1529.glb",
  "Titan_1_5150.glb",
  "Triton_1_2707.glb",
];
await fs.mkdir(dest, { recursive: true });
async function convert(source, name, width, q) {
  await sharp(source)
    .resize({ width, withoutEnlargement: true })
    .removeAlpha()
    .webp({ quality: q, effort: 5 })
    .toFile(path.join(dest, name + ".webp"));
}
for (const file of files) {
  const id = file.split("_")[0].toLowerCase();
  const raw = await fs.readFile(path.join(src, file));
  if (raw.readUInt32LE(8) !== raw.length || raw.readUInt32LE(4) !== 2)
    throw Error("Incomplete glTF " + file);
  const size = raw.readUInt32LE(12);
  const model = JSON.parse(raw.subarray(20, 20 + size));
  const bytes = (idx) => {
    const v = model.bufferViews[idx];
    const start = 28 + size + (v.byteOffset || 0);
    return raw.subarray(start, start + v.byteLength);
  };
  const image = (idx) =>
    bytes(model.images[model.textures[idx].source].bufferView);
  const mat = model.materials[0];
  const surface = image(mat.pbrMetallicRoughness.baseColorTexture.index);
  await convert(surface, id, 2048, 88);
  await convert(surface, id + "-small", 256, 79);
  if (id === "mimas") {
    // Keep the original concave shape, UV atlas and topology of Mimas.
    const mesh = model.meshes[0].primitives[0],
      a = mesh.attributes;
    const values = (i) => {
      const v = model.accessors[i],
        b = bytes(v.bufferView);
      if (
        v.byteOffset ||
        model.bufferViews[v.bufferView].byteStride ||
        v.componentType !== 5126
      )
        throw Error("Unexpected vertex layout");
      return new Float32Array(
        b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
      );
    };
    const pos = values(a.POSITION),
      uv = values(a.TEXCOORD_0),
      normals = values(a.NORMAL);
    const vertices = Buffer.alloc((pos.length / 3) * 13);
    for (let i = 0; i < pos.length / 3; i++) {
      for (let j = 0; j < 3; j++) {
        // Model +Z becomes north, +X faces the observer.
        const k = 3 * i + ((j + 1) % 3);
        vertices.writeInt16LE(Math.round(pos[k] * 128), 13 * i + 2 * j);
        vertices.writeInt8(Math.round(normals[k] * 127), 13 * i + 6 + j);
      }
      for (let j = 0; j < 2; j++)
        vertices.writeUInt16LE(
          Math.round(uv[i * 2 + j] * 65535),
          13 * i + 9 + j * 2,
        );
    }
    const ia = model.accessors[mesh.indices];
    if (ia.componentType !== 5123 || ia.byteOffset)
      throw Error("Unexpected index layout");
    const encoded = (b) => JSON.stringify(b.toString("base64"));
    await fs.writeFile(
      "dist/mimas-mesh.js",
      "// NASA VTAD · Mimas_1_1000.glb, quantized by scripts/moon-models.mjs\nexport const vertices=" +
        encoded(vertices) +
        ";\nexport const triangles=" +
        encoded(bytes(ia.bufferView)) +
        ";\n",
    );
    await convert(image(mat.normalTexture.index), "mimas-normal", 1024, 92);
  }
}
for (const name of [
  "earth",
  "mars",
  "mercury",
  "venus",
  "saturn",
  "jupiter",
  "uranus",
  "neptune",
  "moon",
]) {
  await convert(
    "dist/assets/textures/" + name + ".webp",
    name + "-small",
    256,
    81,
  );
}
