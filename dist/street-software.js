// A bounded software depth buffer for the existing interleaved terrain,
// architecture and façade meshes. Clip against the eye before projection:
// skipping triangles behind the viewer would leave holes in nearby roads.
import { streetMesh, streetPose, paving } from "./street-mesh.js?v=44";
const fract = (x) => x - Math.floor(x);
const vertex = () => new Float64Array(5);
const NEAR = 0.12;
function clip(a, b, out) {
  const t = (NEAR - a[2]) / (b[2] - a[2]);
  for (let i = 0; i < 5; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  out[2] = NEAR;
}
function project(p, w, h) {
  const d = (p[2] = 1 / p[2]);
  p[0] = w * (1 + p[0] * d) * 0.5;
  p[1] = h * (1 - p[1] * d) * 0.5;
  p[3] *= d;
  p[4] *= d;
}
function triangle(state, a, b, c, type, lighting, code) {
  const { w, h, pixels, depth, roads, source } = state;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  if (x1 < x0) return;
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  if (y1 < y0) return;
  const ax = a[0] - c[0],
    ay = a[1] - c[1],
    bx = b[0] - c[0],
    by = b[1] - c[1];
  const area = ax * by - ay * bx;
  if (Math.abs(area) < 0.0001) return;
  const key = fract(code);
  let red = 196 + 46 * key,
    green = 164 + 59 * key,
    blue = 135 + 60 * key;
  if (type === 7 || type === 10) {
    red = (255 * a[3]) / a[2];
    green = (255 * a[4]) / a[2];
    blue = 255 * key;
  } else if (type === 2 || type === 3) {
    red = 135 + 44 * key;
    green = 131 + 44 * key;
    blue = 123 + 42 * key;
  } else if (type === 9) {
    red = 52;
    green = 65;
    blue = 70;
  }
  if (source && type > 0 && type !== 10) {
    const color =
      code >= 6
        ? [209, 156, 250]
        : code > 3.5
          ? [250, 168, 71]
          : code > 1.5
            ? [110, 189, 255]
            : [82, 232, 186];
    [red, green, blue] = color;
  }
  const light = 0.56 + 0.55 * lighting;
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const x = i + 0.5 - c[0],
        y = j + 0.5 - c[1];
      const l = (x * by - y * bx) / area,
        m = (y * ax - x * ay) / area,
        n = 1 - l - m;
      if (l < -1e-7 || m < -1e-7 || n < -1e-7) continue;
      const d = l * a[2] + m * b[2] + n * c[2],
        index = j * w + i;
      if (d <= depth[index]) continue;
      const u = (l * a[3] + m * b[3] + n * c[3]) / d,
        v = (l * a[4] + m * b[4] + n * c[4]) / d;
      let r = red,
        g = green,
        bv = blue;
      if (!type) {
        const near = Math.max(Math.abs(u), Math.abs(v)) < 127;
        const scale = near ? 256 : 2200,
          tex = roads[near ? 0 : 1];
        const col = Math.min(
          1023,
          Math.max(0, Math.floor(1024 * (0.5 + u / scale))),
        );
        const row = Math.min(
          1023,
          Math.max(0, Math.floor(1024 * (0.5 + v / scale))),
        );
        const k = 4 * (row * 1024 + col);
        r = tex[k];
        g = tex[k + 1];
        bv = tex[k + 2];
      } else if (
        !source &&
        (type === 1 || type === 8) &&
        fract(u) > 0.25 &&
        fract(u) < 0.75 &&
        fract(v) > 0.22 &&
        fract(v) < 0.82
      ) {
        r = 50;
        g = 68;
        bv = 76;
      }
      if (
        type === 5 &&
        fract(v + 0.025) > 0.046 &&
        fract(v + 0.025) < 0.24 &&
        fract(u * 17) > 0.22
      )
        continue;
      const fog = Math.min(1, 0.00094 / d),
        k = 4 * index;
      pixels[k] = r * light * (1 - fog) + 190 * fog;
      pixels[k + 1] = g * light * (1 - fog) + 209 * fog;
      pixels[k + 2] = bv * light * (1 - fog) + 225 * fog;
      depth[index] = d;
    }
}
export function softwareCity(canvas) {
  const context = canvas.getContext("2d", { alpha: false });
  const input = [vertex(), vertex(), vertex()],
    output = [vertex(), vertex(), vertex(), vertex()];
  let mesh, data, frame;
  const state = {};
  return {
    load(city) {
      data = city;
      mesh = streetMesh(city).vertices;
      state.roads = [256, 2200].map(
        (span) =>
          paving(city, span, 1024)
            .getContext("2d")
            .getImageData(0, 0, 1024, 1024).data,
      );
    },
    draw(height, turn, pitch, map, lat, source, position = data.site) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return 0;
      const ratio = Math.min(
        1.5,
        Math.sqrt(225000 / (rect.width * rect.height)),
      );
      const w = Math.round(rect.width * ratio),
        h = Math.round(rect.height * ratio);
      if (!frame || frame.width !== w || frame.height !== h) {
        canvas.width = w;
        canvas.height = h;
        frame = context.createImageData(w, h);
        Object.assign(state, {
          w,
          h,
          pixels: frame.data,
          depth: new Float32Array(w * h),
        });
      }
      const { eye, east, up, look, extent, yaw } = streetPose(
        position,
        height,
        w / h,
        turn,
        pitch,
      );
      eye[1] +=
        data.elevation(eye[0], eye[2]) -
        data.elevation(data.site.x, data.site.z);
      state.source = source;
      state.depth.fill(0);
      const p = frame.data;
      for (let i = 0; i < w * h; i++) {
        const f = Math.min(1, (i / (w * h)) * 1.7);
        p[4 * i] = 69 + 140 * f;
        p[4 * i + 1] = 135 + 91 * f;
        p[4 * i + 2] = 199 + 39 * f;
        p[4 * i + 3] = 255;
      }
      for (let i = 0; i < mesh.length; i += 24) {
        let visible = 0;
        for (let k = 0; k < 3; k++) {
          const t = input[k],
            j = i + k * 8;
          const x = mesh[j] - eye[0],
            y = mesh[j + 1] - eye[1],
            z = mesh[j + 2] - eye[2];
          t[2] = x * look[0] + y * look[1] + z * look[2];
          if (t[2] >= NEAR) visible++;
          t[0] = (x * east[0] + z * east[2]) / extent[0];
          t[1] = (x * up[0] + y * up[1] + z * up[2]) / extent[1];
          t[3] = mesh[j + 3];
          t[4] = mesh[j + 4];
        }
        if (!visible) continue;
        let points = input,
          count = 3;
        if (visible < 3) {
          points = output;
          count = 0;
          for (let k = 0; k < 3; k++) {
            const a = input[k],
              b = input[(k + 1) % 3];
            if (a[2] >= NEAR) points[count++].set(a);
            if (a[2] >= NEAR !== b[2] >= NEAR) clip(a, b, points[count++]);
          }
        }
        for (let k = 0; k < count; k++) project(points[k], w, h);
        for (let k = 2; k < count; k++)
          triangle(
            state,
            points[0],
            points[k - 1],
            points[k],
            mesh[i + 5],
            mesh[i + 6],
            mesh[i + 7],
          );
      }
      context.putImageData(frame, 0, 0);
      return yaw;
    },
  };
}
