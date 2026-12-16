// Every measurement below uses CSS pixels. The only conversion to physical
// pixels happens at the canvas boundary, so pins, paths and taps stay aligned.
import { orbitalPosition, orbitPath, exoplanetPosition } from "./astronomy.js";
import { systemCamera, viewVector } from "./orbit-camera.js";
import { figure, intersections } from "./orientation.js";

const tau = Math.PI * 2;
export function rotateOffset(dx, dy, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return { x: c * dx - s * dy, y: s * dx + c * dy };
}

// A wheel notch has the same start and end. In a pinch, the midpoint
// translates while the fingers change separation and can roll the camera.
export function anchorPan(focus, pan, from, to, ratio, angle = 0) {
  const p = rotateOffset(
    focus.x + pan.x - from.x,
    focus.y + pan.y - from.y,
    angle,
  );
  return { x: to.x - focus.x + ratio * p.x, y: to.y - focus.y + ratio * p.y };
}

// Sample in AU first. Rotating the camera never changes a planet's phase.
// The system previews and focused views use the same orbit and epoch.
export function sampleOrbits(system, now, steps = 112) {
  const solar = system.id === "sol";
  return system.planets.map((body) => {
    const point = solar
      ? orbitalPosition(body.id, now)
      : exoplanetPosition(body, now);
    const path = solar
      ? orbitPath(body.id, steps, now)
      : Array.from({ length: steps + 1 }, (_, k) => ({
          x: body.distanceAU * Math.cos((tau * k) / steps),
          y: body.distanceAU * Math.sin((tau * k) / steps),
          z: 0,
        }));
    return { body, point, path };
  });
}

export function projectOrbits(system, pose, geometry, tracks) {
  const project = systemCamera(system, pose, geometry);
  return tracks.map(({ body, point, path }) => {
    const at = (p) => project(p, body.distanceAU);
    return { id: body.id, ...at(point), path: path.map(at) };
  });
}

// Companion positions are schematic. We do not infer a 3D binary orbit
// or a current separation from an observation of projected separation.
const companionOffsets = {
  "rigil-kentaurus": [2.3, -0.25, 0.22],
  sirius: [1.63, -0.28, 0.23],
  antares: [-1.72, 0.27, -0.32],
  "eta-carinae": [1.44, 0.24, -0.33],
};
export function companionPosition(id, pose, focus) {
  const [x, y, z] = companionOffsets[id] || [1.65, -0.2, 0.2];
  const p = viewVector(pose, { x, y, z });
  const r = focus.width * 0.5;
  return { x: focus.x + r * p.x, y: focus.y + r * p.y, depth: r * p.depth };
}

// Split exactly at the sky plane, including an oblique crossing between
// sample vertices. Otherwise a segment pops across the limb on a drag.
export function splitOrbit(path) {
  const back = [],
    front = [];
  let side = path[0].depth < 0 ? back : front;
  side.push([path[0]]);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const next = b.depth < 0 ? back : front;
    if (next !== side) {
      const f = a.depth / (a.depth - b.depth);
      const cut = {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        depth: 0,
      };
      side.at(-1).push(cut);
      side = next;
      side.push([cut]);
    }
    side.at(-1).push(b);
  }
  return { back, front };
}

// The frontmost solid body wins a tap; the named label remains a separate
// route to a target behind the disk. Closely spaced, ambiguous taps can be
// resolved through the existing nearby-objects chooser.
export function nearbyOrbiters(points, x, y, tolerance) {
  const hits = [];
  for (const [id, p] of points) {
    if (p.hiddenByHost) continue;
    const d = Math.hypot(p.px - x, p.py - y);
    const r = p.drawRadius;
    const solid =
      d <= r ||
      (p.pose &&
        r > 0 &&
        d <= r * figure(id).outer &&
        intersections(
          id,
          p.pose.lat,
          p.pose.roll,
          (x - p.px) / r,
          (p.py - y) / r,
        ).visible);
    if (solid || d <= tolerance) hits.push({ id, d, depth: p.z, solid });
  }
  hits.sort((a, b) => a.d - b.d);
  const solid = hits.filter((p) => p.solid).sort((a, b) => b.depth - a.depth);
  if (solid.length) return [solid[0].id];
  if (hits.length > 1 && hits[1].d - hits[0].d > 8) return [hits[0].id];
  return hits.map((p) => p.id);
}

// Evaluate a small set of callout slots around each moon/planet. Avoid the
// disk, the controls, and previously placed labels. Keep a high cost on a
// label covering *any* orbiter, including one further along in the list.
export function orbitLabel(item, width, screen, points, used, host) {
  const { x, y, size } = item;
  const gap = width * 0.5 + Math.max(10, size * 0.5) + 8;
  const step = Math.max(22, size * 0.5 + 16);
  const outward = host && x < host.x ? -1 : 1;
  const vertical = host && y < host.y ? -1 : 1;
  let best,
    score = Infinity;
  const trySlot = (cx, cy, penalty) => {
    const left = Math.min(
      screen.width - width - 8,
      Math.max(8, cx - width * 0.5),
    );
    const top = Math.min(screen.bottom - 13, Math.max(screen.top + 13, cy));
    const right = left + width;
    const distance = Math.hypot(left + width / 2 - x, top - y);
    let cost = distance + penalty;
    if (cost >= score) return;
    for (const u of used) {
      if (
        top + 14 > u.top &&
        top - 14 < u.bottom &&
        left - 7 < u.right &&
        right + 7 > u.left
      )
        cost += 1500;
    }
    if (cost >= score) return;
    const near = (p, r) =>
      Math.hypot(
        Math.max(0, left - p.x, p.x - right),
        Math.max(0, Math.abs(top - p.y) - 11),
      ) < r;
    for (const p of points) {
      if (near(p, Math.max(16, p.size * 0.5 + 3))) cost += 700;
    }
    if (host && near(host, host.r + 5)) cost += 400;
    if (cost < score) {
      score = cost;
      best = { left, right, y: top, top: top - 12, bottom: top + 12 };
    }
  };
  trySlot(x, y + step * vertical, 0);
  trySlot(x, y - step * vertical, 6);
  for (const side of [outward, -outward]) {
    for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      trySlot(x + gap * side, y + 28 * k * vertical, side === outward ? 0 : 10);
    }
  }
  if (score > 350) {
    // A conjunction can hide several bodies in the same place. Reserve
    // independent link slots in the remaining space at the edge.
    for (let py = screen.top + 15; py <= screen.bottom - 10; py += 29) {
      for (let px = width / 2 + 10; px < screen.width; px += width + 16)
        trySlot(px, py, 4);
    }
  }
  return best;
}
