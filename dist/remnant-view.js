import { modelAsset } from "./model-loading.js";
import { remnantIds } from "./supernovae.js";
const assets = new Map();
export function remnantAsset(id, preview = false) {
  if (!remnantIds.has(id)) throw Error("Unknown remnant");
  const key = id + (preview ? "-preview" : "");
  if (!assets.has(key)) {
    const asset = modelAsset(
      "./assets/remnants/" + key + ".js?v=1",
      async (path) => {
        const { default: parts } = await import(path);
        return unpackRemnant(id, parts, preview);
      },
    );
    // Keep only the most recently viewed high-density scene in decoded form.
    if (!preview) for (const key of remnantIds) assets.delete(key);
    assets.set(key, asset);
  }
  return assets.get(key);
}
const { sin, cos, sqrt, abs } = Math;
function field(x, y, z) {
  return (
    sin(x + 2 * sin(y) + sin(z)) * cos(y + 1.3 * cos(z - x)) +
    0.6 * sin(z + y + cos(2 * x - y))
  );
}
// The positions come from archived geometry. Emission is an illustrative
// transfer function in object space, so every knot follows all three axes.
export function unpackRemnant(id, packets, preview = false) {
  const count = packets.reduce((n, v) => n + v.length, 0);
  if (
    !remnantIds.has(id) ||
    packets.length !== (id === "tycho" ? 4 : 1) ||
    !count
  )
    throw Error("Bad sample set");
  const size = id === "cassiopeia-a" || id === "tycho" ? 262144 : 196608;
  const points = size / (preview ? 16 : 1);
  const data = new Float32Array(points * 7);
  let cursor = 0;
  for (const [layer, encoded] of packets.entries()) {
    const raw = atob(encoded);
    if (raw.length !== (points * 4) / packets.length)
      throw Error("Truncated remnant");
    for (let i = 0; i < raw.length; i += 4) {
      const bits =
        raw.charCodeAt(i) |
        (raw.charCodeAt(i + 1) << 8) |
        (raw.charCodeAt(i + 2) << 16) |
        (raw.charCodeAt(i + 3) << 24);
      const x = (bits & 2047) / 2047 - 0.5,
        y = ((bits >>> 11) & 2047) / 2047 - 0.5,
        z = (bits >>> 22) / 1023 - 0.5;
      const r = sqrt(x * x + y * y + z * z);
      const broad = field(18 * x, 18 * y, 18 * z),
        fine = field(83 * x, 77 * y, 88 * z);
      const glow = Math.max(
        0.07,
        1 +
          0.52 * broad +
          0.38 * fine +
          0.23 * field(233 * x, 244 * y, 222 * z),
      );
      let red,
        green,
        blue,
        energy = glow * glow;
      if (id === "sn-1987a") {
        const h = abs(0.73135 * z - 0.682 * y);
        const rim = Math.exp(-h * h * 1200);
        energy *= 0.52 + rim * 1.5;
        red = 0.36 + rim * 0.86;
        green = 0.2 + rim * 0.13;
        blue = 0.85 - 0.66 * rim;
      } else if (id === "tycho") {
        if (layer % 2) {
          red = 0.09;
          green = 0.39;
          blue = 1.2;
          energy *= 0.82;
        } else {
          red = 1.27;
          green = 0.27 + 0.12 * broad;
          blue = 0.075;
          energy *= 1.15;
        }
      } else if (id === "crab-nebula") {
        const inner = Math.exp(-r * 9);
        red = 0.28 + 0.13 * fine + 0.5 * inner;
        green = 0.49 + 0.2 * broad + inner;
        blue = 1.25;
        energy *= 0.076 + inner * 0.22;
      } else {
        const cool = 0.5 + 0.5 * Math.sin(34 * r + 1.7 * broad + 0.55 * fine);
        red = 1.25 - 1.13 * cool;
        green = 0.28 + 0.35 * cool;
        blue = 0.09 + 1.04 * cool;
        energy *= 0.56;
      }
      data[cursor++] = x;
      data[cursor++] = y;
      data[cursor++] = z;
      data[cursor++] = red * energy;
      data[cursor++] = green * energy;
      data[cursor++] = blue * energy;
      data[cursor++] = 0;
    }
  }
  return { data, density: preview ? 16 : 1, anchors: new Map(), remnant: true };
}
