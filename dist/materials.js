// The dust rings are much fainter and thinner than a display pixel.
// Profiles keep observed radial ordering but exaggerate optical depth and width.
// NASA fact sheets, PDS Ring-Moon Systems Node and the occultation references
// linked in the atlas. Saturn uses the bundled radial texture.
function layer(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function dustRings(id) {
  const bands = {
    jupiter: [
      122500,
      129000,
      [
        [126000, 2900, 0.12],
        [128300, 450, 0.22],
      ],
    ],
    uranus: [
      41000,
      51900,
      [
        [41837, 85, 0.24],
        [42234, 80, 0.26],
        [42571, 80, 0.22],
        [44718, 125, 0.45],
        [45661, 118, 0.44],
        [47175, 90, 0.31],
        [47627, 115, 0.37],
        [48300, 110, 0.4],
        [50024, 90, 0.26],
        [51149, 195, 0.84],
      ],
    ],
    neptune: [
      40500,
      64500,
      [
        [42000, 1650, 0.12],
        [53200, 165, 0.55],
        [55200, 1800, 0.09],
        [57200, 160, 0.26],
        [63930, 210, 0.7],
      ],
    ],
  }[id];
  const [min, max, lines] = bands,
    canvas = layer(1024, 1),
    c = canvas.getContext("2d");
  for (let i = 0; i < 1024; i++) {
    const r = min + ((max - min) * i) / 1023;
    const a = lines.reduce(
      (v, [mid, width, amp]) =>
        v + amp * Math.exp(-0.5 * ((r - mid) / width) ** 2),
      0,
    );
    c.fillStyle = "rgba(204,197,182," + a + ")";
    c.fillRect(i, 0, 1, 1);
  }
  return canvas;
}

function hash(key) {
  let state = 2166136261;
  for (const ch of key) state = Math.imul(state ^ ch.charCodeAt(0), 16777619);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
// Synthesize a seamless spherical noise field per object, never a photograph
// of another world. Radius determines the artistic family, not composition.
export function imaginedSurface(body) {
  const canvas = layer(512, 256),
    ctx = canvas.getContext("2d");
  const rng = hash(body.id),
    tint = [1, 3, 5].map((i) => parseInt(body.color.slice(i, i + 2), 16));
  const out = ctx.createImageData(512, 256),
    data = out.data;
  const gas = body.radiusEarth >= 2.3;
  const waves = Array.from({ length: 13 }, (_, i) => {
    const f = 4 * Math.pow(1.51, i);
    return [
      (rng() - 0.5) * f,
      (rng() - 0.5) * f,
      (rng() - 0.5) * f,
      6.28 * rng(),
      1 / (1 + i * 0.27),
    ];
  });
  const phase = rng() * 6.28,
    frequency = 15 + rng() * 31;
  const dry = body.radiusEarth < 1 || rng() < 0.5;
  for (let j = 0; j < 256; j++) {
    const lat = Math.PI * (j / 256 - 0.5),
      y = Math.sin(lat),
      r = Math.cos(lat);
    for (let i = 0; i < 512; i++) {
      const phi = (i * Math.PI) / 256,
        x = r * Math.cos(phi),
        z = r * Math.sin(phi);
      let n = 0;
      for (let k = 0; k < waves.length; k++) {
        const a = waves[k];
        n += Math.sin(x * a[0] + y * a[1] + z * a[2] + a[3]) * a[4];
      }
      const bands =
        Math.sin(lat * frequency + phase + n * 0.54) +
        0.38 * Math.sin(lat * frequency * 3.3 + n);
      const relief =
        0.13 * n + 0.13 * (rng() - 0.5) + 0.05 * Math.sin(n * 4.5 + lat * 6);
      const haze = Math.max(0, Math.min(0.86, (n - 0.48) * 0.62));
      const shade = gas ? 0.91 + 0.135 * bands + 0.042 * n : 0.87 + relief;
      for (let k = 0; k < 3; k++) {
        const base = tint[k] * shade;
        const ice = Math.max(0, Math.abs(y) - 0.82) * 3.7;
        data[4 * (j * 512 + i) + k] =
          dry || gas ? base : base * (1 - haze) + haze * (212 + ice * 55);
      }
      data[4 * (j * 512 + i) + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}
