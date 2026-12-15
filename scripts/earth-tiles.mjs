// Usage: install sharp 0.34.5 and pass the original NASA JPEG as the argument.
// https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/
// July 2004, global 2 km/pixel, world.topo.200407.3x21600x10800.jpg
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";

const source = await readFile(process.argv[2]);
assert.equal(
  createHash("sha256").update(source).digest("hex"),
  "40a42c4511ccfbcdc6928d026a50da190e718772c7e6141ebd4ee9dbe946eda8",
);
const out = resolve("dist/assets/textures/blue-marble");
await mkdir(out, { recursive: true });
const { data, info } = await sharp(source)
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
assert.deepEqual([width, height, channels], [21600, 10800, 3]);
// Include one adjacent texel on each side for bilinear filtering. Longitude
// wraps around the date line while latitude stops at the poles.
const side = 900,
  edge = side + 2;
for (let row = 0; row < height / side; row++) {
  for (let col = 0; col < width / side; col++) {
    const tile = Buffer.alloc(edge * edge * channels);
    for (let j = 0; j < edge; j++) {
      const y = Math.max(0, Math.min(height - 1, row * side + j - 1));
      const x = col * side,
        at = y * width,
        dst = j * edge;
      const left = at + ((x + width - 1) % width),
        right = at + ((x + side) % width);
      data.copy(tile, dst * 3, left * 3, left * 3 + 3);
      data.copy(tile, (dst + 1) * 3, (at + x) * 3, (at + x + side) * 3);
      data.copy(tile, (dst + 1 + side) * 3, right * 3, right * 3 + 3);
    }
    await sharp(tile, { raw: { width: edge, height: edge, channels } })
      .webp({ quality: 91, effort: 4 })
      .toFile(resolve(out, row + "-" + col + ".webp"));
  }
}
