// From the repository root: node scripts/mars-relief.mjs /path/to/megt90n000eb.img
// NASA/MGS MOLA Team, D. E. Smith. https://doi.org/10.17189/1z1b-kv84
// https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.xml
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const grid = readFileSync(process.argv[2]);
assert.equal(createHash("sha256").update(grid).digest("hex"),
  "d18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b");
const w = 2048, h = 1024, scale = 5760 / w;
const height = new Float32Array(w * h);
// Equirectangular, east-positive, north up. MOLA starts at 0°E. The atlas
// color texture starts at 180°E. Average areas of source pixels in each cell.
for (let j = 0; j < h; j++) {
  const y = j * scale;
  for (let i = 0; i < w; i++) {
    const x = ((i + w / 2) % w) * scale;
    let sum = 0;
    for (let row = Math.floor(y); row < y + scale; row++) {
      const dy = Math.min(row + 1, y + scale) - Math.max(row, y);
      for (let col = Math.floor(x); col < x + scale; col++) {
        const dx = Math.min(col + 1, x + scale) - Math.max(col, x);
        sum += grid.readInt16BE(2 * (row * 5760 + col)) * dx * dy;
      }
    }
    height[j*w+i] = sum / (scale * scale);
  }
}
// Check the high ground of Olympus Mons and the floor of Hellas.
function elevation(east, north) {
  return height[Math.floor((90-north)*h/180)*w + Math.floor(((east+180)%360)*w/360)];
}
assert.ok(elevation(226.2,18.65) > 17000 && elevation(68,-42) < -5000);

// Index paired slopes. Nonuniform spacing preserves small inclinations
// with a hard limit near 0.12 on the steepest terrain. Decoding a PNG
// expands its palette before interpolation, keeping the samples linear.
const levels = [-124,-79,-48,-26,-13,-6,-2,0,2,6,13,26,48,79,124];
const palette = [];
for (const east of levels) for (const north of levels)
  palette.push(128 + east, 128 + north, 0);
function quantize(slope) {
  let i = 0;
  while (i < levels.length - 1 && 2048*slope > levels[i] + levels[i+1]) i++;
  return i;
}
const samples = Buffer.alloc(h * (w + 1));
const span = 2 * 3396000 * Math.PI / h;
for (let j = 0; j < h; j++) {
  const cos = Math.sin((j+.5) * Math.PI / h);
  // Fade very near the poles where meridians converge below MOLA's
  // effective footprint and the azimuth becomes ill-conditioned.
  const fade = Math.max(0, Math.min(1, (cos - .03) / .07));
  for (let i = 0; i < w; i++) {
    const left = j*w + (i+w-1)%w, right = j*w + (i+1)%w;
    const east = (height[right]-height[left]) * fade / (span*cos);
    const north = fade ? (height[(j-1)*w+i]-height[(j+1)*w+i]) * fade / span : 0;
    samples[j*(w+1)+i+1] = quantize(east)*levels.length + quantize(north);
  }
}
function chunk(name, data) {
  const buffer = Buffer.alloc(12 + data.length);
  buffer.writeUInt32BE(data.length, 0);
  buffer.write(name, 4);
  data.copy(buffer, 8);
  buffer.writeUInt32BE(crc32(buffer.subarray(4,-4)), buffer.length-4);
  return buffer;
}
const header = Buffer.alloc(13);
header.writeUInt32BE(w);
header.writeUInt32BE(h, 4);
header[8] = 8;
header[9] = 3;
writeFileSync("dist/assets/textures/mars-mola.png", Buffer.concat([
  Buffer.from("89504e470d0a1a0a","hex"), chunk("IHDR",header),
  chunk("PLTE",Buffer.from(palette)), chunk("IDAT",deflateSync(samples,{level:9})),
  chunk("IEND",Buffer.alloc(0)),
]));
