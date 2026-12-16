// Use the vertices submitted to the canvas, including the actual camera and
// epoch. Do not approximate an inclined, eccentric path with a screen ellipse.
// For Deep Sky the coordinates are pre-zoom. Explorer already uses CSS px.
export function orbitHits(tracks, point, tolerance, scale = 1) {
  const hits = [];
  if (!tracks?.length || !(scale > 0)) return hits;
  const range = tolerance / scale;
  for (const track of tracks) {
    let best = Infinity, x, y;
    function visit(path) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i-1], b = path[i];
        if (Math.min(a.x,b.x) > point.x + range || Math.max(a.x,b.x) < point.x - range ||
            Math.min(a.y,b.y) > point.y + range || Math.max(a.y,b.y) < point.y - range) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1,
          ((point.x - a.x)*dx + (point.y - a.y)*dy) / (dx*dx + dy*dy || 1)));
        const u = a.x + t*dx, v = a.y + t*dy;
        const d = (point.x-u)**2 + (point.y-v)**2;
        if (d < best) { best = d; x = u; y = v; }
      }
    }
    if (track.path) visit(track.path);
    else {
      track.back.forEach(visit);
      track.front.forEach(visit);
    }
    if (best <= range*range) hits.push({
      id: track.id, distance: Math.sqrt(best)*scale,
      dx: (x - point.x)*scale, dy: (y - point.y)*scale,
    });
  }
  hits.sort((a,b) => a.distance - b.distance);
  // At a projected crossing both tracks are meaningful targets.
  return hits.filter(h => h.distance <= hits[0].distance + 1.5);
}

// Lens travel is independent of texture resolution. Keep viewport projections
// within a subpixel-safe range, never allocate a texture at projected size.
export function lensRange(node, width, reference) {
  if (!node || node.scaleFactor) return reference;
  return Math.max(reference, 2 ** 18 / Math.max(1, width));
}

// At the end of the authored range, let a button land on the guide once.
// The next button press continues. A wheel or pinch never catches on a stop.
export function stepZoom(before, next, reference, manual) {
  return manual && before < reference && next > reference ? reference : next;
}

// Double sampling when the projected radius quadruples. This bounds the
// chord error of a magnified arc without slowing the ordinary system view.
export function orbitSteps(zoom, base) {
  return base * (zoom > 256 ? 16 : zoom > 64 ? 8 : zoom > 16 ? 4 : zoom > 4 ? 2 : 1);
}
