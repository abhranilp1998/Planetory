import { noise } from "./surface-noise.js";
// Object coordinates: x east, y along the pole and z toward the observer
// at the zero view. y is expressed in polar radii, x and z in equatorial
// radii. Apply roll around the line of sight when painting the final canvas.
const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
function highlight(value) {
  const excess = value - 196.35; // 0.77 in the shader
  return excess > 0 ? 196.35 + 58.65 * excess / (58.65 + excess) : value;
}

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

// Project the same idealized magnetic axis as the emitting caps. Paint
// the far beam before the star, then the near beam from the visible cap.
// The cone and its blue tint illustrate the sweep, not an observed jet.
export function paintPulsarBeam(c, pole, x, y, r, roll, front) {
  const sign = (pole.depth >= 0) === front ? 1 : -1;
  const projection = Math.hypot(pole.x, pole.y);
  const length = r * 4.8 * projection;
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(sign * pole.y, sign * pole.x) - roll);
  c.translate(r * projection, 0);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 0.52 * r);
  light.addColorStop(0, "#deffffbf");
  light.addColorStop(0.32, "#85ddff60");
  light.addColorStop(1, "#60caff00");
  c.fillStyle = light;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  if (length > 1) {
    const cone = c.createLinearGradient(0, 0, length, 0);
    cone.addColorStop(0, "#ccf5ff");
    cone.addColorStop(0.16, "#6bcfffcb");
    cone.addColorStop(0.5, "#32acff58");
    cone.addColorStop(1, "#326bff00");
    c.fillStyle = cone;
    const alpha = c.globalAlpha * Math.min(1, 4 * projection);
    for (let i = 16; i >= 1; i--) {
      const u = i / 16;
      c.globalAlpha = alpha * (0.155 - 0.146 * u);
      const inner = 0.33 * r * u, outer = 1.14 * r * u;
      c.beginPath();
      c.moveTo(0, -inner);
      c.lineTo(length, -outer);
      c.lineTo(length, outer);
      c.lineTo(0, inner);
      c.fill();
    }
  }
  c.restore();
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
    // Vary the longitudes enough that loops don't form five evenly
    // spaced spokes. Their minimum separation still exceeds two spans.
    const angle = (i * tau) / 5 + phase * 0.24 + 0.39 * Math.sin(phase + i * 2.35);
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
    (0.3 * strand + 0.14 * Math.cos(2 * p + t * 0.25 + site.phase) +
      0.054 * Math.sin((6 + strand) * p + site.phase + t * 0.49));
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
    const threads = small ? 1 : r > 155 ? 9 : 5;
    for (let strand = 0; strand < threads; strand++) {
      const offset =
        strand === 0 ? 0 : (strand % 2 ? 1 : -1) * Math.ceil(strand / 2) * 1.8 / (threads - 1);
      let last = null;
      const flush = () => {
        if (!last || last.hidden) return;
        const edge = last.limb;
        if (edge && strand === 0 && !small) {
          c.globalAlpha = opacity * 0.09 * activity;
          c.strokeStyle = style.color;
          c.lineWidth = Math.max(2, r * 0.043);
          c.stroke();
          c.lineWidth *= 0.48;
          c.stroke();
        }
        c.globalAlpha =
          opacity *
          activity *
          (edge ? (strand ? 0.34 : 0.72) : strand ? 0.07 : 0.21);
        c.strokeStyle = edge ? (strand ? style.color : "#ffdb9a") : "#5e251e";
        c.lineWidth = Math.max(0.68, r * (strand ? 0.0028 : 0.005));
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
export function renderStellarPixels(
  pixels,
  size,
  style,
  view,
  clock = 0,
  box = null,
) {
  const { rgb, phase, convection, spots, ratio, hot, compact, remnant, sites, equator, contrast, origin } =
    style;
  const [ox, oy, oz] = origin;
  const grainY = ox + 0.75 * phase, grainZ = oy + phase;
  const { c, s, cy, sy, scaleY } = view;
  const grid = box ? null : circle(size);
  const width = box?.width ?? size,
    height = box?.height ?? size;
  const cr = Math.cos(box?.roll ?? 0),
    sr = Math.sin(box?.roll ?? 0);
  const diameter = box
    ? (2 * width) / (box.du * stellarExtent)
    : size / stellarExtent;
  const scale = Math.min(diameter * 0.18, style.cellSize);
  const detail = Math.min(3.25 * scale, diameter * 0.4);
  // Blend the same fixed bands as the shader. Limit unresolved detail in
  // the small icon cache, where the raster can be only 16 pixels across.
  const grain = Math.min(diameter * 0.46, 58);
  const blend = clamp((diameter - 160) / 160);
  const high = blend * blend * (3 - 2 * blend);
  const coronalScale = 6 + scale * 0.53;
  const patchScale = 18 - 13 * spots;
  const patchFloor = 0.74 + 0.24 * hot;
  const spotWidth = 0.018 * (1 - 0.96 * hot);
  const envelope = style.envelope ?? 1;
  const corona = remnant
    ? 0.18
    : compact
      ? 0.36
      : 0.83 + 0.31 * spots + 0.51 * convection;
  // Approximate the shader's line-of-sight density in the extended shell.
  // Fade to transparent at the smaller software raster's boundary.
  const falloff = 15 / Math.max(0.23, envelope);
  const rx = sy * c * 0.26,
    ry = s * 0.26,
    rz = cy * c * 0.26;
  const drift = clock * (0.027 - 0.013 * convection);
  const closeScale = 228 + 12 * style.cellSize;
  const [red, green, blue] = rgb;
  let q = 0;
  for (let j = 0; j < height; j++) {
    const screenY =
      ((box?.v ?? 1) - ((j + 0.5) * (box?.dv ?? 2)) / height) * stellarExtent;
    for (let i = 0; i < width; i++, q++) {
      const screenX =
        ((box?.u ?? -1) + ((i + 0.5) * (box?.du ?? 2)) / width) * stellarExtent;
      const px = cr * screenX + sr * screenY;
      const py = box ? (cr * screenY - sr * screenX) / scaleY : screenY;
      const v = c * py,
        depth = -s * py,
        d2 = px * px + py * py;
      const a = grid
        ? grid[q]
        : d2 <= 1
          ? Math.sqrt(1 - d2)
          : 1 - Math.sqrt(d2);
      const index = q << 2;
      if (a < 1 - stellarExtent) {
        pixels[index + 3] = 0;
        continue;
      }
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
        const taper = Math.min(1, (stellarExtent - 1 + a) * 16);
        const emission =
          (0.085 + plume * plume * (0.86 + strands * 2)) * Math.exp(a * falloff) * taper +
          0.22 * clamp(1 + a * 37);
        const band =
          envelope *
          Math.exp((a * 65) / Math.max(0.18, envelope)) *
          (0.52 + 0.48 * strands);
        const warm = 0.62 * (1 - hot) * band;
        pixels[index] = red + (255 - red) * warm;
        pixels[index + 1] = green + (69 - green) * warm;
        pixels[index + 2] = blue + (33 - blue) * warm;
        pixels[index + 3] =
          255 * (corona * emission * Math.min(1, envelope) + 0.20 * band);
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
        scale * x + ox,
        scale * y + oy + drift,
        scale * z + oz,
      );
      const roil = noise(
        detail * x + oy,
        detail * y + oz + block,
        detail * z + ox + block + drift,
      );
      let fine = 0;
      if (high < 1)
        fine = noise(grain * x + oz + roil, grain * y + grainY, grain * z + grainZ + drift);
      if (high > 0) {
        const local = noise(147 * x + oz + roil, 147 * y + grainY, 147 * z + grainZ + drift);
        fine += (local - fine) * high;
      }
      const broad = (roil - 0.5) * 0.66 + (block - 0.5) * (0.5 + 1.25 * convection);
      let heat = 0.54 + broad / (1 + 1.65 * Math.abs(broad)) +
        (fine - 0.5) * (0.5 - 0.23 * convection) * (1 - 0.26 * hot);
      if (box && diameter * limb > 1040) {
        const level = clamp((diameter * limb - 1040) / 2460);
        const amount = level * level * (3 - 2 * level);
        const u = x * closeScale + ox + 1.3 * roil;
        const v = y * closeScale + oy + 1.3 * fine;
        const w = z * closeScale + oz + 1.3 * (block + drift);
        const first = noise(u, v, w);
        if (compact || remnant) fine += amount * (first - 0.5) * 0.35;
        else {
          // Same warped cell boundaries as the WebGL material.
          const b = noise((u+2*v+2*w)/3 + 11, (2*u-2*v+w)/3 + 11, (2*u+v-2*w)/3 + 11);
          const c = noise((2*u-v-2*w)/3 + 21, (u-2*v+2*w)/3 + 21, (2*u+2*v+w)/3 + 21);
          const peak = Math.max(first, b, c);
          const next = Math.max(Math.min(first, b), Math.min(Math.max(first, b), c));
          const gap = clamp((peak - next - 0.01) / 0.14);
          heat += amount * ((peak - 0.64) * 0.36 + 0.08 -
            0.18 * (1 - gap * gap * (3 - 2 * gap)));
        }
      }
      let shade = 0.5 + 0.5 * Math.pow(limb, 0.66 + 0.23 * spots);
      if (compact) {
        // Match the shader's cool poles and hot emission caps.
        const t = clamp(
          (Math.abs(0.39 * x + 0.92 * y) / Math.hypot(0.39, 0.92) - 0.86) /
            0.14,
        );
        const cap = 255 * 1.2 * t * t * (3 - 2 * t);
        const intensity = (0.53 + 0.5 * fine) * shade;
        pixels[index] = highlight(red * intensity + 0.72 * cap);
        pixels[index + 1] = highlight(green * intensity + 0.96 * cap);
        pixels[index + 2] = highlight(blue * intensity + cap);
        pixels[index + 3] = 255;
        continue;
      } else if (remnant) {
        const intensity = 0.66 + 0.13 * fine + 0.21 * limb;
        for (let k = 0; k < 3; k++)
          pixels[index+k] = highlight((rgb[k] + (255 - rgb[k]) * 0.4 * limb) * intensity);
        pixels[index + 3] = 255;
        continue;
      } else if (spots > 0) {
        let region = 0;
        for (let k = 0; k < sites.length; k++) {
          const spot = sites[k];
          const dot = x * spot.x + y * spot.y + z * spot.z;
          if (dot > region) region = dot;
        }
        // Bright/dark complexes in addition to the prominence footpoints.
        // Only sample a new lattice when contrast can resolve the patch.
        let patch = (region - 1) / spotWidth + 1 + 0.45 * (roil - 0.5);
        if (spots > 0.1) {
          const patches = noise(
            patchScale * x + phase,
            patchScale * y + phase,
            patchScale * z + phase,
          ) + 0.11 * roil;
          patch = Math.max(patch, (patches - patchFloor) / (1.04 - patchFloor));
        }
        shade *= 1 - 0.87 * spots * clamp(patch);
      }
      const lane = clamp((0.47 - fine - 0.09 * (roil - 0.5)) / 0.19);
      heat -= 0.065 * lane * lane * (3 - 2 * lane) * (1 - convection);
      heat = clamp(0.57 + (heat - 0.57) * contrast);
      const ember = ((1 - heat) * shade * 0.62) / 255,
        light = heat * shade * 1.28;
      // Apply the exposure and latitude gradient before clipping highlights.
      const latitude = y * y;
      for (let k = 0; k < 3; k++) {
        const channel = rgb[k];
        const tint = ratio < 1 ? equator[k] + (1 - equator[k]) * latitude : 1;
        pixels[index + k] = highlight(
          tint * (channel * channel * ember + light * (channel * 0.59 + 104.55)),
        );
      }
      pixels[index + 3] = 255;
    }
  }
}
