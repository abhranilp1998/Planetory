// Orthographic camera. +x points right, +y up, +z toward the observer.
// Flattening and equatorial radii: JPL / NASA planetary fact sheets.
// The starting view is composed for inspection, not today's sky geometry.
const figures = {
  // Circumstellar debris distances are compressed for inspection.
  vega: [0, 1.47, 0, 1.3, 3.3],
  fomalhaut: [0, 0.42, 0.97, 1.3, 3.4],
  // Frame the south-polar side seen by Voyager. The grid on the far
  // side of Miranda represents the blank area in NASA's map.
  miranda: [0, -1.065, 0.08],
  triton: [0, -0.49, 0.21],
  mimas: [0, 0.17, 0.07],
  iapetus: [0, 0.21, -0.09],
  mercury: [0, 0.12, 0],
  venus: [0, 0.16, -0.046],
  earth: [0.003353, 0.27, 0],
  mars: [0.00589, 0.19, 0.26],
  jupiter: [0.06487, 0.115, 0.065, 122500 / 71492, 129000 / 71492],
  saturn: [0.09796, 0.36, 0.29, 1.23, 2.26],
  uranus: [0.02293, 0.47, -1.435, 41000 / 25559, 51900 / 25559],
  neptune: [0.01708, 0.29, 0.435, 40500 / 24764, 64500 / 24764],
};
const standard = [0, 0.19, 0];
export function figure(id) {
  const [f, lat, roll, inner = 0, outer = 0] = figures[id] || standard;
  return { q: 1 / ((1 - f) * (1 - f)) - 1, lat, roll, inner, outer };
}
export function homePose(id) {
  const { lat, roll } = figure(id);
  const yaw =
    {
      miranda: -1.37,
      europa: 1.14,
      io: -1.81,
      ganymede: 2.3,
      callisto: -0.27,
      enceladus: 0.72,
      iapetus: 1.11,
      triton: 1.32,
      mimas: 0.14,
    }[id] ?? 0.35;
  return { yaw, lat, roll };
}
// Rotate both the pole and a reference meridian by the same view-space
// rotation. Reconstruct longitude relative to the new projected equator.
// Axial spin, unlike a camera drag, never moves a planet's equatorial plane.
export function turn({ yaw, lat, roll }, dx, dy) {
  const u = Math.sin(roll),
    v = Math.cos(roll),
    s = Math.sin(lat),
    c = Math.cos(lat);
  const sx = Math.sin(dx),
    cx = Math.cos(dx),
    sy = Math.sin(dy),
    cy = Math.cos(dy);
  function rotate(x, y, z) {
    const t = sy * y + cy * z;
    return [cx * x + sx * t, cy * y - sy * z, cx * t - sx * x];
  }
  const [x, y, z] = rotate(-u * c, v * c, s);
  const [ex, ey, ez] = rotate(v, u, 0);
  const tilt = Math.atan2(-x, y),
    opening = Math.atan2(z, Math.hypot(x, y));
  const a = Math.cos(tilt),
    b = Math.sin(tilt);
  return {
    roll: tilt,
    lat: opening,
    yaw:
      yaw +
      Math.atan2(
        z * (b * ex - a * ey) + Math.cos(opening) * ez,
        a * ex + b * ey,
      ),
  };
}
export function ringTarget(el, id, lat, roll, large) {
  const { outer } = figure(id);
  const visible = large && !!outer;
  el.classList.toggle("ringed-target", visible);
  if (!visible) return;
  const key = [id, lat.toFixed(4), roll.toFixed(4)].join("/");
  if (el.dataset.orientation === key) return;
  el.dataset.orientation = key;
  el.style.setProperty("--ring-span", outer * 100 + "%");
  el.style.setProperty(
    "--ring-open",
    Math.max(10, outer * Math.abs(Math.sin(lat)) * 100) + "%",
  );
  el.style.setProperty("--ring-roll", -roll + "rad");
}
// Evaluate the analytic line-of-sight intersections used by both renderers.
export function intersections(id, lat, roll, px, py) {
  const { q, inner, outer } = figure(id);
  const x = Math.cos(roll) * px + Math.sin(roll) * py;
  const y = -Math.sin(roll) * px + Math.cos(roll) * py;
  const s = Math.sin(lat),
    c = Math.cos(lat),
    w = 1 + q * s * s;
  const discriminant = w * (1 - x * x) - (1 + q) * y * y;
  const surface =
    discriminant < 0
      ? -Infinity
      : (Math.sqrt(discriminant) - q * s * c * y) / w;
  const opening = Math.abs(s) < 0.002 ? (s < 0 ? -0.002 : 0.002) : s;
  const radius = Math.hypot(x, y / opening);
  const ring =
    outer && radius > inner && radius < outer ? (-c * y) / opening : -Infinity;
  return { surface, ring, visible: ring > surface };
}
