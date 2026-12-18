import { EarthDetail, earthShader } from "./earth-detail.js";
import { uploadTexture } from "./texture-upload.js";
import { atmosphereOf } from "./atmospheres.js";
import {
  loadModelImage,
  earthOverlay,
  paintModelNotice,
  textureStatus,
} from "./model-loading.js";
import { figure } from "./orientation.js";
import { SoftwareGlobe } from "./software-globe.js";
import { surfaceLattice } from "./surface-noise.js";
import {
  dustRings,
  imaginedSurface,
  paintSurface,
  exoplanetView,
  surfaceBrush,
} from "./materials.js";
const base = "./assets/textures/";
const vertex = `
attribute vec2 position;
uniform vec2 center, scale;
uniform float extent;
varying vec2 point;
void main() {
  point = position * extent;
  gl_Position = vec4(center + point * scale, 0., 1.);
}`;
const fragment = `
precision highp float;
varying vec2 point;
uniform sampler2D surface, clouds, night, ring;
${earthShader}
uniform float longitude, latitude, time, opacity, hasClouds, hasNight, hasRing;
uniform int kind;
uniform float roll, shape;
uniform vec2 radii;
uniform vec3 tint, scatter;
uniform vec4 brush;
uniform float airDensity, falloff, relief;
const float PI = 3.14159265359;
// A quad spanning the longitude seam sees Δu ≈ 1. Implicit mip selection
// then samples an average of the entire map along a two-pixel stripe.
// Measure the shorter distance around the wrap, including the atan branch.
vec4 globeSample(sampler2D atlas, vec2 uv) {
#ifdef WRAPPED_GRADIENTS
  vec2 dx=dFdx(uv), dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  return texture2DGradEXT(atlas,uv,dx,dy);
#else
  // WebGL 1 without explicit gradients. Keep the original map near
  // the longitude cut, with regular mip filtering elsewhere.
  float edge=min(uv.x,1.-uv.x);
  return texture2D(atlas,uv,edge<.02 ? -16. : 0.);
#endif
}
// The drawing buffer goes directly to the browser compositor. Always
// attenuate RGB as well as alpha, including the almost transparent limb.
vec4 composite(vec3 color, float coverage) {
  float a=clamp(coverage*opacity,0.,1.);
  return vec4(clamp(color,0.,1.)*a,a);
}
// On illustrated exoplanets the otherwise unused cloud sampler contains
// the same periodic 3D field as the CPU. See materials.js brushLight().
float ink(vec3 p) {
  vec3 b=mod(floor(p),32.), f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 uv=(b.xy+f.xy+.5)/vec2(33.,1056.);
  return mix(texture2D(clouds,uv+vec2(0.,b.z/32.)).r,
    texture2D(clouds,uv+vec2(0.,mod(b.z+1.,32.)/32.)).r,f.z)-.5;
}
float brushLight(vec3 geo) {
  float cs=cos(longitude), sn=sin(longitude);
  vec3 p=vec3(geo.z*cs-geo.x*sn,geo.y,geo.x*cs+geo.z*sn);
  float curl=ink(vec3(7.*p.x+brush.x,10.*p.y,7.*p.z));
  vec3 q=vec3(p.x+.11*p.z*curl,brush.y*p.y+.09*curl,p.z-.11*p.x*curl);
  float fold=ink(vec3(19.*q.x+brush.x,21.*q.y,19.*q.z));
  float fine=ink(vec3(47.*q.x+1.7*curl,49.*q.y+3.4*fold,47.*q.z+brush.x));
  float grain=brush.w>0. ? ink(vec3(153.*q.x+brush.x,167.*q.y+4.*fold,153.*q.z)) : 0.;
  float strand=max(0.,1.-6.*abs(fine+.45*fold-.13));
  return brush.z*(.68*fold+fine+brush.w*(.76*grain+.6*(strand-.23)));
}
void main() {
  // Intersect a view ray with an oblate spheroid and its equatorial
  // plane. Both use exactly the same basis, even across an edge-on pass.
  vec2 p=point;
  float a=cos(roll), b=sin(roll), s=sin(latitude), c=cos(latitude);
  vec2 xy=mat2(a,-b,b,a)*p;
  vec3 axis=vec3(-b*c,a*c,s);
  float w=1.+shape*s*s;
  float det=w*(1.-xy.x*xy.x)-(1.+shape)*xy.y*xy.y;
  float z=(sqrt(max(0.,det))-shape*s*c*xy.y)/w;
  float opening=abs(s)<.002 ? (s<0.?-.002:.002) : s;
  float ringDepth=-c*xy.y/opening;
  float ringR=length(vec2(xy.x,xy.y/opening));
  vec3 light=normalize(vec3(-.68,.57,.41));
  float incidence=dot(light,axis);
  vec4 ringColor=vec4(0.);
  if(hasRing>.5 && ringR>radii.x && ringR<radii.y && (det<0. || ringDepth>z)) {
    vec4 rings=texture2D(ring,vec2((ringR-radii.x)/(radii.y-radii.x),.5));
    vec3 pos=vec3(p,ringDepth);
    float u=max(0.,-dot(pos,light)/(1.+shape*incidence*incidence));
    vec3 nearPt=pos+light*u;
    float shade=smoothstep(.96,1.04,dot(nearPt,nearPt)+shape*pow(abs(dot(nearPt,axis)),2.));
    vec3 lit=rings.rgb*(.22+.83*shade)*(.85+.15*abs(incidence));
    ringColor=vec4(lit,rings.a);
    if(det<0.){gl_FragColor=composite(lit,rings.a);return;}
  }
  float d=dot(p,p);
  if(det<0.){
    // Measure altitude from the projected ellipsoid. A spherical radius
    // at an oblate limb can be negative and turn the glow into a solid rim.
    float edge=sqrt(xy.x*xy.x + (1.+shape)*xy.y*xy.y/w)-1.;
    if(kind==4 && sqrt(d)-1.<.75){
      float starEdge=sqrt(d)-1.;
      gl_FragColor=composite(tint,.46*exp(-starEdge*5.)*(1.-smoothstep(.58,.75,starEdge))); return;
    }
    if(airDensity<=0. || edge>.075)discard;
    float facing=dot(normalize(p),normalize(light.xy));
    float day=smoothstep(-.42,.74,facing);
    float twilight=(1.-smoothstep(.04,.55,abs(facing+.15)))*.18;
    vec3 air=scatter*(.80+.20*day);
    if(kind==1)air=mix(air,vec3(.96,.57,.34),twilight);
    float depth=max(0.,edge)*falloff;
    float haze=airDensity*(.075+.925*day)*(.78*exp(-depth)+.22*exp(-depth*.53));
    haze*=1.-smoothstep(.048,.075,edge);
    if(haze*opacity<.5/255.)discard;
    gl_FragColor=composite(air,haze);return;
  }
  vec3 pos=vec3(p,z);
  vec3 n=normalize(pos+shape*dot(pos,axis)*axis);
  vec3 geo=normalize(vec3(xy.x,(c*xy.y+s*z)*sqrt(1.+shape),c*z-s*xy.y));
  vec2 uv=vec2(fract(.5+(atan(geo.x,geo.z)+longitude)/(2.*PI)),.5-asin(clamp(geo.y,-1.,1.))/PI);
  vec3 map=globeSample(surface,uv).rgb;
  vec3 col=map;
  float sun=dot(n,light), diffuse=max(0.,sun);
  if(relief>0.) {
    // The Mars slope grid encodes east and north rise/run. Perturb only
    // the lighting normal, preserving the ellipsoid used by the camera.
    vec2 slope=(globeSample(clouds,uv).rg*255.-128.)*(relief/1024.);
    vec3 east=cross(axis,n);
    east/=max(length(east),.0001);
    vec3 hill=normalize(n-slope.x*east-slope.y*cross(n,east));
    diffuse=max(0.,dot(hill,light))*smoothstep(-.06,.04,sun);
  }
  float limb=pow(max(0.,1.-n.z),3.6);
  if(kind==1){
    if(detail.y>0.) map=terrainColor(map,uv);
    float cloud=globeSample(clouds,vec2(fract(uv.x+time),uv.y)).r*hasClouds;
    cloud=smoothstep(.055,.93,cloud);
    col=mix(map,vec3(.94,.96,.99),cloud*.94);
    col*=.034+1.13*pow(diffuse,.53);
    col+=globeSample(night,uv).rgb*(1.-smoothstep(-.27,.18,sun))*hasNight*.60;
    float airLight=smoothstep(-.18,.65,sun);
    col+=vec3(.16,.39,.76)*limb*(.035+.68*airLight);
    col+=vec3(.68,.30,.12)*limb*(1.-smoothstep(.03,.30,abs(sun)))*.12;
  }else if(kind==6){
    col=map;
  }else if(kind==4){
    col=tint*(.32+map.r*.87+map.g*.47);
  }else {

    if(kind==5 && brush.z>0.) col*=1.+brushLight(geo);
    col*=.047+1.18*pow(diffuse,.58);
    col+=scatter*limb*airDensity*(.07+.86*smoothstep(-.2,.75,sun));
  }
  if(hasRing>.5){
    if(abs(incidence)>.002 && diffuse>0.){
      float u=-dot(pos,axis)/incidence;
      float r=length(pos+light*u);
      if(u>0. && r>radii.x && r<radii.y){
        col*=1.-.58*texture2D(ring,vec2((r-radii.x)/(radii.y-radii.x),.5)).a;
      }
    }
    col=mix(col,ringColor.rgb,ringColor.a);
  }
  gl_FragColor=composite(col,1.);
}`;
const rgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
function compile(gl, type, source) {
  const object = gl.createShader(type);
  gl.shaderSource(object, source);
  gl.compileShader(object);
  if (!gl.getShaderParameter(object, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(object));
  return object;
}
export class Globes {
  constructor(canvas) {
    this.canvas = canvas;
    this.maps = new Map();
    this.images = new Map();
    this.initialize();
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.gl = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.maps.clear();
      this.releaseDetail();
      this.initialize();
    });
  }
  initialize() {
    try {
      const gl = this.canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        depth: false,
        powerPreference: "low-power",
      });
      if (!gl) return;
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
      const gradients = gl.getExtension("OES_standard_derivatives") &&
        gl.getExtension("EXT_shader_texture_lod");
      const prefix = gradients
        ? "#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n#define WRAPPED_GRADIENTS\n"
        : "";
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, prefix + fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const p = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      this.u = {};
      for (const key of "center scale extent surface clouds night ring longitude latitude time opacity hasClouds hasNight hasRing kind tint roll shape radii scatter airDensity falloff terrain cells detail brush relief".split(
        " ",
      ))
        this.u[key] = gl.getUniformLocation(program, key);
      ["surface", "clouds", "night", "ring", "terrain", "cells"].forEach((k, i) =>
        gl.uniform1i(this.u[k], i),
      );
      this.blank = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.blank);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 255]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      // Each ray already returns a premultiplied pixel for the compositor.
      gl.disable(gl.BLEND);
      this.grain = undefined;
      this.gl = gl;
    } catch (error) {
      console.warn("Using the atlas image renderer.", error.message);
      this.gl = null;
    }
  }
  grainTexture() {
    if (this.grain !== undefined) return this.grain;
    const gl = this.gl;
    this.grain = gl.createTexture();
    if (!this.grain) return null;
    gl.bindTexture(gl.TEXTURE_2D, this.grain);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 33, 1056, 0,
      gl.LUMINANCE, gl.UNSIGNED_BYTE, surfaceLattice());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(this.grain);
      this.grain = null;
    }
    return this.grain;
  }
  asset(key) {
    if (key.endsWith("-ring")) return miniatureAsset(key);
    if (!this.images.has(key))
      this.images.set(key, key === "earth-clouds" || key === "earth-night"
        ? earthOverlay(key) : loadModelImage(base + key + (key === "mars-mola" ? ".png" : ".webp")));
    return this.images.get(key);
  }
  texture(key) {
    if (this.maps.has(key)) return this.maps.get(key);
    const img = this.asset(key).image,
      gl = this.gl;
    if (!img) return null;
    const tex = gl.createTexture();
    if (tex) gl.bindTexture(gl.TEXTURE_2D, tex);
    if (!tex || !uploadTexture(gl, img, true)) {
      // Avoid retrying an allocation every frame. Use the decoded image
      // in software until this context is restored or this map is evicted.
      if (tex) gl.deleteTexture(tex);
      this.maps.set(key, null);
      return null;
    }
    this.maps.set(key, tex);
    return tex;
  }
  releaseDetail() {
    this.detail?.dispose();
    this.detail = null;
    this.detailActive = false;
    this.earthView = null;
  }
  start(w, h, ratio, moving = false) {
    this.moving = moving;
    // Discard offscreen image data after leaving the close view.
    if (this.detail && performance.now() - this.detailTime > 5000)
      this.releaseDetail();
    this.detailActive = false;
    this.earthView = null;
    this.marsActive = false;
    this.w = w;
    this.h = h;
    const gl = this.gl;
    if (!gl) return;
    if (
      this.canvas.width !== Math.round(w * ratio) ||
      this.canvas.height !== Math.round(h * ratio)
    ) {
      this.canvas.width = Math.round(w * ratio);
      this.canvas.height = Math.round(h * ratio);
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  prepare(body) {
    const id = body.id;
    if (body.letter && !this.images.has(id)) {
      // Generated high-resolution maps have a bounded GPU cache.
      this.generated ??= [];
      if (this.generated.length >= 5) {
        const old = this.generated.shift();
        if (this.maps.has(old)) this.gl?.deleteTexture(this.maps.get(old));
        this.images.delete(old);
        this.maps.delete(old);
      }
      this.generated.push(id);
      this.images.set(id, readyImage(imaginedSurface(body)));
    }
    const full = this.asset(id);
    if (id === "earth") {
      this.asset("earth-clouds");
      this.asset("earth-night");
    }
    const small = id === "sun" ? full : miniatureAsset(id, body);
    const rings = figure(id).outer ? this.asset(id + "-ring") : null;
    return { full, small, rings };
  }
  detailAssets({ id }) {
    const full = this.images.get(id);
    if (id === "mars" && this.marsActive) return [full, this.images.get("mars-mola")];
    return id === "earth"
      ? [full, this.images.get("earth-clouds"), this.images.get("earth-night"), ...(this.detailActive ? this.detail.assets : [])]
      : [full];
  }
  detailStatus(body) {
    return textureStatus(this.detailAssets(body));
  }
  retry(body, detailOnly = false) {
    const assets = this.detailAssets(body);
    if (!detailOnly) {
      const { full, small, rings } = this.prepare(body);
      assets.push(full, small, rings);
    }
    for (const asset of new Set(assets)) asset?.retry?.();
  }
  render(
    ctx,
    body,
    x,
    y,
    r,
    lon,
    lat,
    alpha = 1,
    roll = 0,
    forceLarge = false,
  ) {
    if (alpha < 0.005 || r < 0.65) return "ready";
    const gl = this.gl,
      id = body.id,
      isExo = !!body.letter,
      large = forceLarge || r > 28 || (id === "moon" && r > 6);
    const pose = { yaw: lon, lat, roll };
    if (!large && id !== "sun")
      return drawMiniature(ctx, body, x, y, r, pose, alpha, false);
    const { full, small, rings } = this.prepare(body);
    const surface = full.image ?? small.image;
    if (
      rings?.state === "unavailable" ||
      (!surface &&
        full.state === "unavailable" &&
        small.state === "unavailable")
    )
      return "unavailable";
    if (!surface || (rings && !rings.image)) return "loading";
    const { outer, inner, q } = figure(id);
    const tex = gl && full.image ? this.texture(id) : null;
    const clouds = tex && id === "earth" && this.texture("earth-clouds");
    const night = tex && id === "earth" && this.texture("earth-night");
    const ring = tex && outer && this.texture(id + "-ring");
    this.marsActive = id === "mars" && forceLarge && r > 140 && !!full.image &&
      !globalThis.navigator?.connection?.saveData;
    const slopes = this.marsActive && this.asset("mars-mola").image;
    const terrain = tex && slopes && this.texture("mars-mola");
    const relief = slopes ? 2.5 * Math.min(1, (r - 140) / 150) : 0;
    const useGPU =
      tex &&
      (!slopes || terrain) &&
      (!outer || ring) &&
      (id !== "earth" ||
        ((!this.asset("earth-clouds").image || clouds) &&
          (!this.asset("earth-night").image || night)));
    // GPU slots and software tiles have different storage. Never share
    // one cache across a context loss or a rejected texture upload.
    const backend = useGPU ? gl : null;
    if (this.detail && this.detail.gl !== backend) this.releaseDetail();
    let detail = null;
    if (id === "earth" && forceLarge && full.image && r>Math.max(340, Math.min(590,this.w*.68))) {
      const now = performance.now();
      this.detailTime = now;
      this.detailActive = true;
      detail = this.detail ??= new EarthDetail(backend, this.w);
      this.earthView = {w:this.w,h:this.h,x,y,r,lon,lat,roll,q};
      detail.update(this.earthView,now);
    }
    if (!useGPU) {
      // Use the same body's already-decoded map through the software
      // renderer. This handles WebGL loss and authentic lower resolution.
      this.software ??= new SoftwareGlobe();
      this.software.draw(
        ctx,
        body,
        [x, y, r, lon, lat, ctx.globalAlpha * alpha, roll],
        [
          surface,
          id === "earth" && this.asset("earth-clouds").image,
          id === "earth" && this.asset("earth-night").image,
          rings?.image,
          detail,
          slopes,
          relief,
        ],
        false,
        this.moving,
      );
      return "ready";
    }
    const u = this.u,
      kind =
        id === "earth"
          ? 1
          : id === "saturn"
            ? 3
            : id === "sun"
              ? 4
              : isExo
                ? exoplanetView(body).source
                  ? 6
                  : 5
                : 2;
    const brush = surfaceBrush(body, r);
    const grain = brush && this.grainTexture();
    gl.uniform1f(u.relief, relief);
    if (grain) gl.uniform4fv(u.brush, brush);
    else gl.uniform4f(u.brush, 0, 0, 0, 0);
    const textures = [
      tex,
      clouds || grain || terrain,
      night,
      ring,
      detail?.atlas,
      detail?.lookup,
    ];
    textures.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t || this.blank);
    });
    const air = atmosphereOf(id);
    gl.uniform3fv(u.scatter, air ? air.rgb.map(v => v/255) : [0,0,0]);
    gl.uniform1f(u.airDensity, air?.strength ?? 0);
    // Keep small globes legible without a hard outline on close approaches.
    gl.uniform1f(u.falloff, Math.min(air?.falloff ?? 0, Math.max(26, r*.66)));
    gl.uniform2f(u.detail, detail?.side || 1, detail?.atlas ? detail.strength : 0);
    // Fade out the much coarser illustrative cloud layer over the detailed map.
    gl.uniform1f(u.hasClouds, textures[1] ? 1 - (detail?.strength ?? 0)*.82 : 0);
    gl.uniform1f(u.hasNight, +!!textures[2]);
    gl.uniform1f(u.hasRing, +!!textures[3]);
    gl.uniform2f(u.center, (x / this.w) * 2 - 1, 1 - (y / this.h) * 2);
    gl.uniform2f(u.scale, (r / this.w) * 2, (r / this.h) * 2);
    gl.uniform1f(u.extent, outer ? outer + 0.03 : kind === 4 ? 1.76 : 1.075);
    gl.uniform1f(u.roll, roll);
    gl.uniform1f(u.shape, q);
    gl.uniform2f(u.radii, inner, outer);
    gl.uniform1f(u.longitude, lon);
    gl.uniform1f(u.latitude, lat);
    gl.uniform1f(u.time, ((Date.now() / 86400000) % 1) * 0.003);
    gl.uniform1f(u.opacity, alpha);
    gl.uniform1i(u.kind, kind);
    gl.uniform3fv(u.tint, rgb(body.color));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return "ready";
  }
}

// Map markers are ray-cast at their on-screen resolution. The CPU cache
// avoids creating a second WebGL context or downloading full surface maps.
const miniMaps = new Map(),
  miniGlobes = new Map();
function readyImage(image) {
  return { image, state: "ready", ready: Promise.resolve(image) };
}
function miniatureAsset(id, body) {
  if (!miniMaps.has(id)) {
    let asset;
    if (body?.letter) {
      const image = document.createElement("canvas");
      image.width = 128;
      image.height = 64;
      const ctx = image.getContext("2d"),
        out = ctx.createImageData(128, 64);
      paintSurface(body, out.data, 128, 64);
      ctx.putImageData(out, 0, 0);
      asset = readyImage(image);
    } else if (id.endsWith("-ring") && id !== "saturn-ring") {
      asset = readyImage(dustRings(id.slice(0, -5)));
    } else {
      const url = id.endsWith("-ring")
        ? base + id + ".webp"
        : "./assets/models/" + id + "-small.webp";
      asset = loadModelImage(url);
    }
    miniMaps.set(id, asset);
    if (miniMaps.size > 96) miniMaps.delete(miniMaps.keys().next().value);
  }
  return miniMaps.get(id);
}
function miniatureAssets(body) {
  const maps = [miniatureAsset(body.id, body)];
  if (figure(body.id).outer) maps.push(miniatureAsset(body.id + "-ring"));
  return maps;
}
export async function readyPlanetPreview(body) {
  await Promise.all(miniatureAssets(body).map((asset) => asset.ready));
}
export function drawMiniature(
  ctx,
  body,
  x,
  y,
  r,
  pose,
  alpha = 1,
  showNotice = true,
  portrait = false,
) {
  if (r < 0.4 || alpha < 0.005 || !body) return "ready";
  const { id } = body;
  const [surface, ring] = miniatureAssets(body);
  const missing = [surface, ring].find((asset) => asset && !asset.image);
  if (missing) {
    const state = [surface, ring].some(
      (asset) => asset?.state === "unavailable",
    )
      ? "unavailable"
      : "loading";
    if (showNotice) paintModelNotice(ctx, state, x, y, r);
    return state;
  }
  const cacheId = id + (portrait ? "/portrait" : r < 10 ? "/orbit" : "/card");
  if (!miniGlobes.has(cacheId)) {
    miniGlobes.set(cacheId, new SoftwareGlobe({ exactPose: portrait }));
    if (miniGlobes.size > 118)
      miniGlobes.delete(miniGlobes.keys().next().value);
  }
  miniGlobes
    .get(cacheId)
    .draw(
      ctx,
      body,
      [x, y, r, pose.yaw, pose.lat, ctx.globalAlpha * alpha, pose.roll],
      [surface.image, null, null, ring?.image],
      true,
    );
  return "ready";
}
