import { withSeparation } from "./polar-sky.js";

const tau = 2 * Math.PI;
export function horizonDisk(w, h) {
  if (w >= 550 && h < 560) {
    const top = w <= 730 ? 81 : 58,
      bottom = h - 64;
    return {
      cx: w * 0.722,
      cy: (top + bottom) / 2,
      radius: Math.min(w * 0.227, (bottom - top) / 2 - 18),
    };
  }
  const side = w >= 960 && w / h >= 1.35;
  const top = w <= 730 ? 154 : 160;
  const bottom = side ? h - 100 : h - (w <= 600 ? (h < 715 ? 194 : 204) : 229);
  const cx = w * (side ? 0.595 : 0.5);
  const radius = Math.max(
    28,
    Math.min(w * (side ? 0.31 : 0.426), (bottom - top) / 2 - 19),
  );
  return { cx, cy: (bottom + top) / 2, radius };
}

export function horizonMap(targets, w, h) {
  const { cx, cy, radius } = horizonDisk(w, h);
  return withSeparation(
    targets.map((point) => {
      const a = (point.azimuth * tau) / 360,
        r = radius * (1 - point.altitude / 90);
      // View from inside the celestial sphere, looking up.
      return {
        ...point,
        depth: 1,
        x: cx - r * Math.sin(a),
        y: cy - r * Math.cos(a),
      };
    }),
  );
}

export function direction(p) {
  const name = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    Math.round(Math.round(p.azimuth) / 45) % 8
  ];
  return (
    Math.round(p.altitude) +
    "° up · " +
    (Math.round(p.azimuth) % 360) +
    "° " +
    name
  );
}

export function drawHorizon(c, w, h, x, y, zoom, light) {
  const { cx, cy, radius } = horizonDisk(w, h);
  const r = radius * zoom;
  c.save();
  c.translate(x + (cx - w * 0.5) * zoom, y + (cy - h * 0.46) * zoom);
  c.textAlign = "center";
  c.textBaseline = "middle";
  const daylight = light === "Daylight";
  const sky = c.createRadialGradient(0, 0, 0, 0, 0, r);
  sky.addColorStop(0, daylight ? "#0c223b" : "#080f21");
  sky.addColorStop(0.77, daylight ? "#124169" : "#10203b");
  sky.addColorStop(
    1,
    daylight ? "#387095" : light === "Night" ? "#192e45" : "#714338",
  );
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.fillStyle = sky;
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = "#a8c9e07d";
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72,
      dx = Math.cos(a),
      dy = Math.sin(a);
    const start = i % 6 === 0 ? 0 : r - (i % 3 === 0 ? 9 : 4);
    c.moveTo(start * dx, start * dy);
    c.lineTo(dx * r, dy * r);
  }
  c.strokeStyle = "#aecbe036";
  c.stroke();
  c.setLineDash([2, 4]);
  for (const fraction of [1 / 3, 2 / 3]) {
    c.beginPath();
    c.arc(0, 0, r * fraction, 0, tau);
    c.strokeStyle = "#a0c9fb60";
    c.stroke();
    if (r > 183) {
      c.fillStyle = "#adc5dd";
      c.font = "10px ui-monospace,monospace";
      c.fillText(fraction < 0.5 ? "60°" : "30°", 14, -r * fraction - 9);
    }
  }
  c.font = "600 12px ui-monospace,monospace";
  ["N", "E", "S", "W"].forEach((dir, i) => {
    c.fillStyle = i === 0 ? "#ffcd89" : "#d1deef";
    c.fillText(
      dir,
      -Math.sin((tau * i) / 4) * (r + 12),
      -Math.cos((tau * i) / 4) * (r + 12),
    );
  });
  c.restore();
}

// Ringed points distinguish Solar System objects from stellar flares.
// Marker sizes encode object classes, not apparent angular diameters.
export function drawBodyMarker(c, x, y, d, color) {
  c.save();
  const r = d * 0.135;
  c.beginPath();
  c.arc(x, y, r + 2, 0, tau);
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.78, 0, tau);
  c.shadowColor = color;
  c.shadowBlur = 8;
  c.fillStyle = color;
  c.fill();
  c.restore();
}
