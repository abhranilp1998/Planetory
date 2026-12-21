import { viewVector } from "./orbit-camera.js";
import { homePose } from "./orientation.js";

// Our model coordinates are right, up, toward the camera at the reset pose.
// Apply the difference between the two camera frames, including roll, to both
// the luminous matter and the navigation markers.
function basis(pose) {
  const cols = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].map(([x, y, z]) => viewVector(pose, { x, y, z }));
  return [
    cols.map((p) => p.x),
    cols.map((p) => -p.y),
    cols.map((p) => p.depth),
  ];
}
export function volumeCamera(id, pose = homePose(id)) {
  const start = basis(homePose(id));
  return basis(pose).flatMap(([x, y, z]) =>
    start.map(([a, b, c]) => x * a + y * b + z * c),
  );
}
export function volumePoint(m, [x, y, z], width) {
  const depth = m[6] * x + m[7] * y + m[8] * z,
    scale = width / (1 - 0.36 * depth);
  return {
    x: (m[0] * x + m[1] * y + m[2] * z) * scale,
    y: -(m[3] * x + m[4] * y + m[5] * z) * scale,
    depth: depth * width,
  };
}

// Separable Gaussian approximation keeps bright, compact objects from
// revealing the square cells of the low-frequency emission grid.
function soften(grid, size, passes) {
  const stride = size * 4;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < grid.length; y += stride)
      for (let c = 0; c < 3; c++) {
        let prev = 0;
        for (let i = y + c; i < y + stride; i += 4) {
          const v = grid[i];
          grid[i] =
            (prev + 2 * v + (i + 4 < y + stride ? grid[i + 4] : 0)) * 0.25;
          prev = v;
        }
      }
    for (let x = 0; x < stride; x++) {
      let prev = 0;
      for (let i = x; i < grid.length; i += stride) {
        const v = grid[i];
        grid[i] = (prev + 2 * v + (grid[i + stride] || 0)) * 0.25;
        prev = v;
      }
    }
  }
}
function splat(field, j, d, r, g, b) {
  field[j] += d * r;
  field[j + 1] += d * g;
  field[j + 2] += d * b;
}
function sample(grid, i, j, t, u) {
  return (
    (grid[i] + (grid[i + 4] - grid[i]) * t) * (1 - u) +
    (grid[j] + (grid[j + 4] - grid[j]) * t) * u
  );
}
// At large magnifications linear sampling makes the density grid visible.
// Blend in a separable cubic B-spline. Its nonnegative weights preserve
// nonnegative dust and emission, including across a bright core.
function cubic(data, i, step, t, blend) {
  const u = 1 - t;
  const lo = data[i], hi = data[i + step];
  const left = (data[i - step] - 2 * lo + hi) * u * u * u;
  const right = (lo - 2 * hi + data[i + step * 2]) * t * t * t;
  return lo * u + hi * t + blend * (left + right) / 6;
}
// A compact, continuous halo rounds the brightest existing points.
function glint(cores, p, n, du, dv, energy) {
  for (let oy = -1; oy <= 2; oy++) {
    const dy = oy - dv;
    for (let ox = -1; ox <= 2; ox++) {
      const dx = ox - du;
      const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / 4);
      cores[p + ox + oy * n] += energy * falloff ** 3;
    }
  }
}
function* project(model, m, n, cache, area) {
  const { height = n, u: left = -1, v: top = 1, du = 2, dv = 2 } = area;
  const { gridWidth, softWidth, grid, halo, cores } = cache;
  const stride = gridWidth * 4, step = softWidth * 4;
  const data = model.data;
  const resolution = gridWidth - 2,
    h = softWidth - 2;
  // In a close galaxy view the diffuse grid has a finite resolution, but
  // its modeled point sources can still use the extra output pixels. Ease
  // the core contrast up with sampling density. The gain is illustrative.
  const detail = area.galaxy ? Math.min(1, Math.max(0, (2 * n / du - 1600) / 2600)) : 0;
  const coreWeight = 0.12 + 0.18 * detail;
  const glintWeight = 0.84 + 0.63 * detail;
  // At high magnification cull particles safely beyond the crop. The
  // widest filter is the coarse halo, with one cell for the splat, three
  // for the blur and one for the final bilinear interpolation.
  const margin = 5 / h;
  const xMin = Math.max(0, (1 + left) / 2 - margin);
  const xMax = Math.min(1, (1 + left + du) / 2 + margin);
  const yMin = Math.max(0, (1 - top) / 2 - margin);
  const yMax = Math.min(1, (1 - top + dv) / 2 + margin);
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = m;
  // Project short runs of 256 seven-value particles in the same order.
  // Calling the hot loop repeatedly within a frame reduces WebKit's
  // first-view stalls without dropping samples or changing accumulation.
  const batch = 256 * 7;
  for (let i = 0; i < data.length; i += batch) {
    projectRange(i, Math.min(data.length, i + batch));
    if ((i + batch) % (batch * 24) === 0) yield;
  }

  function projectRange(start, end) {
    for (let i = start; i < end; i += 7) {
      const x = data[i],
        y = data[i + 1],
        z = data[i + 2];
      const depth = x * zx + y * zy + z * zz;
      const fac = 1 / (1 - 0.36 * depth);
      const u = 0.5 + (x * xx + y * xy + z * xz) * fac,
        v = 0.5 - (x * yx + y * yy + z * yz) * fac;
      if (u < xMin || v < yMin || u >= xMax || v >= yMax) continue;
      const gx = u * resolution + 0.5,
        gy = v * resolution + 0.5,
        ix = gx | 0,
        iy = gy | 0;
      const tx = gx - ix,
        ty = gy - iy;
      const index = iy * stride + ix * 4;
      // Emission never contributes optical depth. Dust never emits.
      // Avoid reading and rewriting those unrelated channels at every
      // grid corner, preserving the original order of nonzero additions.
      const red = data[i + 3];
      if (red < 0) {
        const dust = -red * Math.min(4.9, Math.max(0.15, 1.42 + depth * 9.3));
        grid[index + 3] += (1 - tx) * (1 - ty) * dust;
        grid[index + 7] += tx * (1 - ty) * dust;
        grid[index + stride + 3] += (1 - tx) * ty * dust;
        grid[index + stride + 7] += tx * ty * dust;
        continue;
      }
      const green = data[i + 4], blue = data[i + 5];
      splat(grid, index, (1 - tx) * (1 - ty), red, green, blue);
      splat(grid, index + 4, tx * (1 - ty), red, green, blue);
      splat(grid, index + stride, (1 - tx) * ty, red, green, blue);
      splat(grid, index + stride + 4, tx * ty, red, green, blue);
      const a = u * h + 0.5,
        b = v * h + 0.5,
        hx = a | 0,
        hy = b | 0;
      const fi = hy * step + hx * 4,
        dx = a - hx,
        dy = b - hy;
      splat(halo, fi, (1 - dx) * (1 - dy), red, green, blue);
      splat(halo, fi + 4, dx * (1 - dy), red, green, blue);
      splat(halo, fi + step, (1 - dx) * dy, red, green, blue);
      splat(halo, fi + step + 4, dx * dy, red, green, blue);

      // Keep tight luminous cores at the output resolution.
      const fx = ((u * 2 - 1 - left) * n) / du,
        fy = ((v * 2 - 1 + top) * height) / dv,
        j = fx | 0,
        k = fy | 0;
      if (fx >= 0 && fy >= 0 && j + 1 < n && k + 1 < height) {
        const bright = data[i + 6];
        const energy = ((red + green + blue) * coreWeight + bright * glintWeight) * fac;
        const p = k * n + j,
          du = fx - j,
          dv = fy - k;
        if (detail && bright && j > 0 && k > 0 && j + 2 < n && k + 2 < height)
          glint(cores, p, n, du, dv, detail * bright);
        cores[p] += energy * (1 - du) * (1 - dv);
        cores[p + 1] += energy * du * (1 - dv);
        cores[p + n] += energy * (1 - du) * dv;
        cores[p + n + 1] += energy * du * dv;
      }
    }
  }
}
// Two scales of volume emission, a nearer dust screen and small point
// sources. Bilinear splats avoid flickering when a star moves across a pixel.
// Each particle retains its depth. Extinction is weighted toward the near
// side of the scene, an approximation rather than full radiative transfer.
export function volumePixels(model, m, n, out, cache, area) {
  // Motion and thumbnails need their pixels in the current draw.
  for (const _ of volumeSteps(model, m, n, out, cache, area)) { /* drain */ }
  return out;
}

// A still image uses exactly the same particles and accumulation order.
// The caller may abandon a partial result at any checkpoint.
export function* volumeSteps(model, m, n, out, cache = {}, area = {}) {
  // Keep optical depth tied to projected density. The fine cores and output
  // are sampled only in the visible rectangle, even at the maximum zoom.
  const { height = n, u: left = -1, v: top = 1, du = 2, dv = 2 } = area;
  const native = Math.min(2200, Math.max(2, Math.round((2 * n) / du)));
  const gridWidth = Math.ceil(native * 0.345) + 2,
    stride = gridWidth * 4;
  const softWidth = Math.ceil(gridWidth / 6) + 2,
    step = softWidth * 4;
  if (cache.gridWidth !== gridWidth) {
    cache.gridWidth = gridWidth;
    cache.softWidth = softWidth;
    cache.grid = new Float32Array(stride * gridWidth);
    cache.halo = new Float32Array(step * softWidth);
  }
  if (cache.cores?.length !== n * height)
    cache.cores = new Float32Array(n * height);
  const { grid, halo, cores } = cache;
  grid.fill(0);
  halo.fill(0);
  cores.fill(0);
  const resolution = gridWidth - 2,
    h = softWidth - 2;
  const intensity = resolution * resolution * 0.00000174 * model.density;
  yield* project(model, m, n, cache, area);
  soften(halo, softWidth, 3);
  if (model.remnant && resolution > 350)
    soften(grid, gridWidth, resolution > 560 ? 2 : 1);
  // Work on just the visible columns, keeping one extra row of scratch.
  const cell = (2 * (area.w ?? n)) / (du * resolution);
  const blend = Math.min(1, Math.max(0, (cell - 3) / 3));
  const first = Math.max(0, Math.floor((1 + left) * resolution / 2) - 1) * 4;
  const end = Math.min(gridWidth, Math.ceil((1 + left + du) * resolution / 2) + 4) * 4;
  if (blend && cache.line?.length !== stride) cache.line = new Float32Array(stride);
  const line = cache.line;
  const broad = h * h * 0.000000746 * model.density;
  for (let y = 0; y < height; y += 8) {
    paintRows(y, Math.min(height, y + 8));
    yield;
  }

  function paintRows(start, stop) {
    let p = start * n;
    for (let y = start; y < stop; y++) {
      const v = (1 - top + ((y + 0.5) * dv) / height) / 2,
        gy = v * resolution + 0.5,
        b = v * h + 0.5,
        ty = gy - (gy | 0),
        dy = b - (b | 0);
      const row = (gy | 0) * stride,
        low = (b | 0) * step;
      const smooth = blend && row >= stride && row + 2 * stride < grid.length;
      if (smooth) {
        for (let k = first; k < end; k++)
          line[k] = cubic(grid, row + k, stride, ty, blend);
      }
      for (let x = 0; x < n; x++, p++) {
        const u = (1 + left + ((x + 0.5) * du) / n) / 2,
          gx = u * resolution + 0.5,
          a = u * h + 0.5,
          tx = gx - (gx | 0),
          dx = a - (a | 0);
        const i = row + (gx | 0) * 4,
          j = i + stride,
          l = low + (a | 0) * 4,
          q = l + step;
        const index = i - row;
        const rounded = smooth && index >= 4 && index + 8 < stride;
        const dust = (rounded ? cubic(line, index + 3, 4, tx, blend)
          : sample(grid, i + 3, j + 3, tx, ty)) * intensity;
        const transmission = 1 / (1 + dust);
        const star = model.remnant ? Math.min(0.62, cores[p] * 0.35) : cores[p];
        const haze = broad * (1 + 0.24 * star);
        let r =
          (rounded ? cubic(line, index, 4, tx, blend)
            : sample(grid, i, j, tx, ty)) * intensity +
          sample(halo, l, q, dx, dy) * haze;
        let g =
          (rounded ? cubic(line, index + 1, 4, tx, blend)
            : sample(grid, i + 1, j + 1, tx, ty)) * intensity +
          sample(halo, l + 1, q + 1, dx, dy) * haze;
        let b =
          (rounded ? cubic(line, index + 2, 4, tx, blend)
            : sample(grid, i + 2, j + 2, tx, ty)) * intensity +
          sample(halo, l + 2, q + 2, dx, dy) * haze;
        const power = Math.max(r, g, b);
        const dim = transmission / (0.058 + power);
        const high = star * dim * 0.34;
        r = r * (transmission + high) + star * 0.036;
        g =
          g * (transmission * (0.66 + 0.34 * transmission) + high) + star * 0.047;
        b =
          b * (transmission * (0.39 + 0.61 * transmission) + high) + star * 0.067;
        r = r / (0.81 + r);
        g = g / (0.81 + g);
        b = b / (0.81 + b);
        const fade = Math.min(
          1,
          (0.5 - Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5))) * 24,
        );
        const alpha = Math.max(r, g, b, 0.32 * (1 - transmission));
        const k = 4 * p,
          exposure = 255 / (alpha + 0.00001);
        out[k] = r * exposure;
        out[k + 1] = g * exposure;
        out[k + 2] = b * exposure;
        out[k + 3] = alpha * 255 * fade;
      }
    }
  }
  return out;
}
