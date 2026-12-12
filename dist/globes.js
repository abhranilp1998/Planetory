import { paletteColor } from "./identities.js";
import { figure } from "./orientation.js";
import { dustRings, imaginedSurface } from "./materials.js";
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
    this.image("thumbs/earth");
    this.image("earth-poster");
    this.image("thumbs/moon");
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
      const key = id === "earth" && large ? "earth-poster" : "thumbs/" + map;
      const img = !isExo && this.image(key);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (img && img.complete && img.naturalWidth) {
        const extent =
          (id === "saturn" ? 2.32 : id === "earth" && large ? 1.055 : 1.1) * r;
        ctx.drawImage(img, x - extent, y - extent, extent * 2, extent * 2);
      } else {
        const gradient = ctx.createRadialGradient(
          x - r * 0.42,
          y - r * 0.4,
          0,
          x,
          y,
          r,
        );
        gradient.addColorStop(0, body.color);
        gradient.addColorStop(0.55, body.color);
        gradient.addColorStop(1, "#11131b");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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
                ? 5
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

// Tiny moving symbols use the same pole, tilt and foreground ordering as
// the textured globe. No large surface-map downloads are needed in a map.
const miniPhotos = new Map();
export function drawMiniature(c, body, x, y, r, pose, alpha = 1) {
  const { id } = body;
  const color = body.letter ? paletteColor(body) : body.color;
  const { outer, inner, q } = figure(id);
  const { roll, lat, yaw } = pose;
  const tau = 2 * Math.PI;
  const open = Math.sin(lat);
  const flat = Math.sqrt((1 + q * open * open) / (1 + q));
  const ring = (near) => {
    if (!outer) return;
    const value = near === open >= 0 ? 0 : Math.PI;
    const n = id === "saturn" ? 7 : 2;
    for (let k = 0; k < n; k++) {
      if (n === 7 && k === 4) continue;
      const scale = r * (inner + ((outer - inner) * (k + 0.5)) / n);
      c.beginPath();
      c.ellipse(
        0,
        0,
        scale,
        Math.max(0.21, scale * Math.abs(open)),
        0,
        value,
        value + Math.PI,
      );
      c.lineWidth = Math.max(0.5, (r * (outer - inner)) / n);
      c.strokeStyle =
        id === "saturn"
          ? [
              "#bba99675",
              "#dcc7aab0",
              "#f7e0b9d6",
              "#e2cbacd9",
              "",
              "#dfcaa5ac",
              "#bdac9480",
            ][k]
          : "#d5dee578";
      c.stroke();
    }
  };
  if (r < 0.4 || alpha < 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(-roll);
  c.globalAlpha *= alpha;
  ring(false);
  c.save();
  c.scale(1, flat);
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.clip();
  c.fillStyle = color || "#d6bfa9";
  c.fillRect(-r, -r, 2 * r, 2 * r);
  if (!outer && !body.letter) {
    if (!miniPhotos.has(id)) {
      const img = new Image();
      img.decoding = "async";
      img.src = base + "thumbs/" + id + ".webp";
      miniPhotos.set(id, img);
    }
    const image = miniPhotos.get(id);
    if (image?.naturalWidth)
      c.drawImage(image, -1.1 * r, -1.1 * r, 2.2 * r, 2.2 * r);
  } else {
    const bands =
      id === "jupiter"
        ? 9
        : id === "saturn"
          ? 7
          : body.letter && body.radiusEarth >= 2
            ? 5
            : 3;
    for (let j = 1; j < bands; j++) {
      const v = (2 * j) / bands - 1,
        a = r * Math.sqrt(1 - v * v);
      c.beginPath();
      c.ellipse(
        0,
        -r * v * Math.cos(lat),
        a,
        Math.max(0.05, a * Math.abs(open)),
        0,
        open >= 0 ? 0 : Math.PI,
        open >= 0 ? Math.PI : tau,
      );
      c.strokeStyle =
        j % 2 === 0
          ? "#fff2d948"
          : id === "jupiter"
            ? "#73321793"
            : "#442a1834";
      c.lineWidth = Math.max(0.55, r / (bands * 0.72));
      c.stroke();
    }
    if (id === "jupiter" && Math.cos(yaw) > 0.1) {
      c.beginPath();
      c.ellipse(
        -0.83 * r * Math.sin(yaw),
        r * (0.32 + open * 0.6),
        0.21 * r,
        0.105 * r,
        0,
        0,
        tau,
      );
      c.fillStyle = "#b65325";
      c.fill();
    }
  }
  const shade = c.createRadialGradient(
    -0.46 * r,
    -0.52 * r,
    0.13 * r,
    0,
    0,
    1.08 * r,
  );
  shade.addColorStop(0, "#fff5dd50");
  shade.addColorStop(0.47, "#120b2308");
  shade.addColorStop(0.82, "#08081164");
  shade.addColorStop(1, "#020612db");
  c.fillStyle = shade;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
  ring(true);
  c.restore();
}
