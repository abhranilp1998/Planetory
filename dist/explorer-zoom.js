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
