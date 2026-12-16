import { uploadTexture } from "./texture-upload.js";

// The depth buffer also resolves folds in the original Mimas mesh.
const vertexSource = `
attribute vec3 position, normal;
attribute vec2 uv;
uniform mat3 camera;
uniform vec4 viewport;
varying vec2 st;
varying vec3 n,point;
void main(){
  point=camera*position;
  n=camera*normal;
  st=uv;
  gl_Position=vec4((point.xy*.982-viewport.xy)*viewport.zw,-point.z*.85,1.);
}`;
const fragmentSource = `
precision highp float;
uniform sampler2D surface,relief;
uniform float titan,bump,brightness;
varying vec2 st;
varying vec3 n,point;
void main(){
  vec3 tex=texture2D(surface,st).rgb;
  vec3 N=normalize(n);
  if(bump>.5){
    vec3 dx=dFdx(point),dy=dFdy(point);
    vec2 du=dFdx(st),dv=dFdy(st);
    vec3 t=cross(dy,N)*du.x+cross(N,dx)*dv.x;
    vec3 b=cross(dy,N)*du.y+cross(N,dx)*dv.y;
    // Both derivatives shrink under magnification. Only guard a zero
    // frame, otherwise zoom progressively flattens the relief.
    float k=inversesqrt(max(max(dot(t,t),dot(b,b)),1.e-30));
    vec3 detail=texture2D(relief,st).rgb*2.-1.;
    N=normalize(N*detail.z+(t*detail.x+b*detail.y)*k*.82);
  }
  vec3 L=normalize(vec3(-.61,.49,.68));
  float diffuse=dot(N,L);
  float edge=pow(max(0.,1.-max(N.z,0.)),2.9);
  float haze=titan*edge*(.2+.8*smoothstep(-.4,.55,diffuse));
  float day=pow(max(0.,diffuse),.59);
  vec3 lit=tex*(.093+1.08*day)*brightness;
  lit+=vec3(.25,.38,.53)*edge*(.055+.09*day);
  lit+=vec3(.29,.39,.5)*haze;
  gl_FragColor=vec4(lit,1.);
}`;
export class MeshPass {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    }));
    if (!gl) return;
    const derivatives = gl.getExtension("OES_standard_derivatives");
    let fs = fragmentSource;
    if (derivatives)
      fs = "#extension GL_OES_standard_derivatives : enable\n" + fs;
    else
      fs = fs.slice(0, fs.indexOf("if(bump")) + fs.slice(fs.indexOf("vec3 L="));
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertexSource],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u = (this.u = {});
    for (const key of [
      "surface",
      "relief",
      "camera",
      "viewport",
      "titan",
      "brightness",
      "bump",
    ])
      u[key] = gl.getUniformLocation(program, key);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    for (const [name, count, offset] of [
      ["position", 3, 0],
      ["normal", 3, 12],
      ["uv", 2, 24],
    ]) {
      const p = gl.getAttribLocation(program, name);
      gl.vertexAttribPointer(p, count, gl.FLOAT, false, 32, offset);
      gl.enableVertexAttribArray(p);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.uniform1i(u.surface, 0);
    gl.uniform1i(u.relief, 1);
    this.relief = !!derivatives;
    this.maps = [gl.createTexture(), gl.createTexture()];
    this.images = [];
  }
  send(unit, image) {
    if (this.images[unit] === image) return true;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.maps[unit]);
    // An unsuccessful replacement must never reuse the last moon's map.
    this.images[unit] = null;
    if (!uploadTexture(gl, image, true)) return false;
    this.images[unit] = image;
    return true;
  }
  draw(id, mesh, b, albedo, normal, exposure, size, area) {
    const { gl, canvas, u } = this;
    if (!gl || gl.isContextLost() || (normal && !this.relief)) return false;
    const width = area ? Math.ceil(area.width / 16) * 16 : size;
    const height = area ? Math.ceil(area.height / 16) * 16 : size;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    if (area)
      gl.uniform4f(u.viewport, area.u + area.du / 2, area.v - area.dv / 2,
        2 / area.du, 2 / area.dv);
    else gl.uniform4f(u.viewport, 0, 0, 1, 1);
    if (mesh !== this.last) {
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertex, gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      this.last = mesh;
    }
    if (!this.send(0, albedo)) return false;
    // Keep both units complete even on WebGL 1 with the bump branch off.
    if ((normal || !this.images[1]) && !this.send(1, normal || albedo)) return false;
    gl.uniform1f(u.titan, +(id === "titan"));
    gl.uniform1f(u.bump, Number(!!normal));
    gl.uniform1f(u.brightness, exposure);
    gl.uniformMatrix3fv(u.camera, false, [
      b[0],
      b[3],
      b[6],
      b[1],
      b[4],
      b[7],
      b[2],
      b[5],
      b[8],
    ]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_SHORT, 0);
    return true;
  }
}
