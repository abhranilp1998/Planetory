// Local tangent frame in metres: east = +x, south = +z, up = +y.
// The small sample uses the same code path as a coordinate selected by a visitor.
import { VectorTile, Pbf, classifyRings } from "./vendor/street-codecs.js";

import { presetAt, locateKolkata, frameLandmark } from "./kolkata.js";

const vectors = "https://tiles.openfreemap.org";
const heights = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const local = ([lat, lon]) => lat === 22.57 && lon === 88.36;
const roadWidth = {
  motorway: 14,
  trunk: 13,
  primary: 12,
  secondary: 10,
  tertiary: 8,
  minor: 5.4,
  service: 3.6,
  residential: 5.4,
  track: 3,
  path: 1.8,
};
const distance = ([x, z]) => Math.hypot(x, z);

export function grid([lat, lon], zoom) {
  const rad = (lat * Math.PI) / 180,
    n = 2 ** zoom;
  return {
    x: (lon / 360 + 0.5) * n,
    z: (0.5 - Math.asinh(Math.tan(rad)) / (2 * Math.PI)) * n,
    n,
    size: (2 * Math.PI * 6371000 * Math.cos(rad)) / n,
  };
}
export function tilesFor(center, radius) {
  const { x, z, n, size } = center,
    r = radius / size;
  const tiles = [];
  for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
    for (
      let j = Math.max(0, Math.floor(z - r));
      j <= Math.min(n - 1, Math.floor(z + r));
      j++
    ) {
      tiles.push({ i, j, col: ((i % n) + n) % n, row: j });
    }
  }
  return tiles;
}

// Decode feature groups individually. A single MVT feature can include
// thousands of unrelated outer rings and their courtyard holes.
export function readTile(city, bytes, { i, j }, center) {
  const { layers } = new VectorTile(new Pbf(bytes));
  for (const key of [
    "building",
    "transportation",
    "transportation_name",
    "water",
    "landcover",
    "park",
  ]) {
    const layer = layers[key];
    if (!layer) continue;
    const scale = center.size / layer.extent;
    const point = (p) => [
      (i - center.x) * center.size + p.x * scale,
      (j - center.z) * center.size + p.y * scale,
    ];
    for (let k = 0; k < layer.length; k++) {
      const item = layer.feature(k),
        p = item.properties;
      if (item.type === 2 && key.startsWith("transportation")) {
        const width = roadWidth[p.class];
        if (
          !Number.isFinite(width) ||
          p.brunnel === "tunnel" ||
          p.brunnel === "bridge"
        )
          continue;
        const named = key === "transportation_name";
        const name = p["name:en"] || p.name || p["name:latin"];
        if (named && !name) continue;
        for (const line of item.loadGeometry()) {
          const path = line.map(point);
          (named ? city.names : city.roads).push({ width, path, name });
        }
      } else if (item.type === 3) {
        for (const polygon of classifyRings(item.loadGeometry())) {
          const rings = polygon.map((ring) => ring.slice(0, -1).map(point));
          if (key === "building") {
            const first = rings[0][0];
            if (!first || distance(first) > city.radius + 60) continue;
            const h = Math.min(1000, Number(p.render_height) || 5);
            const base = Math.max(0, Number(p.render_min_height) || 0);
            if (h <= base) continue;
            // Use fixed tile coordinates, independent of camera position.
            const corner = polygon[0][0];
            const u = ((i + center.n) % center.n) * layer.extent + corner.x;
            const v = j * layer.extent + corner.y;
            const key = Math.abs(Math.sin(u * 81.79 + v * 2.25) * 621.78) % 1;
            city.blocks.push({
              rings,
              h,
              base,
              key,
              source: h === 5 && !base ? "default" : "map",
            });
          } else if (
            key === "water" ||
            key === "park" ||
            ["wood", "grass", "farmland"].includes(p.class)
          ) {
            city.land.push({ rings, water: key === "water" });
          }
        }
      }
    }
  }
}

// Terrarium PNG, pixel centres at i + 0.5. Smooth the radar surface
// slightly to keep isolated rooftop returns out of the road profile.
export function elevationGrid(center, tiles) {
  function sample(x, z) {
    const i = Math.floor(x / 256),
      j = Math.floor(z / 256);
    const pixels = tiles.get(i + "/" + j);
    if (!pixels) return NaN;
    const offset = 4 * ((z - j * 256) * 256 + x - i * 256);
    return (
      pixels[offset] * 256 +
      pixels[offset + 1] +
      pixels[offset + 2] / 256 -
      32768
    );
  }
  const cache = new Map();
  function smooth(i, j) {
    const key = j * 2097152 + i;
    if (cache.has(key)) return cache.get(key);
    let value = 0,
      weight = 0;
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        const h = sample(i + x, j + y),
          w = (2 - Math.abs(x)) * (2 - Math.abs(y));
        if (Number.isFinite(h)) {
          value += h * w;
          weight += w;
        }
      }
    const result = weight ? value / weight : 0;
    cache.set(key, result);
    return result;
  }
  return (x, z) => {
    const u = (center.x + x / center.size) * 256 - 0.5,
      v = (center.z + z / center.size) * 256 - 0.5;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j;
    return (
      (smooth(i, j) * (1 - a) + smooth(i + 1, j) * a) * (1 - b) +
      (smooth(i, j + 1) * (1 - a) + smooth(i + 1, j + 1) * a) * b
    );
  };
}

function inside([x, z], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) hit = !hit;
  }
  return hit;
}

// The local Open Buildings raster is a 4 m grid in the Kolkata sample's
// Mercator frame. Estimate heights only for otherwise generic outlines.
// A median of interior cells resists spill from a taller adjacent building.
const anchor = grid([22.57, 88.36], 14);
function rasterFrame(target) {
  const g = grid(target, 14);
  return {
    x: (g.x - anchor.x) * anchor.size,
    z: (g.z - anchor.z) * anchor.size,
    scale: anchor.size / g.size,
  };
}

export function applyHeights(city, target, pixels) {
  const { x, z, scale } = rasterFrame(target);
  for (const block of city.blocks) {
    if (block.source !== "default") continue;
    const cells = [];
    let left = 420,
      top = 420,
      right = 0,
      bottom = 0;
    for (const [a, b] of block.rings[0]) {
      const i = Math.floor(210 + (x + a * scale) / 4),
        j = Math.floor(210 + (z + b * scale) / 4);
      left = Math.min(left, i);
      right = Math.max(right, i);
      top = Math.min(top, j);
      bottom = Math.max(bottom, j);
    }
    let total = 0;
    for (let j = Math.max(0, top); j <= Math.min(419, bottom); j++) {
      for (let i = Math.max(0, left); i <= Math.min(419, right); i++) {
        const point = [
          ((i - 209.5) * 4 - x) / scale,
          ((j - 209.5) * 4 - z) / scale,
        ];
        if (!contains(block, point)) continue;
        total++;
        const h = pixels[(j * 420 + i) * 4] / 2;
        if (h >= 2 && h <= 100) cells.push(h);
      }
    }
    if (cells.length < 2 || cells.length * 2 < total) continue;
    cells.sort((a, b) => a - b);
    block.h = cells[Math.floor(cells.length / 2)];
    block.source = "research";
  }
}

export function sceneSummary(city) {
  const counts = { map: 0, research: 0, default: 0 };
  for (const block of city.blocks) counts[block.source] = (counts[block.source] ?? 0) + 1;
  return {
    ...counts,
    polygons: city.blocks.length,
    spacing: Math.round(city.spacing),
    elevation: Math.round(city.elevation(city.site.x, city.site.z)),
  };
}

function contains(feature, point) {
  return feature.rings.reduce((v, r) => v !== inside(point, r), false);
}

export function landingSite(city) {
  const water = city.land?.filter((shape) => shape.water) ?? [];
  const wet = (point) => water.some((shape) => contains(shape, point));
  if (wet([0, 0]))
    return { x: 0, z: 0, yaw: 0, d: 0, offRoad: true, water: true };
  const nearby = city.blocks.filter((b) => b.base < 2);
  const clear = (p) => !wet(p) && !nearby.some((b) => contains(b, p));
  const choices = [];
  for (const { path, width } of city.roads) {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        dx = path[i][0] - a,
        dz = path[i][1] - b;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const t = Math.max(0, Math.min(1, -(a * dx + b * dz) / (len * len)));
      const x = a + dx * t,
        z = b + dz * t,
        d = Math.hypot(x, z);
      if (d > 110) continue;
      const yaw = Math.atan2(dx, -dz);
      choices.push({
        x,
        z,
        d,
        yaw,
        score: d + Math.max(0, 7 - width) * 2 + Math.max(0, 16 - len),
      });
    }
  }
  const point = choices
    .sort((a, b) => a.score - b.score)
    .find((c) => clear([c.x, c.z]));
  if (!point)
    return clear([0, 0]) ? { x: 0, z: 0, yaw: 0, d: 0, offRoad: true } : null;
  let nearest = 10;
  for (const { path, name } of city.names) {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        dx = path[i][0] - a,
        dz = path[i][1] - b;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((point.x - a) * dx + (point.z - b) * dz) / (dx * dx + dz * dz),
        ),
      );
      const d = Math.hypot(point.x - a - t * dx, point.z - b - t * dz);
      if (d < nearest) {
        nearest = d;
        point.name = name;
      }
    }
  }
  return point;
}

async function get(url, signal) {
  const result = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!result.ok) throw Error("Tile unavailable");
  return result;
}
async function pixelsFrom(url, signal, size = 256) {
  const response = await get(url, signal);
  const image = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
  });
  const canvas = document.createElement("canvas");
  if (image.width !== size || image.height !== size) {
    image.close();
    throw Error("Unexpected raster size");
  }
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  image.close();
  return ctx.getImageData(0, 0, size, size).data;
}

export function dataset(target) {
  const center = grid(target, 14);
  return {
    radius: Math.min(740, center.size * 0.47),
    blocks: [],
    roads: [],
    names: [],
    land: [],
  };
}
export async function loadCity(target, signal) {
  const city = dataset(target),
    center = grid(target, 14),
    terrain = grid(target, 12);
  const bundled = presetAt(target);
  const pixels = new Map();
  const elevation = tilesFor(terrain, 1450).map(async (tile) => {
    const url = bundled
      ? (tile.col === 3052 ? "./assets/kolkata/3052.png" : "./assets/kolkata/elevation.png")
      : heights + "/12/" + tile.col + "/" + tile.row + ".png";
    pixels.set(tile.i + "/" + tile.j, await pixelsFrom(url, signal));
  });
  async function roads() {
    let template;
    if (!bundled) {
      const index = await get(vectors + "/planet", signal);
      const json = await index.json();
      template = json.tiles[0];
      if (!template.startsWith(vectors + "/planet/"))
        throw Error("Unexpected tile source");
    }
    await Promise.all(
      tilesFor(center, city.radius).map(async (tile) => {
        const url = bundled
          ? "./assets/kolkata/" + (local(target) ? tile.row : tile.col) + ".pbf"
          : template
              .replace("{z}", 14)
              .replace("{x}", tile.col)
              .replace("{y}", tile.row);
        const response = await get(url, signal);
        const bytes = await response.arrayBuffer();
        if (!signal.aborted)
          readTile(city, new Uint8Array(bytes), tile, center);
      }),
    );
  }
  const frame = rasterFrame(target);
  const heightGrid =
    Math.max(Math.abs(frame.x), Math.abs(frame.z)) < 840 + city.radius
      ? pixelsFrom("./assets/kolkata/heights.png", signal, 420).catch(
          () => null,
        )
      : null;
  const [research] = await Promise.all([heightGrid, ...elevation, roads()]);
  if (signal.aborted) throw Error("Scene cancelled");
  if (research) applyHeights(city, target, research);
  city.spacing = terrain.size / 256;
  city.elevation = elevationGrid(terrain, pixels);
  locateKolkata(city,target,grid);
  city.site = landingSite(city);
  frameLandmark(city);
  if (!city.site) throw Error("No clear landing point");
  if (city.site.water) {
    // Bathymetric samples describe the bed, not the water surface.
    const elevation = city.elevation;
    const level = Math.max(0, elevation(0, 0));
    city.elevation = (x, z) => Math.max(level, elevation(x, z));
  }
  return city;
}

// Keep walking inside the detailed part of this tile set. Test the swept
// path in small increments so a slow frame cannot jump through a building.
export function walker(city) {
  const { site } = city;
  const limit = Math.min(95, Math.max(0, city.radius - site.d - 15));
  const obstacles = [
    ...city.land.filter((s) => s.water),
    ...city.blocks.filter((b) => b.base < 2),
  ]
    .map((shape) => {
      let left = Infinity,
        right = -Infinity,
        north = Infinity,
        south = -Infinity;
      for (const [x, z] of shape.rings[0]) {
        left = Math.min(x, left);
        right = Math.max(x, right);
        north = Math.min(z, north);
        south = Math.max(z, south);
      }
      return { shape, left, right, north, south };
    })
    .filter(
      (b) =>
        b.left <= site.x + limit + 1 &&
        b.right >= site.x - limit - 1 &&
        b.north <= site.z + limit + 1 &&
        b.south >= site.z - limit - 1,
    );
  let point = { ...site };
  const clear = (x, z) =>
    !obstacles.some(
      ({ shape, left, right, north, south }) =>
        x >= left &&
        x <= right &&
        z >= north &&
        z <= south &&
        contains(shape, [x, z]),
    );
  return {
    get point() {
      return point;
    },
    get offset() {
      return Math.hypot(point.x - site.x, point.z - site.z);
    },
    reset() {
      point = { ...site };
    },
    step(yaw, metres) {
      if (site.water || !Number.isFinite(yaw) || !Number.isFinite(metres))
        return "No walking here";
      const n = Math.ceil(Math.abs(metres) / 0.18);
      for (let i = 0; i < n; i++) {
        const x = point.x + (Math.sin(yaw) * metres) / n,
          z = point.z - (Math.cos(yaw) * metres) / n;
        if (Math.hypot(x - site.x, z - site.z) > limit)
          return "Edge of local model";
        if (
          !clear(x, z) ||
          !clear(x + 0.28, z) ||
          !clear(x - 0.28, z) ||
          !clear(x, z + 0.28) ||
          !clear(x, z - 0.28)
        )
          return "Path blocked · turn to continue";
        point = { ...site, x, z };
      }
      return "";
    },
  };
}
