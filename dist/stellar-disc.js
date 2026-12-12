// Orthographic projection of a rotating stellar photosphere. The corona,
// granulation and speed are illustrations rather than resolved observations.
const vertex = `
attribute vec2 position;
varying vec2 point;
void main(){
  point=position*1.42;
  gl_Position=vec4(position,0.,1.);
}`;
const fragment = `
precision highp float;
varying vec2 point;
uniform vec3 tint;
uniform float clockTime, longitude, latitude, cellSize, phase;
float hash(vec3 v){
  v=fract(v*.1031);
  v+=dot(v,v.zyx+31.32);
  return fract((v.x+v.y)*v.z);
}
float noise(vec3 p){
  vec3 b=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(b),hash(b+vec3(1,0,0)),f.x),
                 mix(hash(b+vec3(0,1,0)),hash(b+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(b+vec3(0,0,1)),hash(b+vec3(1,0,1)),f.x),
                 mix(hash(b+vec3(0,1,1)),hash(b+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 v){
  return .53*noise(v)+.27*noise(v*2.17)+.135*noise(v*4.81)+.065*noise(v*10.2);
}
void main(){
  float d=length(point),t=clockTime*.23+phase;
  if(d>1.41)discard;
  if(d>1.){
    float edge=d-1.;
    vec2 dir=point/d;
    float plume=fbm(vec3(dir*14.,t*.6-edge*5.));
    float strands=noise(vec3(dir*174.,t-edge*11.));
    float intensity=exp(-edge*(10.+16.*(1.-strands)));
    float a=(.15+1.1*pow(plume,2.)+.8*strands*plume)*intensity+
      .45*exp(-edge*88.)+.28*smoothstep(.54,.84,plume)*exp(-edge*7.);
    gl_FragColor=vec4(tint,clamp(a*(1.-smoothstep(.26,.4,edge)),0.,1.));
    return;
  }
  float z=sqrt(max(0.,1.-d*d));
  vec3 normal=vec3(point,z);
  float s=sin(latitude),c=cos(latitude);
  normal.yz=mat2(c,-s,s,c)*normal.yz;
  s=sin(longitude);c=cos(longitude);
  normal.xz=mat2(c,-s,s,c)*normal.xz;
  vec3 drift=vec3(t*.21,t*.15,-t*.23)+vec3(phase,.5*phase,-phase);
  float large=fbm(normal*cellSize+drift);
  vec3 flow=normal*(cellSize*3.2)+3.4*large+drift;
  float roil=fbm(flow);
  float grain=fbm(normal*142.+roil*3.9+drift*2.);
  float heat=clamp(.51+(grain-.5)*.85+(roil-.5)*.78+(large-.5)*.75,0.,1.);
  float limb=.68+.32*pow(z,.65);
  vec3 shadow=tint*tint*.62;
  vec3 bright=mix(tint,vec3(1.),.41);
  vec3 surface=mix(shadow,bright*1.28,heat);
  surface+=tint*.29*smoothstep(.6,.76,roil)*grain;
  surface*=limb;
  surface+=.32*tint*pow(1.-z,7.);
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
      premultipliedAlpha: false,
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
      "clockTime",
      "tint",
      "longitude",
      "latitude",
      "cellSize",
      "phase",
    ])
      this.u[name] = gl.getUniformLocation(program, name);
    this.gl = gl;
  }
  draw(c, n, x, y, r, t, yaw, lat) {
    const { gl, u, canvas } = this;
    if (!gl) return false;
    const color = [1, 3, 5].map(
      (i) => parseInt(n.color.slice(i, i + 2), 16) / 255,
    );
    const seed = [...n.id].reduce(
      (x, c) => (Math.imul(31, x) + c.charCodeAt(0)) >>> 0,
      0,
    );
    gl.uniform1f(u.phase, (seed % 1000) / 37);
    gl.uniform3fv(u.tint, color);
    gl.uniform1f(u.longitude, yaw + t * 0.052);
    gl.uniform1f(u.latitude, lat);
    gl.uniform1f(u.clockTime, t);
    gl.uniform1f(
      u.cellSize,
      n.starType === "giant"
        ? 3 + (seed % 24) * 0.08
        : n.starType === "pulsar"
          ? 26
          : 7 + (seed % 71) * 0.09,
    );
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const extent = r * 1.42;
    c.drawImage(canvas, x - extent, y - extent, extent * 2, extent * 2);
    return true;
  }
}
