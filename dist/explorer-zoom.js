import { intersections, figure } from "./orientation.js";

// Sample the same oblate limb and equatorial plane as the globe renderer.
// A body passing behind another can still have a visible, selectable edge.
export function coversPoint(hit, point) {
  const dx = point.x - hit.x, dy = point.y - hit.y;
  const distance = Math.hypot(dx, dy);
  if (!hit.pose || !(hit.r > 0)) return distance <= hit.r;
  const { q, outer } = figure(hit.id);
  if (!q && !outer) return distance <= hit.r;
  if (distance > hit.r * (outer || 1)) return false;
  const ray = intersections(
    hit.id, hit.pose.lat, hit.pose.roll, dx / hit.r, -dy / hit.r,
  );
  return Number.isFinite(ray.surface) || ray.visible;
}

// CSS z-index groups are shared by siblings. Their projected depth, not
// distance to the pointer, determines which painted surface is in front.
export function frontDisk(hits, point) {
  let best;
  for (const hit of hits) {
    if (hit.sky || !coversPoint(hit, point)) continue;
    if (!best || hit.order > best.order ||
      (hit.order === best.order && (hit.depth ?? 0) >= (best.depth ?? 0)))
      best = hit;
  }
  return best;
}

// Resolve zoom intent from the projected, depth-tested hit list. Choose the
// actual disk before a neighbour's touch halo. Empty space remains pannable.
export function zoomTarget(
  hits,
  anchor,
  preferred,
  map,
  magnification,
  current,
) {
  if (anchor && !preferred) {
    const disk = frontDisk(hits, anchor);
    if (disk) return !map && disk.id === current ? null : disk;
  }
  if (!map && preferred === current) return null;
  let candidate = null,
    score = Infinity;
  for (const h of hits) {
    if (!map && h.id === current) continue;
    if (h.sky && (!anchor || h.id !== preferred)) continue;
    const d = anchor ? Math.hypot(h.x - anchor.x, h.y - anchor.y) : Infinity;
    const direct = h.id === preferred || d <= h.r;
    const near = Math.max(h.area, h.r + 10);
    if (!map && !direct && d > near) continue;
    if (h.sky && d > near) continue;
    if (
      !direct &&
      d > (map && magnification >= 4.8 ? Math.max(near, 32) : near)
    )
      continue;
    if (!direct && !anchor) continue;
    const value =
      (h.sky ? 5000 : 0) +
      (h.id === preferred ? -2000 : d <= h.r ? -1000 : 0) +
      (d <= h.r ? -(h.order || 0) + d / h.r : Math.max(0, d - h.r));
    if (!candidate || value < score) {
      score = value;
      candidate = h;
    }
  }
  return candidate;
}

export function approachGeometry(from, to, t) {
  return {
    x: from.x + t * (to.x - from.x),
    y: from.y + t * (to.y - from.y),
    r: from.r * Math.pow(to.r / from.r, t),
  };
}
