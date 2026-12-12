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
uniform vec3 tint;
const float PI = 3.14159265359;
void main() {
  vec2 p=point;
  float d=dot(p,p), z=sqrt(max(0.,1.-d));
  float tilt=.24;
  vec2 rp=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
  float ringR=length(vec2(rp.x,rp.y/.32));
  float ringDepth=-rp.y*2.96;
  vec4 ringColor=vec4(0.);
  if(kind==3 && hasRing>.5 && ringR>1.23 && ringR<2.26 && (d>1. || ringDepth>z)) {
    vec4 rings=texture2D(ring,vec2((ringR-1.23)/1.03,.5));
    vec3 lit=rings.rgb*(.78+.22*smoothstep(-1.5,1.,-rp.x));
    ringColor=vec4(lit,rings.a);
    if(d>1.){gl_FragColor=vec4(lit,rings.a*opacity);return;}
  }
  vec3 light=normalize(vec3(-.68,.57,.41));
  if(d>1.){
    float edge=sqrt(d)-1.;
    if(kind==4 && edge<.75){
      gl_FragColor=vec4(1.,.51,.14,.46*exp(-edge*5.)*(1.-smoothstep(.58,.75,edge))*opacity); return;
    }
    if(kind!=1 || edge>.065)discard;
    float facing=.18+.82*max(dot(normalize(p),normalize(light.xy)),0.);
    gl_FragColor=vec4(.24,.57,1.,.47*exp(-edge*87.)*facing*opacity);return;
  }
  vec3 n=vec3(p,z);
  float s=sin(latitude),c=cos(latitude);
  vec3 geo=vec3(n.x,c*n.y+s*n.z,c*n.z-s*n.y);
  vec2 uv=vec2(fract(.5+(atan(geo.x,geo.z)+longitude)/(2.*PI)),.5-asin(clamp(geo.y,-1.,1.))/PI);
  vec3 map=texture2D(surface,uv).rgb;
  vec3 col=map;
  float sun=dot(n,light), diffuse=max(0.,sun);
  float limb=pow(1.-z,3.6);
  if(kind==1){
    float cloud=texture2D(clouds,vec2(fract(uv.x+time),uv.y)).r*hasClouds;
    cloud=smoothstep(.055,.93,cloud);
    col=mix(map,vec3(.94,.96,.99),cloud*.94);
    col*=.034+1.13*pow(diffuse,.53);
    col+=texture2D(night,uv).rgb*(1.-smoothstep(-.27,.18,sun))*hasNight*.60;
    col+=vec3(.11,.36,.72)*pow(1.-z,2.9)*(.12+.88*smoothstep(-.2,.65,sun));
    col+=vec3(.38,.63,1.)*limb*smoothstep(-.2,.7,sun)*.53;
  }else if(kind==4){
    col=map*vec3(1.32,1.04,.78)+vec3(.15,.035,.006);
  }else {
    if(kind==5){float lum=dot(map,vec3(.27,.55,.18)); col=tint*(.5+1.02*lum);}
    col*=.047+1.18*pow(diffuse,.58);
    col+=tint*limb*.085*smoothstep(-.2,.75,sun);
  }
  if(kind==3)col=mix(col,ringColor.rgb,ringColor.a);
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
      for (const key of "center scale extent surface clouds night ring longitude latitude time opacity hasClouds hasNight hasRing kind tint".split(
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
    if (!img.complete || !img.naturalWidth) return null;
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
  render(ctx, body, x, y, r, lon, lat, alpha = 1) {
    if (alpha < 0.005 || r < 0.65) return;
    const gl = this.gl,
      id = body.id,
      isExo = !!body.letter,
      map = isExo ? "mars" : id,
      large = r > 28;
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
        id === "saturn" && this.image("saturn-ring"),
      ];
      if (this.software?.draw(ctx, body, [x, y, r, lon, lat, alpha], maps))
        return;
    }
    if (!tex) {
      const key = id === "earth" && large ? "earth-poster" : "thumbs/" + map;
      const img = this.image(key);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (img.complete && img.naturalWidth && !isExo) {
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
      kind === 3 && this.texture("saturn-ring"),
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
    gl.uniform1f(u.extent, kind === 3 ? 2.32 : kind === 4 ? 1.76 : 1.075);
    gl.uniform1f(u.longitude, lon);
    gl.uniform1f(u.latitude, lat);
    gl.uniform1f(u.time, ((Date.now() / 86400000) % 1) * 0.003);
    gl.uniform1f(u.opacity, alpha);
    gl.uniform1i(u.kind, kind);
    gl.uniform3fv(u.tint, rgb(body.color));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
