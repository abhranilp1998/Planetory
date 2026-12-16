import { modelInspector } from "./encounter-view.js";

// Follow one simulated meteoroid through the upper atmosphere. The shape,
// spin, shock layer and trail are illustrations. This is a comoving camera,
// so the stream passes the rock instead of leaving the frame in a fraction
// of a second. Shower speeds influence playback, not a physical trajectory.
// https://science.nasa.gov/solar-system/meteors-meteorites/facts/
// https://science.nasa.gov/image-article/apod-2026-august-3-vaporizing-meteor-photobombs-the-lacerta-nebula/
const { sin, cos, sqrt, max, min, PI } = Math;
const tau = 2 * PI;

function randomFor(event) {
  let seed = (event.epoch | 0) ^ Math.imul(event.number || 1, 0x9e3779b1);
  // Distinct replay examples even when two showers start at the same
  // paused atlas date. No physical composition follows from this seed.
  for (const c of event.shower?.code ?? "") seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Subdivide an octahedron. Cache each midpoint so neighboring triangles
// share their displaced edges and the mesh stays watertight when it rolls.
function stone(random) {
  const vertices = [
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const mid = new Map(),
    faces = [];
  function split(a, b) {
    const key = min(a, b) * 4096 + max(a, b);
    if (mid.has(key)) return mid.get(key);
    const v = vertices[a].map((x, i) => x + vertices[b][i]);
    const length = Math.hypot(...v);
    const id = vertices.push(v.map((x) => x / length)) - 1;
    mid.set(key, id);
    return id;
  }
  function divide(a, b, c, l) {
    if (!l) {
      faces.push([a, b, c, 0.76 + 0.35 * random()]);
      return;
    }
    const u = split(a, b),
      v = split(b, c),
      w = split(c, a);
    divide(a, u, w, l - 1);
    divide(b, v, u, l - 1);
    divide(c, w, v, l - 1);
    divide(u, v, w, l - 1);
  }
  for (let i = 0; i < 4; i++) {
    divide(i, (i + 1) % 4, 4, 4);
    divide((i + 1) % 4, i, 5, 4);
  }
  const phase = random() * tau;
  const height = 0.63 + 0.22 * random(),
    length = 0.91 + 0.24 * random();
  return {
    faces,
    vertices: vertices.map(([x, y, z]) => {
      const r =
        0.95 +
        0.12 * sin(4 * y + 3 * z + phase) * cos(3 * x - z) +
        0.08 * sin(7 * x - 3 * y + phase) +
        0.075 * random();
      return { x: x * r * length, y: y * r * height, z: z * r * 0.85 };
    }),
  };
}

// A small depth buffer keeps surface relief, detached grains and the
// translucent gas in the right order even looking straight down the trail.
function rasterRock(mesh, points, w, h, pixels, depth, axis, sun) {
  for (const [i, j, k, albedo] of mesh.faces) {
    const a = points[i],
      b = points[j],
      c = points[k];
    const bx = b.x - a.x,
      by = b.y - a.y,
      bz = b.z - a.z;
    const cx = c.x - a.x,
      cy = c.y - a.y,
      cz = c.z - a.z;
    const nz = bx * cy - by * cx;
    if (nz >= -1e-6) continue;
    const nx = by * cz - bz * cy,
      ny = bz * cx - bx * cz;
    const inv = -1 / sqrt(nx * nx + ny * ny + nz * nz);
    const light = max(0, (sun.x * nx + sun.y * ny + sun.z * nz) * inv);
    const impact = max(0, (nx * axis.x + ny * axis.y + nz * axis.z) * inv);
    const heat = impact * impact;
    const x1 = max(0, Math.ceil(min(a.x, b.x, c.x))),
      x2 = min(w - 1, Math.floor(max(a.x, b.x, c.x)));
    const y1 = max(0, Math.ceil(min(a.y, b.y, c.y))),
      y2 = min(h - 1, Math.floor(max(a.y, b.y, c.y)));
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const u = ((x - a.x) * cy - (y - a.y) * cx) / nz;
        const v = (bx * (y - a.y) - by * (x - a.x)) / nz;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const q = y * w + x,
          z = a.z + u * bz + v * cz;
        if (depth[q] >= z) continue;
        depth[q] = z;
        // Grain in local triangle coordinates stays on the same rock as
        // the camera turns and the face contracts towards the limb.
        const grain =
          Math.imul(
            (i << 16) ^ ((u * 11) << 8) ^ ((v * 11) | 0),
            0x9e3779b1,
          ) >>> 24;
        const texture = albedo * (0.71 + 0.0021 * grain);
        const rock = (22 + 89 * light) * texture;
        const ember = (46 * impact + 170 * heat) * texture;
        pixels[3 * q] = rock + ember;
        pixels[3 * q + 1] = rock * 0.91 + ember * 0.37;
        pixels[3 * q + 2] = rock * 0.87 + ember * 0.09 + 6;
      }
    }
  }
}

// Radiance is integrated as soft 3D particles. Use the same camera and depth
// test for the dense shock layer, the cooling wake and each escaping grain.
function splat(pixels, depth, w, h, x, y, z, r, red, green, blue) {
  const left = max(0, Math.ceil(x - r)),
    right = min(w - 1, Math.floor(x + r));
  const top = max(0, Math.ceil(y - r)),
    bottom = min(h - 1, Math.floor(y + r));
  const inv = 1 / (r * r);
  for (let j = top; j <= bottom; j++) {
    const row = 1 - (j - y) * (j - y) * inv;
    for (let i = left; i <= right; i++) {
      const q = j * w + i;
      if (depth[q] > z) continue;
      const a = row - (i - x) * (i - x) * inv;
      if (a <= 0) continue;
      const light = a * a;
      pixels[3 * q] += red * light;
      pixels[3 * q + 1] += green * light;
      pixels[3 * q + 2] += blue * light;
    }
  }
}

const compress = (x) => (x < 175 ? x : 255 - 6400 / (x - 95));
export function createMeteorRenderer(event) {
  const random = randomFor(event);
  const mesh = stone(random);
  const points = mesh.vertices.map(() => ({ x: 0, y: 0, z: 0 }));
  const angle =
    Number.isFinite(event.dx) && Number.isFinite(event.dy)
      ? Math.atan2(event.dy, event.dx)
      : (event.angle ?? 0.36);
  // Between the slow and fast ends of this sample, show greater wake
  // extent and faster advection. These are visual cues, not ablation laws.
  const speed = min(1, max(0, ((event.shower?.speedKmS ?? 36) - 30) / 40));
  const wake = 4.6 + 3.6 * speed;
  const seed = random() * tau;
  const entry = 0.11 + 0.22 * random();
  const particles = Array.from({ length: 560 }, () => ({
    phase: random(),
    azimuth: random() * tau,
    spread: random(),
    rate: 0.84 + 0.34 * random(),
  }));
  const stars = Array.from({ length: 310 }, () => {
    const a = random() * tau,
      y = 2 * random() - 1,
      r = sqrt(1 - y * y);
    return { x: r * cos(a), y, z: r * sin(a), light: 17 + random() ** 3 * 90 };
  });
  let depth, pixels;
  return (target, w, h, time, { yaw = 0, lat = 0, zoom = 1 } = {}) => {
    if (depth?.length !== w * h) {
      depth = new Float32Array(w * h);
      pixels = new Float32Array(w * h * 3);
    }
    depth.fill(-Infinity);
    pixels.fill(0);
    // Local axes are the direction of travel and two transverse axes.
    // Positive depth points toward the observer. Screen y increases down.
    const ca = cos(angle),
      sa = sin(angle),
      cx = cos(yaw),
      sx = sin(yaw),
      cy = cos(lat),
      sy = sin(lat);
    function project(x, y, z) {
      const east = ca * x + sa * y,
        up = -sa * x + ca * y;
      const near = cx * z - sx * east;
      return {
        x: cx * east + sx * z,
        y: near * sy - up * cy,
        z: up * sy + near * cy,
      };
    }
    const A = project(cos(entry), 0, sin(entry));
    const B = project(0, 1, 0);
    const C = project(-sin(entry), 0, cos(entry));
    const radius = min(w * 0.138, h * (0.235 - 0.045 * Math.abs(A.y))) * zoom;
    // Leave room behind the moving rock for the wake. Zooming smoothly
    // centers the rock itself, including when the path is nearly vertical.
    const lead = radius / max(1, zoom * zoom);
    const ox = w * 0.5 + lead * 1.13 * A.x,
      oy = h * 0.5 + lead * 0.94 * A.y;
    const turn = time * 0.54 + seed,
      tilt = time * 0.34 - seed;
    const s = sin(turn),
      c = cos(turn),
      u = sin(tilt),
      v = cos(tilt);
    for (let i = 0; i < points.length; i++) {
      const p = mesh.vertices[i],
        q = points[i];
      const ab = p.x * c - p.z * s,
        perp = p.z * c + p.x * s;
      const b = p.y * v - perp * u,
        d = p.y * u + perp * v;
      q.x = ox + radius * (A.x * ab + B.x * b + C.x * d);
      q.y = oy + radius * (A.y * ab + B.y * b + C.y * d);
      q.z = radius * (A.z * ab + B.z * b + C.z * d);
    }
    rasterRock(
      mesh,
      points,
      w,
      h,
      pixels,
      depth,
      A,
      project(-0.32, 0.78, 0.53),
    );
    for (const star of stars) {
      const p = project(star.x, star.y, star.z);
      if (p.z < 0.5) continue;
      const light = star.light;
      splat(
        pixels,
        depth,
        w,
        h,
        w * 0.5 + (w * 0.56 * p.x) / p.z,
        h * 0.5 + (w * 0.56 * p.y) / p.z,
        -1e5,
        1.4,
        light,
        light * 1.08,
        light * 1.2,
      );
    }
    function glow(a, b, d, r, red, green, blue) {
      const x = ox + radius * (A.x * a + B.x * b + C.x * d);
      const y = oy + radius * (A.y * a + B.y * b + C.y * d);
      const z = radius * (A.z * a + B.z * b + C.z * d);
      splat(
        pixels,
        depth,
        w,
        h,
        x,
        y,
        z,
        max(1.15, r * radius),
        red,
        green,
        blue,
      );
    }
    // The nose is fixed in the direction of motion while the stone tumbles.
    // A denser layer wraps around the front and thins into the wake.
    glow(0.6, 0, 0, 3.75, 94, 35, 8);
    const t = time * (0.81 + 0.64 * speed);
    for (let i = 0; i < particles.length; i++) {
      const { phase, azimuth, spread, rate } = particles[i];
      if (i < 235) {
        const a = phase * 1.95;
        const radial = 1.13 * sin(a) + 0.06 * sin(t * 2 + azimuth * 3);
        const x = 1.31 * cos(a);
        const light = (1.2 - phase * 0.63) * rate;
        glow(
          x,
          radial * cos(azimuth),
          radial * sin(azimuth),
          0.38,
          40 * light,
          23 * light,
          12 * light,
        );
      } else {
        const f = (phase + t * rate * 0.58) % 1;
        const a = azimuth + 0.17 * sin(f * 4 + t);
        const radial =
          (0.26 + 0.84 * spread) * (1 - 0.47 * f) +
          0.28 * f * sin(3 * f + azimuth);
        const y = radial * cos(a),
          z = radial * sin(a);
        const x = -0.21 - f * wake;
        const fade = (1 - f) * (1 - f);
        if (i < 483) {
          const brightness = fade * (1 - Math.exp(-16 * f));
          glow(
            x,
            y,
            z,
            0.44 + 0.36 * spread,
            16 * brightness,
            (8 + 4 * speed) * brightness,
            (5 + 10 * speed) * brightness,
          );
          if (i % 3 === 0) {
            for (let j = 0; j < 7; j++) {
              const bright = brightness * (1 - j / 7);
              const drift = 1 + 0.014 * j;
              glow(
                x - 0.071 * j,
                y * drift,
                z * drift,
                0.105,
                53 * bright,
                31 * bright,
                20 * bright,
              );
            }
          }
        } else {
          const outward = 1.11 + f * (1.8 - .85 * speed);
          for (let j = 0; j < 7; j++) {
            const bright = fade * (1 - j / 7) ** 2;
            const drift = outward + 0.01 * j;
            glow(
              x - 0.048 * j * rate,
              y * drift,
              z * drift,
              0.043 * rate,
              211 * bright,
              138 * bright,
              74 * bright,
            );
          }
          glow(
            x,
            outward * y,
            outward * z,
            0.18,
            45 * fade,
            17 * fade,
            6 * fade,
          );
        }
      }
    }
    for (let j = 0; j < h; j++) {
      const air = max(0, j / h - 0.51 * sy) ** 3;
      for (let i = 0; i < w; i++) {
        const q = j * w + i;
        const sky = depth[q] === -Infinity;
        target[q * 4] = compress(pixels[q * 3] + (sky ? 4 + 5 * air : 0));
        target[q * 4 + 1] = compress(
          pixels[q * 3 + 1] + (sky ? 9 + 19 * air : 0),
        );
        target[q * 4 + 2] = compress(
          pixels[q * 3 + 2] + (sky ? 19 + 38 * air : 0),
        );
        target[q * 4 + 3] = 255;
      }
    }
  };
}

export function meteorModel(event) {
  const render = createMeteorRenderer(event);
  return modelInspector({
    subject: "Simulated meteoroid",
    credit(caption) {
      const source = document.createElement("a");
      source.textContent = "How meteors form";
      source.href =
        "https://science.nasa.gov/solar-system/meteors-meteorites/facts/";
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      caption.append(
        "The camera follows a tumbling fragment in slow motion. Its shape, spin and glow are illustrative. ",
        event.shower ? "Faster streams show longer wakes here. " : "",
        source,
      );
    },
    paint(ctx, image, clock, pose) {
      render(image.data, image.width, image.height, clock, pose);
      ctx.putImageData(image, 0, 0);
    },
  });
}
