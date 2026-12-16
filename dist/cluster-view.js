import { basis } from "./moon-geometry.js";
import { modelAsset } from "./model-loading.js";

const cache = new Map();
const cap = (n, a, b) => Math.min(b, Math.max(a, n));
const colors = ["#adc8ff", "#cbdfff", "#f6f5ed", "#ffe0ae", "#ffaf7d"];
const tones = [
  "158,192,255",
  "184,208,255",
  "220,225,239",
  "255,207,148",
  "255,157,121",
];
function tint(index, spectrum) {
  if (/type (?:WN|WC|O[\d ])/i.test(spectrum || "")) return 0;
  if (index == null) return 2;
  return cap(Math.round((index + 0.25) * 2.35), 0, 4);
}
export function loadCluster(id) {
  if (!cache.has(id))
    cache.set(
      id,
      modelAsset("./assets/clusters/" + id + ".js", async (url) => {
        const { members, radius } = await import(url);
        if (!members.length || !(radius > 0))
          throw Error("Empty cluster catalog");
        const baseline = [...members]
          .map((row) => row[5])
          .sort((a, b) => a - b)[Math.floor(members.length * 0.05)];
        const points = members.map(
          ([
            id,
            name,
            x,
            y,
            z,
            mag,
            color,
            ra,
            dec,
            distance,
            depth,
            band,
            detail,
          ]) => ({
            id,
            name,
            point: [x, y, z],
            mag,
            color,
            ra,
            dec,
            distance,
            depth,
            band,
            detail,
            tone: tint(color, detail),
            brightness: cap(Math.exp((baseline - mag) * 0.19), 0.07, 2.8),
          }),
        );
        const ordered = [...points].sort((a, b) => a.mag - b.mag);
        const stride = Math.ceil(ordered.length / 190);
        const preview = {
          radius,
          points: ordered.filter((_, i) => i < 28 || i % stride === 0),
        };
        return { points, radius, preview };
      }),
    );
  return cache.get(id);
}

export function projectCluster(pose, data, x, y, width) {
  const scale = width / (data.radius * 2);
  const matrix = basis(pose);
  const points = data.points.map((star) => {
    const [a, b, c] = star.point;
    const east = matrix[0] * a + matrix[1] * b + matrix[2] * c;
    const north = matrix[3] * a + matrix[4] * b + matrix[5] * c;
    const depth = matrix[6] * a + matrix[7] * b + matrix[8] * c;
    return {
      star,
      depth,
      x: x + east * scale,
      y: y - north * scale,
      size: cap(
        (0.57 + star.brightness * 1.72) *
          Math.sqrt(Math.max(0.04, width / 460)),
        0.42,
        8,
      ),
    };
  });
  points.sort((a, b) => a.depth - b.depth);
  return points;
}

export function clusterHits(points, x, y, radius = 18) {
  const hits = [];
  for (const p of points) {
    const distance = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (distance < Math.max(p.size + 3, radius) ** 2)
      hits.push({ p, distance });
  }
  return hits
    .sort((a, b) => a.distance - b.distance || b.p.depth - a.p.depth)
    .map(({ p }) => p.star);
}

export class ClusterRenderer {
  sprite(tone) {
    this.sprites ??= new Map();
    if (!this.sprites.has(tone)) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 40;
      const c = canvas.getContext("2d");
      const blend = c.createRadialGradient(20, 20, 0, 20, 20, 20);
      const rgb = tones[tone];
      blend.addColorStop(0, "rgba(" + rgb + ",.8)");
      blend.addColorStop(0.16, "rgba(" + rgb + ",.36)");
      blend.addColorStop(0.45, "rgba(" + rgb + ",.09)");
      blend.addColorStop(1, "rgba(" + rgb + ",0)");
      c.fillStyle = blend;
      c.fillRect(0, 0, 40, 40);
      this.sprites.set(tone, canvas);
    }
    return this.sprites.get(tone);
  }
  draw(c, node, x, y, width, pose, primary = false) {
    const asset = loadCluster(node.id),
      data = asset.value;
    if (!data) return asset.state;
    const old = c.globalAlpha;
    const points = projectCluster(
      pose,
      // Resolve every catalog member once a collection preview is large
      // enough. Keep the sampled set for small index marks on phones.
      primary || width >= 240 ? data : data.preview,
      x,
      y,
      width,
    );
    if (primary) this.points = points;
    const depthWeight = 1 / data.radius;
    for (const p of points) {
      const { star } = p;
      // Keep the smallest known members visible against the sky at index
      // scale. This changes only the display radius, never the positions.
      const size = primary ? p.size : Math.hypot(p.size, .86);
      if (
        p.x < -16 ||
        p.y < -16 ||
        p.x > c.canvas.width + 16 ||
        p.y > c.canvas.height + 16
      )
        continue;
      const level = cap(
        0.53 + star.brightness * 0.37 + p.depth * depthWeight * 0.13,
        0.25,
        1,
      );
      c.globalAlpha = old * level;
      if (size > 1.05) {
        const glow = size * 5.4;
        c.drawImage(
          this.sprite(star.tone),
          p.x - glow * 0.5,
          p.y - glow * 0.5,
          glow,
          glow,
        );
      }
      c.fillStyle = colors[star.tone];
      c.beginPath();
      c.arc(p.x, p.y, size * 0.62, 0, 2 * Math.PI);
      c.fill();
    }
    c.globalAlpha = old;
    if (primary && width > 40) this.annotations(c, data, points, x, y, width);
    return "ready";
  }
  annotations(c, data, points, x, y, width) {
    const chart = c.canvas,
      size = c.getTransform().a || 1;
    const w = chart.width / size,
      h = chart.height / size;
    const labels = [];
    c.save();
    c.font = "500 11px system-ui, sans-serif";
    c.strokeStyle = "#f9d397";
    c.lineWidth = 1;
    const marked = points.find((p) => p.star.id === this.selected);
    const targets = marked
      ? [marked]
      : points.filter((p) => p.star.name).reverse();
    for (const p of targets) {
      const text = p.star.name || p.star.id;
      const xx = p.x + Math.max(8, p.size + 4),
        yy = p.y + 3;
      const width = c.measureText(text).width;
      if (
        xx < (w < 600 ? 12 : w * 0.35) ||
        xx + width > w - 9 ||
        yy < 93 ||
        yy > h * (w < 600 ? 0.57 : 0.78)
      )
        continue;
      if (
        labels.some(
          ([a, b, edge]) =>
            Math.abs(yy - b) < 15 && xx < edge + 9 && xx + width > a - 9,
        )
      )
        continue;
      if (!marked && labels.length >= (w < 600 ? 4 : 7)) break;
      labels.push([xx, yy, xx + width]);
      c.beginPath();
      c.arc(p.x, p.y, Math.max(4, p.size + 1), 0, 2 * Math.PI);
      c.stroke();
      c.fillStyle = "#ffdfa9";
      c.fillText(text, xx, yy);
    }
    const pixelsPerPc = width / (2 * data.radius);
    const want = 60 / pixelsPerPc,
      order = 10 ** Math.floor(Math.log10(want));
    const unit = (want / order >= 5 ? 5 : want / order >= 2 ? 2 : 1) * order;
    const span = pixelsPerPc * unit;
    const xx = cap(x - 32, 8, w - span - 8);
    const yy = cap(
      y + Math.min(width * 0.46, h * 0.2),
      100,
      h * (w < 600 ? 0.56 : 0.77),
    );
    c.strokeStyle = "#b5c9e39c";
    c.beginPath();
    c.moveTo(xx, yy - 3);
    c.lineTo(xx, yy);
    c.lineTo(xx + span, yy);
    c.lineTo(xx + span, yy - 3);
    c.stroke();
    c.fillStyle = "#bac9df";
    c.textAlign = "center";
    c.fillText(Number(unit.toPrecision(2)) + " pc", xx + span * 0.5, yy + 13);
    c.restore();
  }
}
