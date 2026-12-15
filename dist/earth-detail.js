import { loadModelImage } from "./model-loading.js";

// July 2004 Blue Marble, global 2 km product. Each 900 px tile carries
// a one-texel gutter. The first texture contains the selected tiles and
// the second maps geographic cells to their current slots and fade values.
const columns = 24,
  rows = 12,
  edge = 902,
  tau = 2 * Math.PI;
const ramp = (v) => (v >= 1 ? 1 : v * v * (3 - 2 * v));
const clamp = (x) => Math.max(0, Math.min(1, x));
export function visibleTiles({ w, h, x, y, r, lon, lat, roll, q }, capacity) {
  const scores = new Map();
  const ca = Math.cos(roll),
    sa = Math.sin(roll),
    c = Math.cos(lat),
    s = Math.sin(lat);
  const shape = 1 + q * s * s;
  // Use the same oblate intersection as globes.js. Sampling a screen grid
  // gives the most visible cells priority, including near poles and seams.
  for (let j = 0; j <= 20; j++)
    for (let i = 0; i <= 24; i++) {
      const px = ((w * i) / 24 - x) / r,
        py = (y - (h * j) / 20) / r;
      const u = ca * px + sa * py,
        v = ca * py - sa * px;
      const det = shape * (1 - u * u) - (1 + q) * v * v;
      if (det < 0) continue;
      const z = (Math.sqrt(det) - q * s * c * v) / shape;
      const longitude = 0.5 + (Math.atan2(u, c * z - s * v) + lon) / tau;
      const latitude =
        0.5 -
        Math.asin(
          Math.max(-1, Math.min(1, (c * v + s * z) * Math.sqrt(1 + q))),
        ) /
          Math.PI;
      const id =
        Math.min(rows - 1, Math.floor(latitude * rows)) * columns +
        Math.floor((longitude - Math.floor(longitude)) * columns);
      scores.set(
        id,
        (scores.get(id) || 0) + 1 + Math.max(0, 1 - px * px - py * py),
      );
    }
  return [...scores.keys()]
    .sort((a, b) => scores.get(b) - scores.get(a))
    .slice(0, capacity);
}

function texture(gl, width, height, filter) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, filter);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  return t;
}

export class EarthDetail {
  constructor(gl, width) {
    this.gl = gl;
    this.side = gl
      ? Math.min(
          width > 800 ? 4 : 3,
          Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / edge),
        )
      : width > 800
        ? 4
        : 3;
    this.slots = new Map();
    this.visible = [];
    this.table = new Uint8Array(columns * rows * 4);
    this.revision = 0;
    this.lastScan = -Infinity;
  }
  get assets() {
    return this.visible.map((id) => this.slots.get(id)?.asset).filter(Boolean);
  }
  dispose() {
    if (this.atlas) {
      this.gl.deleteTexture(this.atlas);
      this.gl.deleteTexture(this.lookup);
    }
    this.slots.clear();
  }
  update(view, now) {
    const capacity = this.side * this.side;
    if (!capacity) return;
    if (now - this.lastScan > 100) {
      this.lastScan = now;
      this.visible = visibleTiles(view, capacity);
    }
    const { slots, visible, gl, side, table } = this;
    // Cap in-flight work even during a fast drag. Reuse decoded tiles
    // when turning back. Never evict a visible or still loading entry.
    let loading = 0;
    for (const slot of slots.values())
      if (slot.asset.state === "loading") loading++;
    for (const id of visible) {
      if (loading >= 3) break;
      if (slots.has(id)) continue;
      let index = slots.size;
      if (index === capacity) {
        const old = [...slots.values()].find(
          (s) => !visible.includes(s.id) && s.asset.state !== "loading",
        );
        if (!old) break;
        slots.delete(old.id);
        index = old.index;
        table[4 * old.id + 2] = 0;
        this.dirty = true;
      }
      const path =
        "./assets/textures/blue-marble/" +
        Math.floor(id / columns) +
        "-" +
        (id % columns) +
        ".webp";
      slots.set(id, { id, index, asset: loadModelImage(path) });
      loading++;
    }
    let uploads = 0;
    for (const slot of slots.values()) {
      const { index, asset, id } = slot;
      if (!asset.image) continue;
      if (slot.start == null) {
        if (uploads++ >= 2) continue;
        const col = index % side,
          row = Math.floor(index / side);
        if (gl) {
          if (!this.atlas) {
            this.atlas = texture(gl, edge * side, edge * side, gl.LINEAR);
            this.lookup = texture(gl, columns, rows, gl.NEAREST);
          }
          gl.bindTexture(gl.TEXTURE_2D, this.atlas);
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            col * edge,
            row * edge,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            asset.image,
          );
        } else {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = edge;
          const context = canvas.getContext("2d");
          context.drawImage(asset.image, 0, 0);
          slot.map = context.getImageData(0, 0, edge, edge);
          canvas.width = 0;
        }
        slot.start = now;
        table[4 * id] = col;
        table[4 * id + 1] = row;
        this.dirty = true;
      }
      const alpha = Math.min(255, Math.round(((now - slot.start) * 255) / 280));
      if (alpha !== table[id * 4 + 2]) {
        table[id * 4 + 2] = alpha;
        slot.alpha = alpha / 255;
        this.dirty = true;
      }
    }
    if (this.dirty) {
      if (gl && this.lookup) {
        gl.bindTexture(gl.TEXTURE_2D, this.lookup);
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          columns,
          rows,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          table,
        );
      }
      this.dirty = false;
      this.revision++;
    }
    this.strength = clamp(
      (view.r - Math.min(590, view.w * 0.68)) / Math.min(500, view.w * 0.58),
    );
  }
  // Fade into the base map at missing neighbors only. The overlap at
  // loaded boundaries is sampled from the original adjacent texels.
  sample(u, v, out) {
    const a = u * columns,
      b = Math.min(rows - 1e-6, v * rows);
    const col = a | 0,
      row = b | 0,
      id = row * columns + col;
    const slot = this.slots.get(id);
    if (!slot?.alpha) return 0;
    const x = a - col,
      y = b - row;
    const tx = x * 900 + 0.5,
      ty = y * 900 + 0.5,
      i = tx | 0,
      j = ty | 0,
      fx = tx - i,
      fy = ty - j;
    const data = slot.map.data,
      p = (j * edge + i) * 4;
    for (let k = 0; k < 3; k++) {
      const n = p + k,
        m = n + edge * 4;
      out[k] =
        (data[n] * (1 - fx) + data[n + 4] * fx) * (1 - fy) +
        (data[m] * (1 - fx) + data[m + 4] * fx) * fy;
    }
    let weight = slot.alpha;
    const dx = ramp(Math.min(x, 1 - x) * 10),
      dy = ramp(Math.min(y, 1 - y) * 10);
    if (dx < 1)
      weight *=
        dx +
        ((1 - dx) *
          this.table[
            (row * columns + ((col + (x < 0.5 ? 23 : 1)) % columns)) * 4 + 2
          ]) /
          255;
    if (dy < 1)
      weight *=
        dy +
        ((1 - dy) *
          (this.table[(id + (y < 0.5 ? -columns : columns)) * 4 + 2] ?? 255)) /
          255;
    // At a shared corner all four cells must agree even while the
    // diagonally opposite tile is absent or still fading in.
    if (dx < 1 && dy < 1) {
      const diagonal =
        (row + (y < 0.5 ? -1 : 1)) * columns +
        ((col + (x < 0.5 ? columns - 1 : 1)) % columns);
      const alpha = (this.table[diagonal * 4 + 2] ?? 255) / 255;
      weight *= 1 - (1 - alpha) * (1 - dx) * (1 - dy);
    }
    return weight * this.strength;
  }
}

export const earthShader = `
uniform sampler2D terrain, cells;
uniform vec2 detail; // atlas side in tiles and close-up blend
vec3 tile(vec2 cell) {
  return texture2D(cells,vec2(fract((cell.x+.5)/24.),(cell.y+.5)/12.)).rgb;
}
vec3 terrainColor(vec3 base,vec2 uv) {
  vec2 p=min(vec2(23.99999,11.99999),uv*vec2(24.,12.));
  vec2 cell=floor(p), local=fract(p);
  vec3 slot=tile(cell);
  float weight=slot.b*detail.y;
  if(weight<=0.)return base;
  vec2 ramp=smoothstep(vec2(0.),vec2(.1),min(local,1.-local));
  if(ramp.x<1.)weight*=mix(tile(cell+vec2(sign(local.x-.5),0.)).b,1.,ramp.x);
  if(ramp.y<1.)weight*=mix(tile(cell+vec2(0.,sign(local.y-.5))).b,1.,ramp.y);
  if(ramp.x<1. && ramp.y<1.)weight*=mix(1.,tile(cell+sign(local-.5)).b,(1.-ramp.x)*(1.-ramp.y));
  vec2 st=(floor(slot.rg*255.+.5)+(1.+local*900.)/902.)/detail.x;
  return mix(base,texture2D(terrain,st).rgb,weight);
}
`;
