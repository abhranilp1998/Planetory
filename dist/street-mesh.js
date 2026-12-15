import { viewExtent } from "./flight-map.js?v=39";
import { buildLandmark, bowFront, garden } from "./kolkata-mesh.js";
import { earcut } from "./vendor/street-codecs.js";

// Triangles use east, elevation, south, then material coordinates,
// material type, surface light and a stable building-specific colour key.
export function streetMesh(city) {
  const { elevation, site } = city;
  // Write straight into the GPU layout so mobile browsers do not have to
  // hold millions of boxed JS numbers as well as the upload buffer.
  let buffer = new Float32Array(2 ** 21),
    used = 0;
  function emit(point) {
    if (used + 8 > buffer.length) {
      const grown = new Float32Array(buffer.length * 2);
      grown.set(buffer);
      buffer = grown;
    }
    buffer.set(point, used);
    used += 8;
  }
  function quad(a, b, c, d) {
    emit(a);
    emit(b);
    emit(c);
    emit(a);
    emit(c);
    emit(d);
  }
  const sunSide = city.focus ? -1 : 1;
  const h = elevation(site.x, site.z);
  const y = (x, z) => elevation(x, z) - h;
  const ground = (x, z) => {
    // Orient the ambient and directional shading to the elevation grid.
    const dx = (y(x + 12, z) - y(x - 12, z)) / 24,
      dz = (y(x, z + 12) - y(x, z - 12)) / 24;
    const light = Math.max(0, (0.84 - sunSide*(0.48 * dx + 0.56 * dz)) / Math.hypot(1, dx, dz));
    return [x, y(x, z), z, x, z, 0, Math.min(1, light), 0];
  };
  // More samples near the eye keep the road at the local ground elevation.
  const steps = [0];
  for (let i = 1; i <= 100; i++) steps.push(1200 * (i / 100) ** 1.55);
  steps.unshift(
    ...steps
      .slice(1)
      .reverse()
      .map((v) => -v),
  );
  // Include the exact eye position as a vertex, even on a steep hillside.
  const axis = (point) => [...new Set([...steps, point])].sort((a, b) => a - b);
  const columns = axis(site.x);
  let previous;
  for (const z of axis(site.z)) {
    const line = columns.map((x) => ground(x, z));
    if (previous)
      for (let i = 1; i < line.length; i++) {
        quad(previous[i - 1], line[i - 1], line[i], previous[i]);
      }
    previous = line;
  }
  const firstWall = used / 8;
  for (const { rings, h: height, base, key, source, landmark } of city.blocks) {
    if (landmark) {
      buildLandmark(emit, landmark, y(landmark.x,landmark.z),sunSide);
      continue;
    }
    const points = rings.flat(),
      holes = [];
    let size = 0;
    for (const ring of rings) {
      if (size) holes.push(size);
      size += ring.length;
    }
    if (size < 3) continue;
    const [x, z] = points[0],
      near = Math.hypot(x, z) < 110;
    // Preserve map heights, including the nominal 5 m fallback when
    // no independent height estimate is available.
    const top = height;
    const groundHeights = points.map((p) => y(...p));
    const lowest = groundHeights.reduce((a, b) => Math.min(a, b));
    const roof = groundHeights.reduce((a, b) => Math.max(a, b)) + top;
    const floor = lowest + base;
    // Pack the height source into the key channel without increasing mesh size.
    const code = (source === "research" ? 2 : source === "default" ? 4 : 0) + Math.min(key, 0.9999);
    const surface = (p, level) => [p[0], level, p[1], p[0], p[1], 2, 0.96, code];
    for (const idx of earcut(points.flat(), holes)) emit(surface(points[idx], roof));
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        const nx = dz / len,
          nz = -dx / len;
        const light = Math.max(0, sunSide*(nx * 0.65 + nz * 0.76));
        const cols = Math.max(1, Math.round(len / (2.65 + key * 0.56)));
        const levels = Math.max(1, Math.round((top - base) / 3.28));
        function strip(low, high, inset = 0, overhang = 0, type = 1) {
          const vertex = (p, u, v, d) => [
            p[0] + nx * d,
            v,
            p[1] + nz * d,
            u,
            ((v - floor) * levels) / (roof - floor),
            type,
            light,
            code,
          ];
          const A = vertex(a, 0, low, inset),
            B = vertex(b, cols, low, inset);
          const C = vertex(b, cols, high, overhang),
            D = vertex(a, 0, high, overhang);
          quad(A, B, C, D);
        }
        strip(base ? floor : Math.min(y(...a), y(...b), floor) - 1, roof, 0, 0, city.bowbazar && near ? 8 : 1);
        if(city.bowbazar && !base && len>2.4 && Math.hypot((a[0]+b[0])/2-site.x,(a[1]+b[1])/2-site.z)<64){
          bowFront(emit,a,b,len,floor,roof,levels,cols,code);
        }
        if (near) {
          for (let k = 1; k <= levels; k++) {
            const v = floor + ((roof - floor) * k) / levels;
            const balcony = k < levels && key > 0.32 && key < 0.75 && len > 4;
            const d = k === levels ? 0.32 : balcony ? 0.87 : 0.15;
            if (balcony) strip(v - 0.07, v + 0.84, d, d, 5);
            if (!city.bowbazar && k === 1 && len > 3 && !base && key < 0.52) {
              // Canvas canopy with a deep valance over the street frontage.
              strip(v - 0.87, v - 0.48, 1.1, 0, 6);
              strip(v - 1.05, v - 0.87, 1.1, 1.1, 6);
            }
            strip(v - 0.23, v - 0.23, 0, d, 3);
            strip(v - 0.23, v - 0.07, d, d, 4);
            strip(v - 0.07, v - 0.07, d, 0, 2);
          }
        }
      }
  }
  if(city.focus) garden(emit,city,y);
  return { vertices: buffer.subarray(0, used), firstWall };
}

// Rasterize masks in two resolutions. They are sampled by the relief mesh,
// so roads follow the elevation field without floating or intersecting it.
export function paving(city, span, size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  g.translate(size / 2, size / 2);
  g.scale(size / span, size / span);
  g.fillStyle = "#948b7b";
  g.fillRect(-span / 2, -span / 2, span, span);
  for (const { rings, water } of city.land) {
    g.beginPath();
    g.fillStyle = water ? "#3e7183" : "#64714a";
    for (const ring of rings) {
      g.moveTo(...ring[0]);
      for (const [x, z] of ring) g.lineTo(x, z);
      g.closePath();
    }
    g.fill("evenodd");
  }
  const batches = new Map();
  for (const { path, width } of city.roads) {
    if (!batches.has(width)) batches.set(width, new Path2D());
    const lines = batches.get(width);
    lines.moveTo(...path[0]);
    for (let i = 1; i < path.length; i++) lines.lineTo(...path[i]);
  }
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [extra, color] of [
    [3, "#baa995"],
    [0.6, "#d6c8af"],
    [0, "#54535a"],
  ]) {
    for (const [width, path] of batches) {
      g.lineWidth = width + extra;
      g.strokeStyle = color;
      g.stroke(path);
    }
  }
  for (const [width, path] of batches)
    if (width >= 8) {
      g.setLineDash([3, 5]);
      g.lineWidth = 0.13;
      g.strokeStyle = "#e5d9b9";
      g.stroke(path);
    }
  return canvas;
}

const ease = (value) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};
export function streetPose(site, height, aspect, turn = 0, pitch = 0) {
  const approach = ease(Math.log(800 / height) / Math.log(800 / 24));
  const settle = ease(Math.log(155 / height) / Math.log(155 / 2));
  const focus=site.landmark;
  const yaw = site.yaw * (focus ? ease(approach*2) : approach) + turn;
  const tilt = (focus ? (Math.PI/2 + Math.atan2(focus.aim-height,focus.distance))*ease(approach*2) : 1.07 * approach + 0.62 * settle) + pitch;
  const east = [Math.cos(yaw), 0, Math.sin(yaw)];
  const forward = [Math.sin(yaw), 0, -Math.cos(yaw)];
  const up = forward.map((v, i) => (i === 1 ? Math.sin(tilt) : v * Math.cos(tilt)));
  const look = forward.map((v, i) => (i === 1 ? -Math.cos(tilt) : v * Math.sin(tilt)));
  const [, globe] = viewExtent(aspect, height / 1000);
  const street = focus ? Math.max(.41, Math.min(1.82, focus.width*.89/focus.distance/aspect)) : 0.74 / Math.max(0.86, aspect * 0.69);
  const scalar = globe + (street - globe) * approach;
  return {
    eye: [site.x * approach, height, site.z * approach],
    east,
    up,
    look,
    yaw,
    extent: [scalar * aspect, scalar],
  };
}
