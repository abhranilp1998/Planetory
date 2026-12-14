// Object coordinates: x east, y along the pole and z toward the observer
// at the zero view. y is expressed in polar radii, x and z in equatorial
// radii. Apply roll around the line of sight when painting the final canvas.
const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));

export function stellarView(ratio, yaw, lat) {
  const ca = Math.cos(lat),
    sa = Math.sin(lat);
  const scaleY = Math.hypot(sa, ratio * ca);
  return {
    ratio,
    scaleY,
    cy: Math.cos(yaw),
    sy: Math.sin(yaw),
    // An oblate ellipsoid projects to a circle after dividing the apparent
    // polar radius by scaleY. This gives the effective tilt on that circle.
    c: (ratio * ca) / scaleY,
    s: sa / scaleY,
  };
}

export function projectStellarPoint(view, x, y, z) {
  const east = view.cy * x - view.sy * z;
  const toward = view.sy * x + view.cy * z;
  const up = view.c * y - view.s * toward;
  const depth = view.s * y + view.c * toward;
  const d2 = east * east + up * up;
  // Depth is in the ellipsoid's scaled unit-sphere coordinates. An off-limb
  // section survives even if both footpoints are hidden behind the star.
  const hidden = d2 < 1 && depth < Math.sqrt(1 - d2) - 1e-6;
  return { x: east, y: -up * view.scaleY, depth, hidden, limb: d2 >= 1 };
}

// Model the loop as a family of streamlines between two fixed sites. The
// same unit directions locate darker patches in the GPU and CPU materials.
// Magnetic fields support prominences above the surface. They appear as
// dark filaments against the disk and bright arcs beyond the limb.
// https://science.nasa.gov/earth/earth-observatory/solar-prominence-40771/
// https://www.nasa.gov/image-article/flaring-red-dwarf-star/
export function activeSites(phase, strength) {
  if (strength <= 0) return [];
  const sites = [];
  for (let i = 0; i < 5; i++) {
    const angle = (i * tau) / 5 + phase * 0.24;
    const lat = 0.56 * Math.sin(i * 4.5 + phase);
    const heading = 0.96 * Math.sin(i * 7.66 + phase * 0.8);
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      cb = Math.cos(lat),
      sb = Math.sin(lat);
    const ch = Math.cos(heading),
      sh = Math.sin(heading);
    const size = 0.68 + 0.32 * Math.cos(i * 3.85 + phase);
    sites.push({
      x: sa * cb,
      y: sb,
      z: ca * cb,
      // Orthonormal tangents at the midpoint of the active region.
      tx: ca * ch - sa * sb * sh,
      ty: cb * sh,
      tz: -sa * ch - ca * sb * sh,
      ux: -ca * sh - sa * sb * ch,
      uy: cb * ch,
      uz: sa * sh - ca * sb * ch,
      span: 0.045 + 0.13 * size * strength,
      height: (0.09 + 0.29 * strength) * size,
      phase: angle * 3.75,
    });
  }
  return sites;
}

export function prominencePoint(site, t, progress, strand = 0) {
  const p = Math.PI * progress;
  const arch = Math.sin(p),
    angle = site.span * Math.cos(p);
  const lift =
    1 +
    site.height *
      arch *
      (1 - 0.34 * Math.abs(strand) + 0.08 * Math.sin(t * 0.39 + site.phase));
  const along = lift * Math.sin(angle);
  const across =
    site.span *
    arch *
    (0.23 * strand + 0.09 * Math.cos(2 * p + t * 0.25 + site.phase));
  const radial = lift * Math.cos(angle);
  return {
    x: radial * site.x + along * site.tx + across * site.ux,
    y: radial * site.y + along * site.ty + across * site.uy,
    z: radial * site.z + along * site.tz + across * site.uz,
  };
}

// Each stroke is split by visibility. Plasma behind the photosphere never
// shows through. Front-facing filaments are intentionally much subtler.
export function paintProminences(
  c,
  style,
  x,
  y,
  r,
  view,
  roll,
  t,
  small = false,
) {
  if (!style.sites.length || r < 10) return;
  const steps = small ? 10 : Math.min(64, Math.ceil(22 + r * 0.055));
  c.save();
  c.translate(x, y);
  c.rotate(-roll);
  c.lineCap = "round";
  c.lineJoin = "round";
  const opacity = c.globalAlpha;
  for (const site of style.sites) {
    const { depth } = projectStellarPoint(view, site.x, site.y, site.z);
    if (depth < -0.83) continue;
    const activity = 0.76 + 0.24 * Math.sin(site.phase + t * 0.61);
    const threads = small ? 1 : 5;
    for (let strand = 0; strand < threads; strand++) {
      const offset =
        strand === 0 ? 0 : (strand % 2 ? 1 : -1) * Math.ceil(strand / 2) * 0.45;
      let last = null;
      const flush = () => {
        if (!last || last.hidden) return;
        const edge = last.limb;
        if (edge && strand === 0 && !small) {
          c.globalAlpha = opacity * 0.14 * activity;
          c.strokeStyle = style.color;
          c.lineWidth = Math.max(2, r * 0.029);
          c.stroke();
        }
        c.globalAlpha =
          opacity *
          activity *
          (edge ? (strand ? 0.46 : 0.97) : strand ? 0.11 : 0.29);
        c.strokeStyle = edge ? (strand ? style.color : "#ffdb9a") : "#5e251e";
        c.lineWidth = Math.max(0.68, r * (strand ? 0.0035 : 0.0075));
        c.stroke();
      };
      for (let i = 0; i <= steps; i++) {
        const p = prominencePoint(site, t, i / steps, offset);
        const at = projectStellarPoint(view, p.x, p.y, p.z);
        if (!last || last.hidden !== at.hidden || last.limb !== at.limb) {
          flush();
          if (!at.hidden) {
            c.beginPath();
            const start = last && !last.hidden ? last : at;
            c.moveTo(start.x * r, start.y * r);
          }
        }
        if (!at.hidden) c.lineTo(at.x * r, at.y * r);
        last = at;
      }
      flush();
    }
  }
  c.restore();
}

// Fixed periodic 3D noise lattice. Features are sampled in the star frame,
// so camera motion never drags a screen-space texture through the star.
const field = new Float32Array(32768);
let state = 12347;
for (let i = 0; i < field.length; i++) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  field[i] = state / 4294967296;
}
function mix(a, b, t) {
  return a + (b - a) * t;
}
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const a = i & 31,
    b = (i + 1) & 31,
    c = (j & 31) << 5,
    d = ((j + 1) & 31) << 5,
    e = (k & 31) << 10,
    f = ((k + 1) & 31) << 10;
  return mix(
    mix(
      mix(field[a + c + e], field[b + c + e], u),
      mix(field[a + d + e], field[b + d + e], u),
      v,
    ),
    mix(
      mix(field[a + c + f], field[b + c + f], u),
      mix(field[a + d + f], field[b + d + f], u),
      v,
    ),
    w,
  );
}

// Leave room for a translucent off-limb shell on the reusable bitmap.
export const stellarExtent = 1.31;
const circles = new Map();
function circle(size) {
  if (circles.has(size)) return circles.get(size);
  const plane = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    const v = (1 - (2 * (j + 0.5)) / size) * stellarExtent;
    for (let i = 0; i < size; i++) {
      const u = ((2 * (i + 0.5)) / size - 1) * stellarExtent;
      const d2 = u * u + v * v;
      // Store positive depth on the star and negative altitude outside.
      plane[j * size + i] = d2 <= 1 ? Math.sqrt(1 - d2) : 1 - Math.sqrt(d2);
    }
  }
  if (circles.size >= 14) circles.delete(circles.keys().next().value);
  circles.set(size, plane);
  return plane;
}

// Software ray-cast view used for both small previews and full-size stars
// on devices without WebGL. The X/Y ellipse is applied by the caller, so
// the lookup for the visible z coordinate is shared by all stellar types.
export function renderStellarPixels(pixels, size, style, view, clock = 0) {
  const { rgb, phase, convection, spots, ratio, hot, compact, remnant, sites } =
    style;
  const { c, s, cy, sy, scaleY } = view;
  const grid = circle(size);
  const diameter = size / stellarExtent;
  const scale = Math.min(diameter * 0.18, style.cellSize);
  const detail = Math.min(3.25 * scale, diameter * 0.29);
  const grain = Math.min(diameter * 0.46, 147);
  const coronalScale = 6 + scale * 0.53;
  const spotWidth = 0.018 * (1 - 0.96 * hot);
  const envelope = style.envelope ?? 1;
  const corona = remnant
    ? 0.18
    : compact
      ? 0.36
      : 0.83 + 0.31 * spots + 0.51 * convection;
  const rx = sy * c * 0.26,
    ry = s * 0.26,
    rz = cy * c * 0.26;
  const drift = clock * (0.027 - 0.013 * convection);
  const [red, green, blue] = rgb;
  let q = 0;
  for (let j = 0; j < size; j++) {
    const py = (1 - (2 * (j + 0.5)) / size) * stellarExtent,
      v = c * py,
      depth = -s * py;
    for (let i = 0; i < size; i++, q++) {
      const a = grid[q],
        index = q << 2;
      if (a < 1 - stellarExtent) {
        pixels[index + 3] = 0;
        continue;
      }
      const px = ((2 * (i + 0.5)) / size - 1) * stellarExtent;
      if (a < 0) {
        // Three depth samples through the optically thin shell. The ray
        // turns with the camera, so opposite views see the same streamers.
        const tx = cy * px + sy * depth,
          ty = v,
          tz = cy * depth - sy * px;
        const k = coronalScale / (1 - a),
          l = coronalScale / Math.sqrt((1 - a) * (1 - a) + 0.26 * 0.26);
        const front = noise(
          (tx + rx) * l + phase,
          (ty + ry) * l + drift,
          (tz + rz) * l,
        );
        const back = noise(
          (tx - rx) * l + phase,
          (ty - ry) * l + drift,
          (tz - rz) * l,
        );
        const center = noise(tx * k + phase, ty * k + drift, tz * k);
        const plume = 0.23 * (front + back) + 0.54 * center;
        const strands = noise(
          tx * k * 5,
          ty * k * 5 - drift * 3,
          tz * k * 5 + a * 6,
        );
        const taper = 1 + a / (stellarExtent - 1);
        const emission =
          (0.1 + plume * plume * (1 + strands * 2.4)) * taper * taper * taper +
          0.42 * clamp(1 + a * 37);
        const band = envelope * Math.exp(a*65/Math.max(.18,envelope)) * (.52+.48*strands);
        const warm = .62*(1-hot)*band;
        pixels[index] = red + (255-red)*warm;
        pixels[index + 1] = green + (69-green)*warm;
        pixels[index + 2] = blue + (33-blue)*warm;
        pixels[index + 3] = 255 * (corona * emission * Math.min(1,envelope) + .47*band);
        continue;
      }
      const z0 = c * a + depth;
      const x = cy * px + sy * z0,
        y = v + s * a,
        z = cy * z0 - sy * px;
      const limb =
        ratio === 1
          ? a
          : (scaleY * a) /
            Math.sqrt(ratio * ratio + (1 - ratio * ratio) * y * y);
      const block = noise(
        scale * x + phase,
        scale * y + drift,
        scale * z - phase,
      );
      const roil = noise(
        detail * x + phase,
        detail * y + block,
        detail * z + block + drift,
      );
      const fine = noise(
        grain * x + roil,
        grain * y + phase,
        grain * z + drift,
      );
      let heat =
        0.49 +
        (block - 0.5) * (0.61 + 1.27 * convection) +
        (roil - 0.5) * 0.77 +
        (fine - 0.5) * (0.72 - 0.43 * convection) * (1 - 0.26 * hot);
      let shade =
        (0.66 + 0.34 * limb) * (1 - (1 - ratio) * (1.54 - 3.18 * y * y));
      if (compact)
        heat =
          0.51 +
          0.29 * fine +
          0.62 * clamp((Math.abs(0.39 * x + 0.92 * y) - 0.87) * 8);
      else if (remnant) heat = 0.64 + 0.24 * limb + 0.08 * fine;
      else {
        let patch = 0;
        for (let k = 0; k < sites.length; k++) {
          const spot = sites[k];
          const dot = x * spot.x + y * spot.y + z * spot.z;
          if (dot > patch) patch = dot;
        }
        shade *=
          1 -
          spots *
            0.87 *
            clamp((patch - 1) / spotWidth + 1 + 0.45 * (roil - 0.5));
      }
      heat = clamp(heat);
      const ember = ((1 - heat) * shade * 0.61) / 255,
        light = heat * shade * 1.23,
        edge = (1 - limb) * (1 - limb),
        rim = edge * edge * edge * 0.29;
      pixels[index] = red * (red * ember + rim) + light * (red * 0.59 + 105);
      pixels[index + 1] =
        green * (green * ember + rim) + light * (green * 0.59 + 105);
      pixels[index + 2] =
        blue * (blue * ember + rim) + light * (blue * 0.59 + 105);
      pixels[index + 3] = 255;
    }
  }
}
