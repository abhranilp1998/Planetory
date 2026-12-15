// The same interleaved buffer and shadow pass as the street mesh. Type 7
// stores red/green in UV and blue in the fractional part of the source code.
const stone = [0.89, 0.86, 0.79],
  white = [0.98, 0.96, 0.9],
  trim = [0.71, 0.67, 0.59];
const dark = [0.085, 0.093, 0.105],
  glass = [0.15, 0.2, 0.23],
  bronze = [0.16, 0.18, 0.16];
const tau = 2 * Math.PI;

export function architecture(emit, origin, angle, source = 6, sunSide = 1) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  function vertex(p, col, light) {
    return [
      origin[0] + p[0] * c - p[2] * s,
      origin[1] + p[1],
      origin[2] + p[0] * s + p[2] * c,
      col[0],
      col[1],
      7,
      light,
      source + col[2],
    ];
  }
  const sun = (x, y, z) =>
    Math.max(
      0,
      ((x * c - z * s) * 0.55 + (x * s + z * c) * 0.64) * sunSide + y * 0.81,
    );
  function face(a, b, d, e, col, light) {
    const p = vertex(a, col, light),
      q = vertex(b, col, light),
      r = vertex(d, col, light);
    emit(p);
    emit(q);
    emit(r);
    if (e) {
      emit(p);
      emit(r);
      emit(vertex(e, col, light));
    }
  }
  function box(x, y, z, w, h, d, col = stone) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      b = z - d / 2,
      t = y + h;
    face([l, y, f], [r, y, f], [r, t, f], [l, t, f], col, sun(0, 0, 1));
    face([r, y, b], [l, y, b], [l, t, b], [r, t, b], col, sun(0, 0, -1));
    face([l, y, b], [l, y, f], [l, t, f], [l, t, b], col, sun(-1, 0, 0));
    face([r, y, f], [r, y, b], [r, t, b], [r, t, f], col, sun(1, 0, 0));
    face([l, t, f], [r, t, f], [r, t, b], [l, t, b], col, 0.9);
    face([l, y, b], [r, y, b], [r, y, f], [l, y, f], col, 0);
  }
  function lathe(x, z, profile, col = stone, n = 20) {
    for (let k = 1; k < profile.length; k++) {
      const [y0, r0] = profile[k - 1],
        [y1, r1] = profile[k];
      const tilt = Math.atan2(r0 - r1, y1 - y0);
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          b = (tau * (i + 1)) / n,
          m = (a + b) / 2;
        const v = (t, y, r) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
        face(
          v(a, y0, r0),
          v(b, y0, r0),
          v(b, y1, r1),
          v(a, y1, r1),
          col,
          sun(
            Math.cos(m) * Math.cos(tilt),
            Math.sin(tilt),
            Math.sin(m) * Math.cos(tilt),
          ),
        );
      }
    }
  }
  function dome(x, z, y, r, h, col = white) {
    lathe(
      x,
      z,
      Array.from({ length: 13 }, (_, i) => {
        const a = (Math.PI * i) / 24;
        return [y + h * Math.sin(a), r * Math.cos(a)];
      }),
      col,
      r > 6 ? 48 : 20,
    );
  }
  function column(x, z, y, h, r, col = white) {
    lathe(
      x,
      z,
      [
        [y, 1.38 * r],
        [y + h * 0.08, 1.38 * r],
        [y + h * 0.1, r],
        [y + h * 0.87, r * 0.88],
        [y + h * 0.94, 1.38 * r],
        [y + h, 1.38 * r],
        [y + h, 0],
      ],
      col,
      10,
    );
  }
  // Lancet and semicircular windows with concentric archivolts.
  function arch(
    x,
    y,
    z,
    w,
    h,
    side = 1,
    pointed = false,
    t = 0.18,
    fill = glass,
  ) {
    const rise = pointed ? w * 0.94 : w * 0.5,
      spring = y + h - rise;
    const rim = white;
    box(x, y, z, w, spring - y, 0.12, fill);
    for (const sign of [-1, 1])
      box(
        x + sign * (w + t) * 0.5,
        y,
        z + side * 0.08,
        t,
        spring - y,
        0.29,
        rim,
      );
    const at = (i, d, depth) => {
      const a = (Math.PI * i) / 16;
      return [
        x + (w / 2 + d) * Math.cos(a),
        spring +
          (rise + d) *
            (pointed ? 1 - Math.pow(Math.abs(Math.cos(a)), 0.74) : Math.sin(a)),
        z + side * depth,
      ];
    };
    for (let i = 0; i < 16; i++) {
      face(
        [x, spring, z + side * 0.06],
        at(i, 0, 0.06),
        at(i + 1, 0, 0.06),
        null,
        fill,
        0.22,
      );
      face(
        at(i, 0, 0.23),
        at(i, t, 0.23),
        at(i + 1, t, 0.23),
        at(i + 1, 0, 0.23),
        rim,
        0.8,
      );
      face(
        at(i, 0, 0.06),
        at(i, 0, 0.23),
        at(i + 1, 0, 0.23),
        at(i + 1, 0, 0.06),
        trim,
        0.24,
      );
    }
  }
  function disc(x, y, z, r, color, n = 32) {
    const v = (i) => [
      x + r * Math.cos((i * tau) / n),
      y + r * Math.sin((i * tau) / n),
      z,
    ];
    for (let i = 0; i < n; i++)
      face([x, y, z], v(i), v(i + 1), null, color, 0.72);
  }
  function label(x, y, z, w, h, row) {
    const point = (u, v) => {
      const p = vertex(
        [x + (u - 0.5) * w, y + (1 - v) * h, z],
        [u, (row + 0.02 + 0.96 * v) / 8, 0.1],
        0.79,
      );
      p[5] = 9;
      return p;
    };
    const a = point(0, 0),
      b = point(1, 0),
      d = point(1, 1),
      e = point(0, 1);
    for (const p of [a, b, d, a, d, e]) emit(p);
  }
  return { box, lathe, dome, column, arch, disc, face, label };
}

function memorial({ box, lathe, dome, column, arch, disc, face }) {
  // Two gallery wings, connecting hall, north and south portals.
  box(0, -3, 0, 104, 4.4, 68, trim);
  box(0, 1, 0, 34, 17.5, 58);
  for (const side of [-1, 1]) {
    const z = side * 27;
    box(0, 1, side * 18, 94, 15.5, 18);
    for (const y of [1.4, 7.7, 8.4, 15.7, 16.6])
      box(0, y, side * 18, 95, 0.4, 19, white);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const x = sign * (14 + i * 4);
        box(x, 9, z + side * 0.08, 1.65, 5.1, 0.2, glass);
        box(x, 9, z + side * 0.26, 0.13, 5.2, 0.22, stone);
        box(x, 14, z + side * 0.17, 2.2, 0.4, 0.55, white);
        box(x, 2.6, z + side * 0.1, 1.55, 3.45, 0.23, glass);
        box(x, 2.65, z + side * 0.27, 0.15, 3.5, 0.13, trim);
        box(x + sign * 1.87, 8.6, z + side * 0.24, 0.54, 7, 0.55, white);
      }
      const tx = sign * 47,
        tz = side * 30;
      box(tx, 0.9, tz, 9.4, 19, 9.4);
      for (const y of [2, 8, 15.8, 19.7, 20.3])
        box(tx, y, tz, 10.3, 0.42, 10.3, white);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          column(tx + 4.48 * a, tz + 4.48 * b, 1.5, 18, 0.36);
      arch(tx, 9, tz + side * 4.76, 1.4, 4, side);
      disc(tx, 17.6, tz + side * 4.77, 0.76, trim);
      disc(tx, 17.6, tz + side * 4.79, 0.49, dark);
      for (let k = 0; k < 8; k++)
        column(
          tx + 3.18 * Math.cos((tau * k) / 8),
          tz + 3.18 * Math.sin((tau * k) / 8),
          20.5,
          5.4,
          0.44,
        );
      lathe(
        tx,
        tz,
        [
          [25.5, 0],
          [25.6, 4.4],
          [26, 4.4],
          [26.5, 3.7],
        ],
        white,
      );
      dome(tx, tz, 26.5, 3.7, 4.1);
      lathe(
        tx,
        tz,
        [
          [30.5, 0.32],
          [31, 0.5],
          [32.8, 0],
        ],
        trim,
      );
      box(sign * 10.2, 1.3, side * 31, 6.4, 16.5, 7.8);
      for (const y of [2.5, 8.4, 16.9])
        box(sign * 10.2, y, side * 31, 7, 0.4, 8.5, white);
      for (const y of [3.4, 10])
        arch(sign * 10.2, y, 35 * side, 2.6, 4.5, side);
      for (const dx of [-2.55, 2.55])
        column(sign * 10.2 + dx, side * 35, 2, 15, 0.38);
      lathe(
        sign * 10,
        side * 31,
        [
          [17.6, 2.6],
          [20, 2.6],
          [20.4, 3],
        ],
        stone,
      );
      dome(sign * 10, side * 31, 20.4, 2.9, 3);
      lathe(
        sign * 10,
        side * 31,
        [
          [23, 0.32],
          [24.9, 0],
        ],
        trim,
      );
    }
    for (let i = 0; i < 9; i++)
      box(
        0,
        i * 0.16,
        side * (40 - i * 0.75),
        17 - i * 0.28,
        0.18,
        0.84,
        stone,
      );
    arch(0, 1.35, side * 29.15, 13.5, 14.9, side, false, 0.8, dark);
    for (let i = -1; i <= 1; i++)
      arch(i * 4.2, 1.6, 29.6 * side, 3.7, 6, side, false, 0.25, glass);
    box(0, 8, side * 29.9, 13.9, 0.55, 1.6, white);
    for (const dx of [-6.9, 6.9]) column(dx, side * 34, 1.3, 8.2, 0.63);
    for (let k = 0; k < 24; k++) {
      const v = (i, r, d) => [
        r * Math.cos((Math.PI * i) / 24),
        9.55 + r * Math.sin((Math.PI * i) / 24),
        side * d,
      ];
      face(
        v(k, 6.55, 29),
        v(k, 6.55, 34.6),
        v(k + 1, 6.55, 34.6),
        v(k + 1, 6.55, 29),
        trim,
        0.1,
      );
      face(
        v(k, 6.55, 34.6),
        v(k, 7.35, 34.6),
        v(k + 1, 7.35, 34.6),
        v(k + 1, 6.55, 34.6),
        white,
        0.66,
      );
      face(
        v(k, 7.35, 34.5),
        v(k, 7.35, 29),
        v(k + 1, 7.35, 29),
        v(k + 1, 7.35, 34.5),
        stone,
        0.78,
      );
    }
    for (let i = -4; i <= 4; i++) {
      const top = 9.55 + Math.sqrt(6.55 ** 2 - (i * 1.4) ** 2);
      box(i * 1.4, 8.4, side * 29.53, 0.13, top - 8.4, 0.21, trim);
    }
    for (let i = 0; i < 3; i++)
      box(0, 9.7 + i * 1.56, side * 29.5, 12.55 - i * 1.05, 0.1, 0.22, trim);
    box(0, 16.9, side * 31.9, 17, 0.8, 7, white);
    box(0, 17.7, side * 31.9, 15, 1.9, 6.3);
    box(0, 19.6, side * 31.9, 16, 0.45, 6.9, white);
  }
  lathe(
    0,
    0,
    [
      [16, 16],
      [21, 16],
      [22, 14],
      [30, 14],
      [31, 16.2],
      [32, 16.2],
      [33, 15.4],
    ],
    stone,
    48,
  );
  lathe(
    0,
    0,
    [
      [22, 14.1],
      [30, 14.1],
    ],
    glass,
    48,
  );
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    column(14.7 * Math.cos(a), 14.7 * Math.sin(a), 21.6, 9.6, 0.67);
    lathe(
      15.1 * Math.cos(a),
      15.1 * Math.sin(a),
      [
        [32, 0.38],
        [33.8, 0.38],
        [34.25, 0],
      ],
      white,
      8,
    );
  }
  dome(0, 0, 33, 15.4, 13.6);
  lathe(
    0,
    0,
    [
      [46.1, 2.7],
      [47, 2.7],
      [47, 2],
      [49, 2],
      [49.2, 2.35],
    ],
    trim,
  );
  dome(0, 0, 49.2, 2.35, 2.35);
  // Small bronze silhouette of the Angel of Victory and trumpet.
  lathe(
    0,
    0,
    [
      [51.4, 0.85],
      [52.5, 0.4],
      [54.2, 0.35],
      [54.8, 0],
    ],
    bronze,
    10,
  );
  for (const side of [-1, 1])
    face(
      [0, 53, 0],
      [side * 1.55, 56, 0.4],
      [side * 0.15, 54.1, 0],
      null,
      bronze,
      0.1,
    );
  box(-1.25, 54.1, 0, 2.2, 0.17, 0.2, bronze);
  box(-2.35, 53.96, 0, 0.18, 0.48, 0.46, bronze);
}

function cathedral({ box, lathe, disc, face, arch }) {
  const chalk = [0.93, 0.91, 0.84],
    frame = [0.77, 0.74, 0.67];
  function spire(x, z, y, h) {
    box(x, y, z, 0.88, h * 0.34, 0.88, white);
    lathe(
      x,
      z,
      [
        [y + h * 0.34, 0.65],
        [y + h * 0.9, 0.13],
        [y + h, 0.04],
      ],
      chalk,
      8,
    );
    lathe(
      x,
      z,
      [
        [y + h, 0.18],
        [y + h + 0.52, 0],
      ],
      trim,
      8,
    );
  }
  function lancet(x, z, side, start = 4.1, h = 8, w = 2.2) {
    arch(x, start, z, w, h, side, true, 0.28, dark);
    for (const dx of [-1, 0, 1])
      box(
        x + dx * w * 0.25,
        start,
        z + side * 0.17,
        0.12,
        h - Math.abs(dx) * w * 0.64,
        0.17,
        white,
      );
    for (let i = 1; i < 8; i++)
      box(x, start + (i * (h - w)) / 8, z + side * 0.14, w, 0.09, 0.14, frame);
    box(x, start - 0.25, z, w + 0.9, 0.28, 0.66, frame);
  }
  box(0, -2, 0, 76, 17.5, 22, chalk);
  box(11, 0, 0, 14.4, 17.4, 34, chalk);
  for (const side of [-1, 1]) {
    for (const y of [1, 3.4, 14.6, 15.4])
      box(0, y, 11 * side, 76, 0.32, 0.56, white);
    for (let i = 0; i <= 13; i++) {
      const x = -37.7 + 5.8 * i;
      if (x < 3.8 || x > 18.2) {
        box(x, -0.8, 11 * side, 0.94, 16.5, 2.4, chalk);
        box(x, 3.25, 11 * side, 1.44, 0.44, 2.8, frame);
        spire(x, 11.5 * side, 15.5, 3.35);
        if (i < 13 && (x < 0 || x > 18)) lancet(x + 2.9, side * 11.09, side);
        if (i < 13) {
          for (let j = 1; j <= 4; j++)
            box(x + j * 1.15, 15.65, side * 11, 0.63, 1.05, 0.58, chalk);
        }
      }
    }
    const front = 17 * side;
    face(
      [3.8, 17.4, front],
      [18.2, 17.4, front],
      [11, 21.3, front],
      null,
      chalk,
      0.62,
    );
    for (const sign of [-1, 1]) {
      const x = 11 + sign * 7.2;
      box(x, 0, front, 1, 17.7, 1.6, white);
      spire(x, front, 17.5, 3.7);
      face(
        [11, 21.3, front],
        [x, 17.4, front],
        [x, 17.9, front],
        [11, 21.8, front],
        frame,
        0.8,
      );
    }
    for (let i = -1; i <= 1; i++)
      lancet(11 + i * 4.3, 17.12 * side, side, 3.9, 11 - Math.abs(i) * 2, 2.7);
    disc(11, 17, 17.15 * side, 1.72, frame);
    disc(11, 17, 17.2 * side, 1.41, glass);
    for (let i = 0; i < 8; i++)
      disc(
        11 + Math.cos((i * tau) / 8) * 0.96,
        17 + Math.sin((i * tau) / 8) * 0.96,
        17.24 * side,
        0.31,
        white,
        12,
      );
    box(-28, -2, 13 * side, 7, 7.25, 5, chalk);
    arch(-28, 0, 15.6 * side, 3.3, 4.5, side, true);
    for (const a of [-1, 1]) spire(-28 + 3.2 * a, 15.3 * side, 5, 2.6);
  }
  box(11, 15, 0, 11.5, 18, 11.5, chalk);
  for (const y of [22.5, 24, 32.6]) box(11, y, 0, 12.25, 0.48, 12.25, white);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const x = 11 + a * 5.5,
        z = b * 5.5;
      box(x, 14, z, 1.55, 19, 1.55, white);
      spire(x, z, 33, 5.48);
      lancet(11 + a * 2.05, 5.86 * b, b, 24.5, 6.8, 2.32);
      box(11 + a * 5.82, 24.5, b * 2, 0.15, 6, 2.1, glass);
    }
    disc(11, 29, 6.17 * a, 1.93, dark);
    disc(11, 29, 6.22 * a, 1.66, white);
    for (let i = 0; i < 12; i++)
      disc(
        11 + 1.42 * Math.cos((i * tau) / 12),
        29 + 1.42 * Math.sin((i * tau) / 12),
        6.27 * a,
        0.14,
        dark,
        8,
      );
    box(11, 29, 6.33 * a, 0.11, 1.1, 0.07, dark);
    box(11.4, 29, 6.33 * a, 0.87, 0.13, 0.09, dark);
  }
}

function planetarium({ box, lathe, dome, column, arch, label }) {
  const sandstone = [0.78, 0.72, 0.61];
  lathe(
    0,
    -2,
    [
      [-2, 24],
      [6.7, 24],
      [7.2, 24.6],
      [7.6, 24.6],
      [7.6, 0],
    ],
    stone,
    56,
  );
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40;
    column(24 * Math.cos(a), 24 * Math.sin(a) - 2, 0.1, 6.6, 0.39, sandstone);
  }
  dome(0, 1, 7.5, 16, 13.5);
  lathe(
    0,
    1,
    [
      [20.7, 1.6],
      [21.55, 2.4],
      [21.7, 0],
    ],
    white,
  );
  box(0, 0, 21.8, 22, 9, 4, stone);
  for (let i = -1; i <= 1; i++)
    arch(i * 4, 1, 23.94, 3.35, 5.6, 1, false, 0.27, dark);
  for (const sign of [-1, 1]) {
    box(sign * 10, -1, 23, 6, 10, 6, sandstone);
    box(sign * 10, 2.25, 26.07, 2.2, 2.75, 0.18, glass);
    box(sign * 10, 5.2, 26, 3.6, 0.29, 1.5, white);
    for (const x of [2, 6]) column(x * sign, 26, 1, 6, 0.38, white);
  }
  box(0, 6.9, 24, 28, 0.45, 7.4, white);
  box(0, 7.35, 24, 14, 3.4, 6, stone);
  box(0, 10.7, 24, 15, 0.4, 6.7, white);
  label(0, 8.05, 27.05, 13.85, 2.1, 0);
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= 24; i++)
      box(sign * (7 + i * 0.42), -1.8, 34, 0.075, 3.05, 0.075, bronze);
    for (const y of [0.22, 1.07])
      box(sign * 12.04, y, 34, 10.22, 0.07, 0.07, bronze);
  }
  for (let i = 0; i < 7; i++)
    box(0, 0.16 * i, 30 - i * 0.58, 14, 0.17, 0.6, stone);
}

// Keep mapped outlines for the plan and collision checks, replacing their
// low-detail extrusion in the street mesh with modelled architecture.
export function buildLandmark(emit, place, level, sunSide) {
  const tools = architecture(
    emit,
    [place.x, level, place.z],
    place.angle,
    6,
    sunSide,
  );
  ({ memorial, cathedral, planetarium })[place.model](tools);
}

// Bowbazar references show shuttered upper floors, deep projecting lintels,
// mixed shopfronts and plaster pilasters. Keep these separate from mapped facts.
export function bowFront(emit, a, b, len, floor, roof, levels, cols, code) {
  const key = code % 1,
    period = (roof - floor) / levels,
    w = len / cols;
  const { box, face, label } = architecture(
    emit,
    [(a[0] + b[0]) / 2, floor, (a[1] + b[1]) / 2],
    Math.atan2(a[1] - b[1], a[0] - b[0]),
    Math.floor(code),
  );
  const cream = [0.87, 0.79, 0.64],
    teal = [0.11, 0.28, 0.25],
    iron = [0.15, 0.17, 0.16];
  const edge =
    key < 0.48 ? cream : key < 0.72 ? [0.58, 0.27, 0.18] : [0.74, 0.7, 0.59];
  box(0, roof - floor, 0.04, len, 0.6, 0.26, edge);
  box(0, roof - floor + 0.6, 0.04, len + 0.12, 0.11, 0.42, cream);
  for (let j = 0; j < cols; j++) {
    const x = (j + 0.5) * w - len / 2;
    const variant = (key * 9 + j * 0.381) % 1;
    if (j % 2 === 0)
      box(x - w * 0.5, 0.1, 0.08, 0.23, roof - floor, 0.28, edge);
    if (j % 2 === 0 || variant < 0.31)
      label(
        x,
        period * 0.774,
        0.045,
        w * 0.94,
        period * 0.132,
        1 + Math.floor(variant * 7),
      );
    if (variant < 0.7) {
      const sheet =
        variant < 0.28
          ? [0.13, 0.31, 0.32]
          : variant < 0.48
            ? [0.25, 0.36, 0.51]
            : [0.55, 0.22, 0.13];
      const y = period * 0.76;
      face(
        [x - w * 0.49, y, 0.04],
        [x + w * 0.49, y, 0.04],
        [x + w * 0.49, y - 0.28, 1.35],
        [x - w * 0.49, y - 0.28, 1.35],
        sheet,
        0.8,
      );
      box(x, y - 0.46, 1.34, w * 0.98, 0.2, 0.045, sheet);
      box(x, y - 0.5, 1.35, w * 0.98, 0.045, 0.07, iron);
    }
    for (let k = 1; k < levels; k++) {
      const y = k * period;
      box(x, y + 0.2 * period, 0.15, w * 0.68, 0.13, 0.43, cream);
      box(x, y + 0.78 * period, 0.13, w * 0.69, 0.14, 0.39, edge);
      if (key < 0.44) {
        face(
          [x - w * 0.33, y + 0.8 * period, 0.29],
          [x + w * 0.33, y + 0.8 * period, 0.29],
          [x, y + 0.94 * period, 0.29],
          null,
          cream,
          0.64,
        );
      }
      if (variant < 0.65) {
        for (const sign of [-1, 1]) {
          box(
            x + sign * w * 0.29,
            y + 0.24 * period,
            0.2,
            w * 0.11,
            0.49 * period,
            0.23,
            teal,
          );
          for (let i = 1; i < 9; i++)
            box(
              x + sign * w * 0.29,
              y + (0.24 + 0.052 * i) * period,
              0.33,
              w * 0.105,
              0.028,
              0.037,
              iron,
            );
        }
      } else {
        box(x + w * 0.26, y + 0.12, 0.24, 0.78, 0.47, 0.51, [0.73, 0.7, 0.63]);
        box(x + w * 0.26, y + 0.17, 0.51, 0.59, 0.34, 0.04, iron);
      }
    }
  }
}

// The source records the tree position, not its canopy. Layered crowns
// keep a real silhouette when walking past or looking down from above.
export function garden(emit, city, y) {
  const tree = (x, z, h, r, seed) => {
    const origin = y(x, z);
    let tone = 0;
    const tools = architecture(
      (p) => {
        if (tone) p[5] = 10;
        emit(p);
      },
      [x, origin, z],
      0,
      6,
      -1,
    );
    tools.lathe(
      0,
      0,
      [
        [-0.6, h * 0.038],
        [h * 0.64, h * 0.017],
      ],
      [0.24, 0.16, 0.09],
      7,
    );
    tone = 1;
    for (let i = 0; i < 8; i++) {
      const a = seed + i * 2.4,
        b = i / 8;
      const u = r * (0.85 - 0.45 * b),
        v = h * (0.43 + 0.48 * b);
      const d = r * (1 - b) * 0.86;
      tools.lathe(
        d * Math.cos(a),
        d * Math.sin(a),
        [
          [v - u * 0.7, 0],
          [v - 0.3 * u, u * 0.91],
          [v + 0.26 * u, u],
          [v + 0.8 * u, u * 0.51],
          [v + u, 0],
        ],
        [0.16 + 0.12 * b, 0.29 + 0.18 * b, 0.08 + 0.072 * b],
        8,
      );
    }
  };
  for (const [i, [x, z]] of city.trees.entries())
    tree(x, z, 8 + (i % 3), 3.5, i);
  const { x, z, angle, model } = city.focus;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  // Illustrative landscape at the edges of the garden, outside the main vista.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const u =
        sign *
        ((model === "memorial" ? 63 : model === "cathedral" ? 46 : 32) +
          Math.sin(i * 7) * 6);
      const v = i * 5 - 37;
      tree(
        x + u * c - v * s,
        z + u * s + v * c,
        9 + 5 * (0.5 + 0.5 * Math.cos(i * 43 + sign)),
        5,
        i,
      );
    }
    if (model === "memorial")
      for (let i = 0; i < 11; i++) {
        const u = sign * (22 + i * 2.9),
          v = 43;
        tree(
          x + u * c - v * s,
          z + u * s + v * c,
          2.2 + Math.sin(i) * 0.54,
          1.3,
          i + sign,
        );
      }
  }
}
