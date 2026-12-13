import { modelAsset } from "./model-loading.js";
import { disks } from "./polar-sky.js";
import { horizonDisk } from "./horizon.js";

const radians = Math.PI / 180;
const limit = (x, a, b) => Math.min(b, Math.max(a, x));
const unit = (ra, dec) => {
  const a = ra * radians,
    d = dec * radians;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const normalized = (p) => {
  const length = Math.hypot(...p);
  return p.map((n) => n / length);
};

// Follow the short arc between adjacent stars, including across RA 0h.
export function skyArc(ra, dec, endRa, endDec) {
  const a = unit(ra, dec),
    b = unit(endRa, endDec);
  const angle = Math.acos(
    limit(
      a.reduce((sum, x, i) => sum + x * b[i], 0),
      -1,
      1,
    ),
  );
  const steps = Math.max(1, Math.ceil(angle / (2 * radians)));
  return Array.from({ length: steps + 1 }, (_, i) =>
    normalized(mix(a, b, i / steps)),
  );
}

// The boundary of a projection is a cut, so its two sides must be drawn
// independently. Interpolate on the sphere up to the edge of each disk.
export function clipSkyEdge(a, b, altitude) {
  let low = 0,
    high = 1;
  const positive = altitude(a) >= 0;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) * 0.5;
    if (altitude(normalized(mix(a, b, mid))) >= 0 === positive) low = mid;
    else high = mid;
  }
  return normalized(mix(a, b, (low + high) * 0.5));
}

function pairs(values) {
  const points = [];
  for (let i = 0; i < values.length; i += 2)
    points.push(unit(values[i], values[i + 1]));
  return points;
}

let catalog;
function load() {
  return (catalog ??= modelAsset("./constellation-data.js", async (url) => {
    const data = await import(url);
    const stars = new Map();
    return {
      borders: data.borders.map(pairs),
      figures: data.figures.map(([, weight, ...coords]) => {
        const line = skyArc(...coords);
        stars.set(coords.slice(0, 2).join("/"), line[0]);
        stars.set(coords.slice(2).join("/"), line.at(-1));
        return [weight, line];
      }),
      stars,
      labels: data.labels.map(([code, name, ra, dec]) => ({
        code,
        name,
        point: unit(ra, dec),
      })),
    };
  }));
}

function projection(w, h, sky) {
  if (sky) {
    if (!sky.horizontal) return [];
    const { cx, cy, radius } = horizonDisk(w, h);
    const cache = new WeakMap();
    const horizontal = (point) => {
      let result = cache.get(point);
      if (!result) {
        result = sky.horizontal(point);
        cache.set(point, result);
      }
      return result;
    };
    return [
      {
        altitude: (point) => horizontal(point).altitude,
        project(point) {
          const { altitude, azimuth } = horizontal(point);
          const r = radius * (1 - limit(altitude, 0, 90) / 90);
          return [
            cx - r * Math.sin(azimuth * radians),
            cy - r * Math.cos(azimuth * radians),
          ];
        },
      },
    ];
  }
  return disks(w, h).map(({ pole, x, y, radius }) => ({
    altitude: (p) => p[2] * pole,
    project(p) {
      const a = Math.atan2(p[1], p[0]);
      const r =
        radius * (1 - Math.asin(limit(p[2] * pole, 0, 1)) / (Math.PI * 0.5));
      return [x + pole * r * Math.sin(a), y + r * Math.cos(a)];
    },
  }));
}

function strokePath(path, curve, map) {
  const { altitude, project } = map;
  let leading = false,
    a = curve[0];
  let visible = altitude(a) >= 0;
  for (const b of curve.slice(1)) {
    const next = altitude(b) >= 0;
    if (visible || next) {
      const edge = visible === next ? null : clipSkyEdge(a, b, altitude);
      if (!leading) path.moveTo(...project(visible ? a : edge));
      path.lineTo(...project(next ? b : edge));
    }
    a = b;
    visible = leading = next;
  }
}

export class SkyConstellations {
  constructor() {
    this.layers = { figures: true, borders: true, names: false };
  }
  status() {
    return load().state;
  }
  retry() {
    return load().retry();
  }
  prepare(data, w, h, sky) {
    const maps = projection(w, h, sky);
    const paths = Array.from({ length: 5 }, () => new Path2D());
    const names = [];
    for (const map of maps) {
      for (const curve of data.borders) strokePath(paths[0], curve, map);
      for (const [weight, curve] of data.figures)
        strokePath(paths[weight + 1], curve, map);
      for (const point of data.stars.values())
        if (map.altitude(point) >= 0) {
          const [x, y] = map.project(point);
          paths[4].moveTo(x + 0.45, y);
          paths[4].arc(x, y, 0.45, 0, 2 * Math.PI);
        }
      for (const entry of data.labels) {
        if (map.altitude(entry.point) >= 0)
          names.push({ ...entry, xy: map.project(entry.point) });
      }
    }
    return { data, w, h, sky, paths, names };
  }
  draw(c, w, h, x, y, zoom, sky = null) {
    const data = load().value;
    if (!data || Object.values(this.layers).every((active) => !active)) return;
    const p = this.frame;
    if (p?.data !== data || p.w !== w || p.h !== h || p.sky !== sky)
      this.frame = this.prepare(data, w, h, sky);
    const { paths, names } = this.frame;
    const ox = x - w * 0.5 * zoom,
      oy = y - h * 0.46 * zoom;
    c.save();
    c.translate(ox, oy);
    c.scale(zoom, zoom);
    if (this.layers.borders) {
      c.strokeStyle = "#82acd481";
      c.lineWidth = 0.74 / zoom;
      c.setLineDash([3 / zoom, 3 / zoom]);
      c.stroke(paths[0]);
      c.setLineDash([]);
    }
    if (this.layers.figures) {
      for (let i = 1; i <= 3; i++) {
        c.strokeStyle = ["", "#e7b77b80", "#f0c991b8", "#ffe0a8db"][i];
        c.lineWidth = (0.7 + i * 0.23) / zoom;
        c.stroke(paths[i]);
      }
      c.fillStyle = "#e9edf3a6";
      c.fill(paths[4]);
    }
    c.restore();
    if (this.layers.names) {
      c.save();
      c.font = "500 11px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillStyle = "#f2d6a8";
      c.strokeStyle = "#060b15";
      c.lineWidth = 3;
      const placed = [];
      for (const { code, name, xy } of names) {
        const xx = ox + xy[0] * zoom,
          yy = oy + xy[1] * zoom;
        if (xx < 12 || xx > w - 12 || yy < 80 || yy > h - 70) continue;
        const text = zoom > 1.75 ? name : code;
        const width = c.measureText(text).width * 0.5;
        if (
          placed.some(
            ([a, b, d]) =>
              Math.abs(a - xx) < width + d + 5 && Math.abs(b - yy) < 13,
          )
        )
          continue;
        placed.push([xx, yy, width]);
        c.strokeText(text, xx, yy);
        c.fillText(text, xx, yy);
      }
      c.restore();
    }
  }
}
