// Azimuthal equidistant projection from inside the celestial sphere.
// RA increases counterclockwise around the north pole, clockwise in the south.
import { objects } from "./cosmic-objects.js";
export const polarStars = objects.get("star-chart").children.map((id) => [id]);
export function disks(w, h) {
  if (w >= 550 && h < 560) {
    const top = w <= 730 ? 80 : 58;
    const radius = Math.min(w * 0.134, (h - top - 65) / 2 - 17);
    return [1, -1].map((pole) => ({
      pole,
      x: w * 0.67 - pole * radius * 1.13,
      y: (h + top - 65) * 0.5,
      radius,
    }));
  }
  const compact = w < 600,
    vertical = w / h < 0.85;
  const top = compact ? 123 : 135,
    bottom = h - (compact ? (h < 715 ? 175 : 200) : 202);
  const cy = (top + bottom) / 2,
    space = Math.max(80, bottom - top);
  const radius = Math.max(
    26,
    Math.min(
      vertical ? w * 0.41 : w * 0.226,
      vertical ? space * 0.219 : space * 0.455,
    ),
  );
  return [1, -1].map((pole) => ({
    x: w * 0.5 - (vertical ? 0 : pole * radius * 1.1),
    y: cy - (vertical ? pole * radius * 1.13 : 0),
    radius,
    pole,
  }));
}
export function projectStar({ ra, dec, mag }, [north, south]) {
  const disk = dec >= 0 ? north : south;
  const a = (ra * Math.PI) / 12,
    r = disk.radius * (1 - Math.abs(dec) / 90);
  return {
    x: disk.x + disk.pole * r * Math.sin(a),
    y: disk.y + r * Math.cos(a),
    width: Math.max(16, 36 - (mag ?? 5.8) * 6),
    depth: 1,
  };
}
export function polarMap(w, h) {
  const pair = disks(w, h);
  const stars = polarStars.map(([id]) => ({
    id,
    ...projectStar(objects.get(id).coordinates, pair),
  }));
  return withSeparation(stars);
}
export function withSeparation(stars) {
  // Let each target expand to a comfortable size as its neighbors separate.
  for (const s of stars) {
    let separation = Infinity;
    for (const b of stars)
      if (s !== b)
        separation = Math.min(separation, Math.hypot(s.x - b.x, s.y - b.y));
    s.separation = separation;
  }
  return stars;
}
export function drawGrid(c, w, h, x, y, zoom) {
  c.save();
  c.translate(x, y);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "10px ui-monospace,monospace";
  for (const disk of disks(w, h)) {
    const cx = (disk.x - w * 0.5) * zoom,
      cy = (disk.y - h * 0.46) * zoom,
      r = disk.radius * zoom;
    const gradient = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    gradient.addColorStop(0, "#101b2a");
    gradient.addColorStop(1, "#050b15");
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = gradient;
    c.fill();
    c.strokeStyle = "#cead755c";
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    for (let i = 1; i <= 2; i++) {
      c.moveTo(cx + (r * i) / 3, cy);
      c.arc(cx, cy, (r * i) / 3, 0, Math.PI * 2);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        dx = disk.pole * Math.sin(a),
        dy = Math.cos(a);
      c.moveTo(cx, cy);
      c.lineTo(cx + r * dx, cy + r * dy);
      if (i % 3 === 0 && i !== 0) {
        c.fillStyle = "#b7c5d9a6";
        c.fillText(
          i === 6 ? (disk.pole === 1 ? "NORTH" : "SOUTH") : i * 2 + "h",
          cx + (r + 11) * dx,
          cy + (r + 9) * dy,
        );
      }
    }
    c.strokeStyle = "#9dbedf28";
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.restore();
}

// Use final screen positions, even while a pinch or pan is settling.
// Include the whole link if the tap lands at a corner of its hit box.
export function nearbyTargets(points, x, y, width, height, radius, directId) {
  const found = [];
  for (const [id, p] of points) {
    if (!(p.px >= 0 && p.px <= width && p.py >= 0 && p.py <= height)) continue;
    const distance = Math.hypot(x - p.px, y - p.py);
    if (distance <= radius || id === directId) found.push({ id, distance });
  }
  return found.sort((a, b) => a.distance - b.distance).map((hit) => hit.id);
}
