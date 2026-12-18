import { rasterWindow } from "./raster-window.js";
import { surfaceLattice } from "./surface-noise.js";
import { stellarEnvelope } from "./atmospheres.js";
import { EXOPLANET_SYSTEMS } from "./astronomy.js";
import { hostStyle, polarRatio } from "./identities.js";
import chart from "./bright-stars.js";
import {
  stellarView,
  stellarExtent,
  activeSites,
  paintProminences,
  renderStellarPixels,
} from "./stellar-geometry.js";

// B−V specifies the measured color, not the surface pattern. A few classes
// get separate treatments: spots on cool stars, big convection cells on red
// giants, and magnetic poles on the Crab Pulsar. All motion is illustrative.
// https://science.nasa.gov/universe/stars/types/
// https://science.nasa.gov/sun/sunspots/
// https://science.nasa.gov/image-article/apod-2010-january-6-the-spotty-surface-of-betelgeuse/
const colors = new Map(chart.map((row) => [row[1], row[6]]));
const cache = new WeakMap();
const clamp = (x) => Math.max(0, Math.min(1, x));
// A single phase once shifted two axes together, leaving near-identical
// granulation on e.g. Elnath and Mintaka. Scatter the three coordinates
// independently within the repeating lattice. No observed surface maps.
function patternOrigin(id) {
  let state = id;
  const offset = () => {
    state = (state + 0x9e3779b9) | 0;
    let key = Math.imul(state ^ (state >>> 16), 0x21f0aaad);
    key = Math.imul(key ^ (key >>> 15), 0x735a2d97);
    return ((key ^ (key >>> 15)) >>> 0) / 134217728;
  };
  return [offset(), offset(), offset()];
}
// Planck radiance at a fixed wavelength relative to the hotter pole.
// Compress to display space here, once per star. The three bands are a
// visual approximation, not a photometric passband or a color calibration.
export function equatorialTint(fit) {
  if (!fit) return [1, 1, 1];
  return [640, 540, 460].map((nm) => {
    const exponent = 1.438776877e7 / nm;
    const ratio = Math.expm1(exponent / fit.pole) / Math.expm1(exponent / fit.equator);
    return ratio ** (1 / 2.2);
  });
}
export function stellarStyle(n) {
  if (cache.has(n)) return cache.get(n);
  const seed = [...n.id].reduce(
    (x, c) => (Math.imul(31, x) + c.charCodeAt(0)) >>> 0,
    0,
  );
  const host = EXOPLANET_SYSTEMS.find(
    (system) => system.id === n.parent || n.id === system.id + "-star",
  );
  const style = host && hostStyle(host);
  const color = style?.color ?? n.color ?? "#ffda9e";
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const warm =
    n.id === "sun"
      ? clamp((6200 - 5772) / 3600)
      : style
        ? clamp((6200 - style.temp) / 3600)
        : colors.has(n.hip)
          ? clamp((colors.get(n.hip) + 0.12) / 1.65)
          : clamp(
              0.5 +
                (parseInt(color.slice(1, 3), 16) -
                  parseInt(color.slice(5, 7), 16)) /
                  245,
            );
  const giant =
    n.starType === "giant" ||
    n.starType === "variable" ||
    n.id === "eta-carinae";
  const compact = n.starType === "pulsar";
  const remnant = n.kind === "White dwarf";
  const ratio = polarRatio(n);
  const equator = equatorialTint(n.gravityDarkening);
  // Minimize solar-like granulation on hot stars. Preserve irregularities
  // without representing giant cool convection cells on blue supergiants.
  // https://arxiv.org/abs/0903.2049
  const hotEnvelope = /^[OB]\d/.test(n.kind) ||
    ["naos", "rigel", "antares-b", "eta-carinae", "eta-carinae-b"].includes(n.id);
  const earlyA = /^A[0-5]/.test(n.kind) ||
    ["sirius", "fomalhaut"].includes(n.id) || (n.pairSlot != null && !giant);
  const contrast = n.gravityDarkening ? 0.29 : hotEnvelope ? 0.4 : earlyA ? 0.57 : 1;
  const origin = patternOrigin(seed);
  const phase = (seed % 4093) / 153;
  const granular = hotEnvelope
    ? (giant ? 3.7 : 7.2) + origin[1] * 0.098
    : giant
      ? 1.7 + 2.4 * (1 - warm)
      : 7 + 5 * warm + (seed % 43) * 0.1;
  const strength =
    n.id === "sun"
      ? 0.35
      : !compact && !remnant && !giant && !hotEnvelope && !earlyA && ratio === 1 && warm > 0.41
        ? warm * 0.92
        : 0;
  const sites = activeSites(phase, strength);
  const siteVectors = new Float32Array(15);
  sites.forEach(({ x, y, z }, i) => siteVectors.set([x, y, z], 3 * i));
  const values = {
    color,
    rgb,
    sites,
    siteVectors,
    phase,
    origin,
    ratio,
    equator,
    contrast,
    remnant,
    cellSize: compact ? 26 : granular,
    convection: hotEnvelope ? 0.08 : earlyA ? 0.15 : giant ? 0.46 + 0.5 * warm : 0.11 + 0.06 * (seed % 5),
    spots:
      compact || remnant || hotEnvelope || earlyA || n.gravityDarkening
        ? 0
        : giant
          ? 0.07
          : n.id === "sun"
            ? 0.48
            : warm * 0.83,
    hot: 1 - warm,
    // The Sun's sidereal rotation comes from the shared planetary clock.
    speed:
      n.id === "sun"
        ? 0
        : ratio < 1
          ? 0.19 + (1 - ratio) * 0.62
          : compact
            ? -1.67
            : giant
              ? 0.022 + (seed % 13) * 0.001
              : 0.04 + (seed % 37) * 0.001,
    compact,
    envelope: {
      solar: 1,
      stellar: 0.86,
      extended: 1.48,
      remnant: 0.15,
      compact: 0,
    }[stellarEnvelope(n)],
  };
  cache.set(n, values);
  return values;
}

// Orthographic projection of a rotating stellar photosphere. The corona,
// granulation and speed are illustrations rather than resolved observations.
// https://science.nasa.gov/wp-content/uploads/2023/07/mysteriesofthesun-tagged.pdf#page=7
// https://science.nasa.gov/wp-content/uploads/2024/02/part-2-nasa-science-and-eclipses.pdf#page=10
const vertex = `
attribute vec2 position;
uniform vec4 viewport;
varying vec2 point;
void main(){
  point=(viewport.xy+position*viewport.zw)*1.42;
  gl_Position=vec4(position,0.,1.);
}`;
const fragment = `
precision highp float;
varying vec2 point;
uniform vec3 tint;
uniform vec3 origin;
uniform vec4 photosphere; // equatorial RGB relative to pole, contrast
uniform float resolution;
uniform vec3 sites[5];
uniform float envelope, clockTime, longitude, latitude, rollAngle, cellSize, phase, pole;
uniform vec4 traits; // convection, spots, blue-white tint, magnetic poles
float hash(vec3 v){
  v=fract(v*.1031);
  v+=dot(v,v.zyx+31.32);
  return fract((v.x+v.y)*v.z);
}
uniform sampler2D lattice;
float surfaceAt(vec3 p) {
  vec3 b=mod(floor(p),32.), f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 uv=(b.xy+f.xy+.5)/vec2(33.,1056.);
  return mix(texture2D(lattice,uv+vec2(0.,b.z/32.)).r,
             texture2D(lattice,uv+vec2(0.,mod(b.z+1.,32.)/32.)).r,f.z);
}
float noise(vec3 p){
  vec3 b=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(b),hash(b+vec3(1,0,0)),f.x),
                 mix(hash(b+vec3(0,1,0)),hash(b+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(b+vec3(0,0,1)),hash(b+vec3(1,0,1)),f.x),
                 mix(hash(b+vec3(0,1,1)),hash(b+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  // Intersect an orthographic ray with the rotated oblate star. Moving the
  // camera also rotates the photosphere, gravity darkening and coronal rays.
  float t=clockTime*.23+phase;
  float s=sin(rollAngle),c=cos(rollAngle);
  vec2 xy=mat2(c,-s,s,c)*point;
  s=sin(latitude);c=cos(latitude);
  float q=1./(pole*pole)-1.,w=1.+q*s*s;
  float d2=xy.x*xy.x+(1.+q)/w*xy.y*xy.y;
  float d=sqrt(d2);
  if(d>1.41 || (d>1. && envelope<=0.))discard;
  float zHit=sqrt(max(0.,1.-d2)/w)-q*s*c*xy.y/w;
  vec3 normal=vec3(xy.x,(c*xy.y+s*zHit)/pole,c*zHit-s*xy.y);
  float z=sqrt(max(0.,w*(1.-d2))/(1.+q*normal.y*normal.y));
  vec3 ray=vec3(0.,s/pole,c)*inversesqrt(w);
  s=sin(longitude);c=cos(longitude);
  normal.xz=mat2(c,-s,s,c)*normal.xz;
  if(d>1.){
    // Outside the photosphere, normal is the closest point on this ray to
    // the star. Integrate luminous wisps on both sides of the tangent plane.
    ray.xz=mat2(c,-s,s,c)*ray.xz;
    float stepSize=sqrt(max(0.,1.41*1.41-d2))/3.5;
    float column=0.;
    for(int i=0;i<7;i++){
      vec3 p=normal+ray*((float(i)-3.)*stepSize);
      float radius=length(p), h=radius-1.;
      vec3 dir=p/radius;
      float plume=noise(dir*(8.+cellSize*.52)+vec3(phase,t*.35-h*2.,t*.14));
      float strands=noise(dir*94.+vec3(-t*.26+h*7.,phase,t*.07));
      float density=exp(-h*(9.+14.*(1.-plume))/max(.23,envelope));
      column+=density*(.08+plume*plume*(.62+strands*2.3));
    }
    float a=column*stepSize*1.45+.21*exp(-(d-1.)*88.);
    a *= traits.w < 0. ? .18 : .83+.31*traits.y+.51*traits.x;
    // An inner band of hot gas follows the rotating material, separate
    // from the diffuse outer streamers. Its colour contrast is enhanced.
    float band=exp(-max(0.,d-1.)*65./max(.18,envelope))*envelope;
    float activity=.52+.48*noise(normal*55.+vec3(phase,t*.8,-t));
    vec3 chroma=mix(tint,vec3(1.,.27,.13),.62*(1.-traits.z));
    float coverage=clamp(a+.20*band*activity,0.,1.);
    vec3 limb=clamp(mix(tint,chroma,band*activity),0.,1.);
    gl_FragColor=vec4(limb*coverage,coverage);
    return;
  }
  // A rotating, warped material field. Different bands use permutations
  // of the same body's origin. Never rescale a band as the camera moves.
  float dy=clockTime*(.027-.013*traits.x);
  float large=surfaceAt(normal*cellSize+origin+vec3(0.,dy,0.));
  float roil=surfaceAt(normal*(cellSize*3.25)+origin.yzx+vec3(0.,large,large+dy));
  // Blend fixed bands in the body frame. Scaling frequency with raster
  // size made cells slide during zoom and split the two renderers.
  vec3 offset=origin.zxy+vec3(roil,phase*.75,dy+phase);
  float grain=surfaceAt(normal*58.+offset);
  if(resolution>80.) grain=mix(grain,surfaceAt(normal*147.+offset),
                               smoothstep(80.,160.,resolution));
  // Roll off broad convection before adding fine detail. A hard clamp
  // here used to erase entire inspection views on bright and dark giants.
  float lanes=1.-smoothstep(.28,.47,grain+.09*(roil-.5));
  float broad=(roil-.5)*.66+(large-.5)*(.5+1.25*traits.x);
  float heat=.54+broad/(1.+1.65*abs(broad))+
             (grain-.5)*(.5-.23*traits.x)*(1.-.26*traits.z)-.065*lanes*(1.-traits.x);
  // The close view resolves the dark network around the convective cells.
  // Sample a continuous 3D field in the rotating frame. Suppress frequencies
  // the raster cannot resolve, especially around the foreshortened limb.
  float detail=smoothstep(520.,1750.,resolution*z);
  if(detail>0.){
    // Boundaries form where two rising patches meet. Three fields avoid
    // the long, winding contours of one thresholded noise function.
    // Rotate the fields out of register to break up lattice-aligned ridges.
    vec3 p=normal*(228.+12.*cellSize)+origin+vec3(roil,grain,large+dy)*1.3;
    float a=surfaceAt(p);
    float b=surfaceAt((mat3(1.,2.,2.,2.,-2.,1.,2.,1.,-2.)*p)/3.+11.);
    float c=surfaceAt((mat3(2.,1.,2.,-1.,-2.,2.,-2.,2.,1.)*p)/3.+21.);
    float peak=max(a,max(b,c));
    float second=max(min(a,b),min(max(a,b),c));
    float gap=peak-second;
    float cells=(peak-.64)*.36+.08-.18*(1.-smoothstep(.01,.15,gap));
    heat+=detail*cells;
    if(traits.w!=0.) grain+=detail*(a-.5)*.35;
  }
  heat=clamp(.57+(heat-.57)*photosphere.w,0.,1.);
  float limb=.50+.5*pow(z,.66+.23*traits.y);
  vec3 shadow=tint*tint*.62;
  vec3 bright=mix(tint,vec3(1.),.41);
  vec3 surface=mix(shadow,bright*1.28,heat);
  surface+=tint*.07*smoothstep(.6,.76,roil)*grain*photosphere.w;
  float patches=surfaceAt(normal*(18.-13.*traits.y)+phase)+.11*roil;
  float region=0.;
  for(int i=0;i<5;i++) region=max(region,dot(normal,sites[i]));
  // The Sun's freckles occupy a much smaller fraction of the disk than
  // the extensive active areas shown on a cool flare star.
  float width=.018*(1.-.96*traits.z);
  region+=.45*width*(roil-.5);
  float spots=max(smoothstep(.74+.24*traits.z,1.04,patches),
                  smoothstep(1.-width,1.-.11*width,region))*traits.y;
  surface+=tint*.18*traits.y*smoothstep(1.-2.*width,1.-.45*width,region);
  surface*=limb*(1.-.91*spots);
  surface+=tint*traits.y*.16*smoothstep(.7,.9,grain);
  // Interpolate from equator to pole in squared normalized polar height.
  if(pole<1.) surface*=mix(photosphere.rgb,vec3(1.),normal.y*normal.y);
  if(traits.w>0.) surface=tint*(.53+.5*grain)*limb+1.2*vec3(.72,.96,1.)*
    smoothstep(.86,1.,abs(dot(normal,normalize(vec3(.39,.92,0.)))));
  if(traits.w<0.) surface=mix(tint,vec3(1.),.4*z)*(.66+.13*grain+.21*z);
  // Apply one continuous highlight response at every scale, including
  // portraits. Keep the same shoulder in renderStellarPixels.
  vec3 highlights=max(vec3(0.),surface-.77);
  surface=min(surface,vec3(.77))+.23*highlights/(.23+highlights);
  gl_FragColor=vec4(surface,1.);
}`;
export class StellarDisc {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 768;
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.gl = null;
    });
    this.canvas.addEventListener("webglcontextrestored", () => this.init());
    this.init();
  }
  init() {
    const gl = this.canvas.getContext("webgl", {
      alpha: true,
      depth: false,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      33,
      1056,
      0,
      gl.LUMINANCE,
      gl.UNSIGNED_BYTE,
      surfaceLattice(),
    );
    gl.uniform1i(gl.getUniformLocation(program, "lattice"), 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const pos = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const name of [
      "viewport",
      "resolution",
      "envelope",
      "clockTime",
      "tint",
      "photosphere",
      "longitude",
      "latitude",
      "rollAngle",
      "traits",
      "pole",
      "cellSize",
      "phase",
      "origin",
    ])
      this.u[name] = gl.getUniformLocation(program, name);
    this.u.sites = gl.getUniformLocation(program, "sites[0]");
    this.gl = gl;
  }
  draw(c, n, x, y, r, t, yaw, lat, roll = 0, moving = false) {
    const { gl, u, canvas } = this;
    const {
      phase,
      origin,
      convection,
      spots,
      compact,
      hot,
      speed,
      cellSize,
      rgb,
      equator,
      contrast,
      siteVectors,
      ratio,
      remnant,
    } = stellarStyle(n);
    const angle = yaw + t * speed;
    if (!gl) {
      drawSoftwareStar(c, n, x, y, r, angle, lat, roll, t, 0, moving);
      return true;
    }
    // Draw the portion of the projected disk visible on screen. Even when
    // the star is thousands of pixels across, the work fits the viewport.
    const box = rasterWindow(c, x, y, r * 1.42, r * 1.42, 4100000);
    if (!box) return true;
    const { u: left, v: top, du, dv } = box;
    const width = Math.max(192, Math.ceil(box.width / 64) * 64);
    const height = Math.max(192, Math.ceil(box.height / 64) * 64);
    // Both stars use the same GL context. Retain enough space for the
    // larger viewport so unequal disks don't resize the canvas twice
    // every frame. Bound the combined area on clipped close approaches.
    let w = width, h = height;
    if (n.pairSlot != null) {
      const maxW = Math.max(width, canvas.width);
      const maxH = Math.max(height, canvas.height);
      if (maxW * maxH <= 4800000) {
        w = maxW;
        h = maxH;
      }
    }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform4f(u.viewport, left + du / 2, top - dv / 2, du / 2, dv / 2);
    gl.uniform1f(u.resolution, (width * r) / box.w);
    gl.uniform1f(u.envelope, stellarStyle(n).envelope);
    gl.uniform1f(u.phase, phase);
    gl.uniform3fv(u.origin, origin);
    gl.uniform3f(u.tint, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    gl.uniform4f(u.photosphere, equator[0], equator[1], equator[2], contrast);
    gl.uniform3fv(u.sites, siteVectors);
    gl.uniform4f(u.traits, convection, spots, hot, remnant ? -1 : +compact);
    gl.uniform1f(u.pole, ratio);
    gl.uniform1f(u.longitude, angle);
    gl.uniform1f(u.latitude, lat);
    gl.uniform1f(u.rollAngle, roll);
    gl.uniform1f(u.clockTime, t);
    gl.uniform1f(u.cellSize, cellSize);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    c.drawImage(canvas, 0, h - height, width, height, box.left, box.top, box.w, box.h);
    paintProminences(
      c,
      stellarStyle(n),
      x,
      y,
      r,
      stellarView(ratio, angle, lat),
      roll,
      t,
    );
    return true;
  }
}

// A vector-only context without a backing bitmap can still draw a rotating
// surface. The equal-area spiral is projected through the same ellipsoid.
function paintDisc(c, n, x, y, r, yaw, lat, roll) {
  const { color, phase, convection, spots, ratio, remnant } = stellarStyle(n);
  const scaleY = Math.hypot(Math.sin(lat), ratio * Math.cos(lat));
  const a = (ratio * Math.cos(lat)) / scaleY,
    b = Math.sin(lat) / scaleY;
  c.save();
  c.translate(x, y);
  c.rotate(-roll);
  c.scale(r, r * scaleY);
  const radial = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  radial.addColorStop(0, "#fff5ed");
  radial.addColorStop(0.58, color);
  radial.addColorStop(1, color + "bb");
  c.fillStyle = radial;
  c.beginPath();
  c.arc(0, 0, 1, 0, 2 * Math.PI);
  c.fill();
  c.clip();
  if (remnant) c.globalAlpha *= 0.14;
  for (let i = 0; i < 710; i++) {
    const v = (i + 0.5) / 355 - 1,
      co = Math.sqrt(1 - v * v);
    const d = phase + i * 2.399963 - yaw,
      z = co * Math.cos(d),
      depth = b * v + a * z;
    if (depth <= 0) continue;
    const px = co * Math.sin(d),
      py = b * z - a * v;
    const dark = i % 23 === 0 && spots > 0.32;
    const radius =
      (0.055 + 0.072 * convection) * (0.75 + 0.5 * Math.cos(phase + i * 0.33));
    c.fillStyle = dark ? "#26091378" : i % 2 ? "#fff5d432" : "#3c10282b";
    c.beginPath();
    c.ellipse(
      px,
      py,
      radius * depth,
      radius,
      Math.atan2(py, px),
      0,
      2 * Math.PI,
    );
    c.fill();
  }
  c.restore();
}

// Rasterize previews into separate, reusable CPU canvases. This avoids one
// WebGL context per star and the cost of reading 15 framebuffers each frame.
// The catalog owns each star for the lifetime of the page. Bound bitmap
// memory by area so many tiny hosts fit in the same budget as a few zooms.
const previews = new Map();
const previewBudget = 1024 * 1024;
// One detail buffer per simultaneous disk, independent of depth order.
const softwareDetail = [];
let previewArea = 0;
function surfaceFor(style, small, size, slot = 0) {
  let surface = small ? previews.get(style) : softwareDetail[slot];
  if (small) {
    if (surface) {
      previews.delete(style);
      previewArea -= surface.size ** 2;
    }
    while (previewArea + size * size > previewBudget && previews.size) {
      const [oldest, entry] = previews.entries().next().value;
      previews.delete(oldest);
      previewArea -= entry.size ** 2;
      if (!surface) surface = entry;
      else entry.canvas.width = 0;
    }
  }
  if (!surface) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    surface = { canvas, ctx };
  }
  if (small) {
    previews.set(style, surface);
    previewArea += size * size;
  } else softwareDetail[slot] = surface;
  return surface;
}

function drawSoftwareStar(c, n, x, y, r, yaw, lat, roll, t, haloExtent = 0, moving = false) {
  const small = haloExtent > 0;
  const style = stellarStyle(n);
  const size = small
    ? Math.min(224, Math.max(16, Math.ceil((r * 2.8) / 16) * 16))
    : Math.min(moving ? 320 : 448, Math.max(192, Math.ceil((r * 2.45) / 64) * 64));
  const surface =
    typeof document !== "undefined" && c.drawImage
      ? surfaceFor(style, small, size, n.pairSlot)
      : null;
  if (!surface) {
    paintDisc(c, n, x, y, r, yaw, lat, roll);
    return;
  }
  const view = stellarView(style.ratio, yaw, lat);
  const { canvas, ctx } = surface;
  let box = null,
    stamp = "";
  if (!small && r > 175) {
    const now = performance.now();
    const prev = surface.lastPose;
    if (
      prev &&
      Math.abs(x - prev.x) +
        Math.abs(y - prev.y) +
        Math.abs(r - prev.r) +
        r *
          (Math.abs(yaw - prev.yaw) +
            Math.abs(lat - prev.lat) +
            Math.abs(roll - prev.roll)) >
        2
    )
      surface.movingUntil = now + 175;
    surface.lastPose = { x, y, r, yaw, lat, roll };
    const radius = r * stellarExtent;
    box = rasterWindow(
      c,
      x,
      y,
      radius,
      radius,
      moving ? 108000 : now < surface.movingUntil ? 190000 : 1050000,
      1.6,
    );
    if (!box) return;
    box.roll = roll;
    stamp = [box.u, box.v, box.du, box.dv, roll]
      .map((v) => Math.round(v * r * 3))
      .join("/");
  }
  const width = box?.width ?? size,
    height = box?.height ?? size;
  const fresh =
    !surface.image || surface.width !== width || surface.height !== height;
  if (fresh) {
    canvas.width = surface.width = width;
    canvas.height = surface.height = height;
    surface.size = size;
    surface.image = ctx.createImageData(width, height);
  }
  // Reuse a frame only if a surface feature has moved less than a fraction
  // of one display pixel. Roll is continuous as the canvas rotates directly.
  // Static portraits must finish exactly at home after hover or focus.
  const threshold = small && t === 0 ? 0 : (small ? 0.29 : 0.15) / r;
  if (
    fresh ||
    surface.stamp !== stamp ||
    surface.style !== style ||
    Math.abs(surface.yaw - yaw) + Math.abs(surface.lat - lat) > threshold ||
    Math.abs(surface.t - t) > 1.2
  ) {
    renderStellarPixels(surface.image.data, size, style, view, t, box);
    ctx.putImageData(surface.image, 0, 0);
    Object.assign(surface, { yaw, lat, t, style, stamp });
  }
  if (box) {
    c.drawImage(canvas, box.left, box.top, box.w, box.h);
    paintProminences(c, style, x, y, r, view, roll, t, false);
    return;
  }
  c.save();
  c.translate(x, y);
  c.rotate(-roll);
  c.scale(r, r * view.scaleY);
  if (small) {
    const halo = c.createRadialGradient(0, 0, 0.83, 0, 0, haloExtent);
    halo.addColorStop(0, style.color + "b0");
    halo.addColorStop(0.26, style.color + "38");
    halo.addColorStop(1, style.color + "00");
    c.fillStyle = halo;
    c.fillRect(-haloExtent, -haloExtent, 2 * haloExtent, 2 * haloExtent);
  }
  c.drawImage(
    canvas,
    -stellarExtent,
    -stellarExtent,
    stellarExtent * 2,
    stellarExtent * 2,
  );
  c.restore();
  paintProminences(c, style, x, y, r, view, roll, t, small);
}

export function drawStellarMini(ctx, star, x, y, r, pose = {}, clock = 0, haloExtent = 2.47) {
  if (!star || !(r > 0)) return;
  const { yaw = 0, lat = 0, roll = 0 } = pose;
  const style = stellarStyle(star);
  drawSoftwareStar(
    ctx,
    star,
    x,
    y,
    r,
    yaw + clock * style.speed,
    lat,
    roll,
    clock,
    haloExtent,
  );
}
