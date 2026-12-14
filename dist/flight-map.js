// The two services have opposite row/column order. Only request the visible
// street tiles at arrival. The globe and overview need no external images.
export const mercatorLimit = 85.0511287798;
export function tilePlan([lat, lon], altitude, aspect, width = 960) {
  if (Math.abs(lat) >= mercatorLimit || altitude > 700) return null;
  const streets = altitude <= 1;
  const phi = lat * Math.PI / 180;
  const circumference = 2 * Math.PI * 6371 * Math.cos(phi);
  const [fx, fy] = viewExtent(aspect, altitude);
  // Size labels in CSS pixels. A desktop street map squeezed down onto
  // a phone would give each glyph only a handful of pixels.
  const targetDensity = streets
    ? width / (2 * fx * 256 * 1.15)
    : 2.05;
  const desired = Math.log2(circumference / altitude * targetDensity);
  const streetLimit = Math.floor(Math.log2(circumference / altitude * 1.96 / Math.max(fx, fy)));
  const zoom = streets
    ? Math.max(2, Math.min(17, Math.round(desired), streetLimit))
    : Math.max(2, Math.min(14, Math.floor(desired)));
  const n = 2 ** zoom;
  const cx = n * (lon / 360 + .5);
  const cy = n * (.5 - Math.asinh(Math.tan(phi)) / (2 * Math.PI));
  const tilesPerKm = n / circumference;
  // Leave room for the oblique line of sight to the north of the target.
  const halfWidth = fx * altitude * tilesPerKm;
  const halfHeight = fy * altitude * tilesPerKm;
  const dx = streets ? halfWidth : halfWidth * 1.27 + .25;
  const dy = streets ? halfHeight : halfHeight * 1.42 + .25;
  const left = Math.floor(cx - dx), top = Math.max(0, Math.floor(cy - dy));
  const cols = Math.ceil(cx + dx) - left, rows = Math.min(n, Math.ceil(cy + dy)) - top;
  const tiles = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = (left + i + n) % n, y = top + j;
      const url = streets ? `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`
        : `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/${zoom}/${y}/${x}.jpg`;
      tiles.push({ i, j, url, distance: Math.hypot(cx-left-i-.5, cy-top-j-.5) });
    }
  }
  return {
    altitude, streets, zoom, cols, rows, tiles: tiles.sort((a,b) => a.distance - b.distance),
    // Texture coordinate at the exact target, then scale in map units.
    transform: [(cx-left)/cols, (cy-top)/rows, n/cols, n/rows],
    key: [lat, lon, altitude, zoom, left, top, cols, rows].join("/"),
  };
}

export function viewExtent(aspect, altitude) {
  // Keep a usable field of view on tall, narrow panels during the approach.
  const t = Math.max(0, Math.min(1, Math.log(altitude/80) / Math.log(8800/80)));
  const extent = .545 + .38*t + Math.max(0, 1 - altitude/6) * .24;
  const short = Math.min(.56, extent / Math.max(aspect,1/aspect)) * (1-t) + .56*t;
  return [short*Math.max(1,aspect), short*Math.max(1,1/aspect)];
}

function loadTile(url, signal) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "origin";

    function finish() {
      signal.removeEventListener("abort", stop);
      img.onload = img.onerror = null;
    }
    function stop() {
      finish();
      img.removeAttribute("src");
      reject(new Error("Map image unavailable"));
    }
    signal.addEventListener("abort", stop, {once:true});
    img.onload = () => { finish(); resolve(img); };
    img.onerror = stop;
    img.src = url;
  });
}

// A new target invalidates all outstanding work. Publish a mosaic atomically
// so an incomplete row or a late tile can never replace another location.
export async function mosaic(plan, controller, load = loadTile) {
  const { signal } = controller;
  const image = document.createElement("canvas");
  image.width = plan.cols * 256;
  image.height = plan.rows * 256;
  const ctx = image.getContext("2d");
  const queue = plan.tiles.slice();
  async function worker() {
    while (!signal.aborted && queue.length) {
      const { i, j, url } = queue.shift();
      const tile = await load(url, signal);
      if (!signal.aborted) ctx.drawImage(tile, 256*i, 256*j, 256, 256);
    }
  }
  // One deadline for the whole scene, including queued tiles.
  const deadline = setTimeout(() => controller.abort(), 12000);
  try {
    await Promise.all(Array.from({length: 4}, worker));
    if (signal.aborted) throw new Error("Map load cancelled");
    return { ...plan, image };
  } catch (error) {
    controller.abort();
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}
