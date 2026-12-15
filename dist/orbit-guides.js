import { orbitalGuide } from "./orbit-camera.js";

// Draw in the same CSS-pixel coordinates as the projected body. The guide
// lives behind the opaque globe so it foreshortens and disappears pole-on.
export function drawOrbitGuide(
  c,
  id,
  pose,
  x,
  y,
  r,
  time,
  labels = true,
  local = true,
) {
  if (r < 10) return;
  const guide = orbitalGuide(id, pose, time);
  if (!guide) return; // No invented poles for exoplanets or distant stars.
  const { pole, normal, tangent } = guide;
  c.save();
  c.translate(x, y);
  c.globalAlpha *= Math.min(1, (r - 10) / 16);
  if (local && tangent) {
    const d = Math.hypot(tangent.x, tangent.y);
    if (d > 0.001) {
      // Local linearization of the actual path, not a second satellite orbit.
      const span = Math.min(4.5 * r, 1800);
      c.save();
      c.rotate(Math.atan2(tangent.y, tangent.x));
      const line = c.createLinearGradient(-span, 0, span, 0);
      line.addColorStop(0, "#edbc7700");
      line.addColorStop(0.5, "#edbc7775");
      line.addColorStop(1, "#edbc7700");
      c.strokeStyle = line;
      c.lineWidth = 1;
      c.globalAlpha *= Math.min(1, d * 5);
      c.beginPath();
      c.moveTo(-span, 0);
      c.lineTo(span, 0);
      c.stroke();
      c.restore();
    }
  }
  const length = r + Math.min(46, r * 0.36);
  function axis(v, color, dash, extent) {
    c.setLineDash(dash);
    c.lineWidth = 1;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(-v.x * extent, -v.y * extent);
    c.lineTo(v.x * extent, v.y * extent);
    c.stroke();
  }
  if (local && Math.abs(normal.x * pole.y - normal.y * pole.x) * r > 6)
    axis(normal, "#a9c8ec99", [2, 4], length * 0.96);
  axis(pole, "#ffce8cce", [5, 3], length);
  const px = pole.x * length,
    py = pole.y * length;
  if (Math.hypot(px, py) > r + 2) {
    c.fillStyle = "#ffcf8a";
    c.beginPath();
    c.arc(px, py, local ? 2 : 1.3, 0, Math.PI * 2);
    c.fill();
    if (local && labels && r >= 55) {
      c.font = "500 10px ui-monospace, monospace";
      c.textAlign = px < -8 ? "right" : "left";
      c.textBaseline = "middle";
      c.fillText("N", px + (px < -8 ? -6 : 6), py);
    }
  }
  c.restore();
}
