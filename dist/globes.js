import { paletteColor } from "./identities.js";
import { figure } from "./orientation.js";
import { SoftwareGlobe } from "./software-globe.js";
import {
  dustRings,
  imaginedSurface,
  paintSurface,
  exoplanetView,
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
uniform float longitude, latitude, time, opacity, hasClouds, hasNight, hasRing;
uniform int kind;
uniform float roll, shape;
uniform vec2 radii;
uniform vec3 tint;
const float PI = 3.14159265359;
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
    if(det<0.){gl_FragColor=vec4(lit,rings.a*opacity);return;}
  }
  float d=dot(p,p);
  if(det<0.){
    float edge=sqrt(d)-1.;
    if(kind==4 && edge<.75){
      gl_FragColor=vec4(tint,.46*exp(-edge*5.)*(1.-smoothstep(.58,.75,edge))*opacity); return;
    }
    if(kind!=1 || edge>.065)discard;
    float facing=.18+.82*max(dot(normalize(p),normalize(light.xy)),0.);
    gl_FragColor=vec4(.24,.57,1.,.47*exp(-edge*87.)*facing*opacity);return;
  }
  vec3 pos=vec3(p,z);
  vec3 n=normalize(pos+shape*dot(pos,axis)*axis);
  vec3 geo=normalize(vec3(xy.x,(c*xy.y+s*z)*sqrt(1.+shape),c*z-s*xy.y));
  vec2 uv=vec2(fract(.5+(atan(geo.x,geo.z)+longitude)/(2.*PI)),.5-asin(clamp(geo.y,-1.,1.))/PI);
  vec3 map=texture2D(surface,uv).rgb;
  vec3 col=map;
  float sun=dot(n,light), diffuse=max(0.,sun);
  float limb=pow(max(0.,1.-n.z),3.6);
  if(kind==1){
    float cloud=texture2D(clouds,vec2(fract(uv.x+time),uv.y)).r*hasClouds;
    cloud=smoothstep(.055,.93,cloud);
    col=mix(map,vec3(.94,.96,.99),cloud*.94);
    col*=.034+1.13*pow(diffuse,.53);
    col+=texture2D(night,uv).rgb*(1.-smoothstep(-.27,.18,sun))*hasNight*.60;
    col+=vec3(.11,.36,.72)*pow(1.-z,2.9)*(.12+.88*smoothstep(-.2,.65,sun));
    col+=vec3(.38,.63,1.)*limb*smoothstep(-.2,.7,sun)*.53;
  }else if(kind==6){
    col=map;
  }else if(kind==4){
    col=tint*(.32+map.r*.87+map.g*.47);
  }else {

    col*=.047+1.18*pow(diffuse,.58);
    col+=tint*limb*.085*smoothstep(-.2,.75,sun);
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
  gl_FragColor=vec4(col,opacity);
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
const isPOT = (n) => (n & (n - 1)) === 0;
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
      this.initialize();
    });
  }
  initialize() {
    try {
      const gl = this.canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        depth: false,
        powerPreference: "low-power",
      });
      if (!gl) return;
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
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
      for (const key of "center scale extent surface clouds night ring longitude latitude time opacity hasClouds hasNight hasRing kind tint roll shape radii".split(
        " ",
      ))
        this.u[key] = gl.getUniformLocation(program, key);
      ["surface", "clouds", "night", "ring"].forEach((k, i) =>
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
      // Each ray returns straight-alpha color for the transparent canvas.
      gl.disable(gl.BLEND);
      this.gl = gl;
    } catch (error) {
      console.warn("Using the atlas image renderer.", error.message);
      this.gl = null;
    }
  }
  image(key) {
    if (!this.images.has(key)) {
      const img = new Image();
      img.decoding = "async";
      img.src = base + key + ".webp";
      this.images.set(key, img);
    }
    return this.images.get(key);
  }
  texture(key) {
    if (this.maps.has(key)) return this.maps.get(key);
    const img = this.image(key),
      gl = this.gl;
    if (
      !(img instanceof HTMLCanvasElement) &&
      (!img.complete || !img.naturalWidth)
    )
      return null;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    const pot = isPOT(img.width) && isPOT(img.height);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_S,
      pot ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      pot ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    if (pot) gl.generateMipmap(gl.TEXTURE_2D);
    this.maps.set(key, tex);
    return tex;
  }
  start(w, h, ratio) {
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
    if (alpha < 0.005 || r < 0.65) return;
    const gl = this.gl,
      id = body.id,
      isExo = !!body.letter,
      map = id,
      large = forceLarge || r > 28 || (id === "moon" && r > 6);
    const { outer, inner, q } = figure(id);
    const rings = id + "-ring";
    if (large && outer && id !== "saturn" && !this.images.has(rings))
      this.images.set(rings, dustRings(id));
    if (large && isExo && !this.images.has(id)) {
      // Limit generated bitmaps and GPU resources when browsing many planets.
      this.generated ??= [];
      if (this.generated.length >= 5) {
        const old = this.generated.shift();
        if (this.maps.has(old)) gl?.deleteTexture(this.maps.get(old));
        this.images.delete(old);
        this.maps.delete(old);
      }
      this.generated.push(id);
      this.images.set(id, imaginedSurface(body));
    }
    const tex = gl && (large || id === "sun") ? this.texture(map) : null;
    if (!gl && large && id !== "sun") {
      if (!this.softwareLoad)
        this.softwareLoad = import("./software-globe.js")
          .then(({ SoftwareGlobe }) => (this.software = new SoftwareGlobe()))
          .catch(() => null);
      const maps = [
        this.image(map),
        id === "earth" && this.image("earth-clouds"),
        id === "earth" && this.image("earth-night"),
        outer && this.image(rings),
      ];
      if (
        this.software?.draw(ctx, body, [x, y, r, lon, lat, alpha, roll], maps)
      )
        return;
    }
    if (!tex) {
      drawMiniature(ctx, body, x, y, r, { yaw: lon, lat, roll }, alpha);
      return;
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
    const textures = [
      tex,
      kind === 1 && this.texture("earth-clouds"),
      kind === 1 && this.texture("earth-night"),
      outer && this.texture(rings),
    ];
    textures.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t || this.blank);
    });
    gl.uniform1f(u.hasClouds, +!!textures[1]);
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
  }
}

// Map markers are ray-cast at their on-screen resolution. The CPU cache
// avoids creating a second WebGL context or downloading full surface maps.
const miniMaps = new Map(),
  miniGlobes = new Map();
function miniatureAsset(id, body) {
  if (!miniMaps.has(id)) {
    let image;
    if (body?.letter) {
      image = document.createElement("canvas");
      image.width = 128;
      image.height = 64;
      const ctx = image.getContext("2d"),
        out = ctx.createImageData(128, 64);
      paintSurface(body, out.data, 128, 64);
      ctx.putImageData(out, 0, 0);
    } else if (id.endsWith("-ring") && id !== "saturn-ring") {
      image = dustRings(id.slice(0, -5));
    } else {
      image = new Image();
      image.decoding = "async";
      image.src = id.endsWith("-ring")
        ? base + id + ".webp"
        : "./assets/models/" + id + "-small.webp";
    }
    miniMaps.set(id, image);
    // The Systems page can show all 82 worlds in one frame. Discarding
    // earlier maps mid-frame caused repeated surface generation on scroll.
    if (miniMaps.size > 96) miniMaps.delete(miniMaps.keys().next().value);
  }
  return miniMaps.get(id);
}
export async function readyPlanetPreview(body) {
  const maps = [miniatureAsset(body.id, body)];
  if (figure(body.id).outer) maps.push(miniatureAsset(body.id + "-ring"));
  await Promise.all(maps.map((image) => image.decode?.().catch(() => {})));
}
export function drawMiniature(ctx, body, x, y, r, pose, alpha = 1) {
  if (r < 0.4 || alpha < 0.005 || !body) return;
  const { id } = body,
    { outer } = figure(id);
  const cacheId = id + (r < 10 ? "/orbit" : "/card");
  if (!miniGlobes.has(cacheId)) {
    miniGlobes.set(cacheId, new SoftwareGlobe());
    if (miniGlobes.size > 118)
      miniGlobes.delete(miniGlobes.keys().next().value);
  }
  const maps = [
    miniatureAsset(id, body),
    null,
    null,
    outer && miniatureAsset(id + "-ring"),
  ];
  const opacity = alpha * ctx.globalAlpha;
  if (
    !miniGlobes
      .get(cacheId)
      .draw(
        ctx,
        body,
        [x, y, r, pose.yaw, pose.lat, opacity, pose.roll],
        maps,
        true,
      )
  ) {
    const g = ctx.createRadialGradient(
      x - r * 0.45,
      y - r * 0.52,
      r * 0.01,
      x,
      y,
      r,
    );
    g.addColorStop(
      0,
      body.letter ? paletteColor(body) : body.color || "#abaab8",
    );
    g.addColorStop(1, "#060913");
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
