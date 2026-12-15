// Fixed periodic 3D noise lattice. Features are sampled in the body frame,
// so camera motion never drags a screen-space texture through the body.
const field = new Float32Array(32768);
let state = 12347;
for (let i = 0; i < field.length; i++) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  field[i] = state / 4294967296;
}
function mix(a, b, t) {
  return a + (b - a) * t;
}
export function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const a = i & 31,
    b = (i + 1) & 31,
    c = (j & 31) << 5,
    d = ((j + 1) & 31) << 5,
    e = (k & 31) << 10,
    f = ((k + 1) & 31) << 10;
  return mix(
    mix(
      mix(field[a + c + e], field[b + c + e], u),
      mix(field[a + d + e], field[b + d + e], u),
      v,
    ),
    mix(
      mix(field[a + c + f], field[b + c + f], u),
      mix(field[a + d + f], field[b + d + f], u),
      v,
    ),
    w,
  );
}

// Put 32 slices into one WebGL 1 luminance texture. Duplicate each last
// border so bilinear filtering wraps within a slice and never into the next.
export function surfaceLattice() {
  const out = new Uint8Array(33 * 33 * 32);
  let n = 0;
  for (let z = 0; z < 32; z++)
    for (let y = 0; y <= 32; y++)
      for (let x = 0; x <= 32; x++)
        out[n++] = Math.round(255 * field[(x & 31) + 32 * (y & 31) + 1024 * z]);
  return out;
}
