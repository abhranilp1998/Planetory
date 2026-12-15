import { orientation, rayTable, gasPattern } from "./volume-lensing.js";
import { rasterWindow } from "./raster-window.js";

// The same integrated Schwarzschild trajectories and two disk crossings
// as the CPU path. Float interpolation is required for the ray lookup.
const vertex = `#version 300 es
out vec2 loc;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  loc=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D paths, gas;
uniform vec4 region;
uniform vec3 normal,east,north;
uniform vec2 shape;
uniform float radius, phase, closeEdge, stepSize;
uniform vec3 tones;
in vec2 loc;
out vec4 color;
const float PI=3.14159265359;
void main(){
  vec2 p=11.*(region.xy+loc*region.zw);
  float impact=length(p);
  if(impact>11.)discard;
  vec2 v=p/max(impact,0.000001);
  float opening=max(abs(normal.z),0.0025);
  float side=min(1.,opening*10.);
  float lateral=(normal.z<0.?-1.:1.)*dot(v,normal.xy);
  float a=atan(opening,-lateral);
  float approach=(normal.x*v.y-normal.y*v.x)*opening*inversesqrt(opening*opening+lateral*lateral);
  vec3 hit=vec3(v*opening,-lateral);
  float angle=atan(dot(hit,north),dot(hit,east))/(2.*PI);
  float edge=impact-2.598076211;
  float flux=0.032/(0.004+edge*edge*23.)+0.017/(0.21+edge*edge);
  for(int i=0;i<2;i++){
    float k=float(i);
    vec2 q=vec2((a/PI+k)*.5,impact/radius);
    float u=texture(paths,(q*(shape-1.)+.5)/shape).r;
    if(u<=1./10.4 || u>=1./closeEdge)continue;
    float row=(1./u-closeEdge)*255./(10.4-closeEdge);
    float boost=1./(1.-approach*sqrt(u*.84)*(1.-2.*k));
    float speed=1./(1.+row*.013);
    vec2 uv=vec2(angle+.5*k,(row+.5)/256.);
    float gas1=texture(gas,uv+vec2(.5/512.+(phase-.5)*speed,0.)).r;
    float gas2=texture(gas,uv+vec2(.5/512.+(fract(phase+.5)-.5)*speed,0.)).r;
    flux+=mix(gas2,gas1,.5-.5*cos(phase*2.*PI))*(2.085+(1.-2.*k)*.745*side)*pow(boost,4.);
  }
  vec3 rgb=flux/(tones+flux);
  float shadow=clamp(.5-edge/max(0.00001,stepSize),0.,1.);
  color=vec4(rgb,max(rgb.r,shadow));
}`;

export function gpuLens() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  });
  if (!gl || !gl.getExtension("OES_texture_float_linear")) return null;
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniform = Object.fromEntries(
    "paths gas region shape radius stepSize phase closeEdge tones normal east north"
      .split(" ")
      .map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  const t = rayTable();
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < t.height) return null;
  function texture(unit, w, h, pixels, repeat) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_S,
      repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, pixels);
    return texture;
  }
  texture(0, t.width, t.height, t.data, false);
  gl.uniform1i(uniform.paths, 0);
  gl.uniform1i(uniform.gas, 1);
  gl.uniform2f(uniform.shape, t.width, t.height);
  gl.uniform1f(uniform.radius, t.limit);
  const patterns = new Map();
  return {
    draw(ctx, id, m, x, y, width, clock) {
      if (gl.isContextLost()) return false;
      const win = rasterWindow(ctx, x, y, width / 2, width / 2, 2700000);
      if (!win) return true;
      const w = Math.ceil(win.width / 32) * 32,
        h = Math.ceil(win.height / 32) * 32;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const m87 = id === "m87-star";
      const basis = orientation(
        m,
        m87 ? 1.31 : -0.24,
        ((m87 ? 17 : 49) * Math.PI) / 180,
      );
      for (const axis of ["normal", "east", "north"])
        gl.uniform3fv(uniform[axis], basis[axis]);
      if (!patterns.has(id))
        patterns.set(id, texture(1, 512, 256, gasPattern(m87), true));
      gl.bindTexture(gl.TEXTURE_2D, patterns.get(id));
      gl.uniform1f(uniform.stepSize, (11 * win.du) / w);
      gl.uniform4f(uniform.region, win.u, win.v, win.du, -win.dv);
      gl.uniform1f(uniform.phase, ((clock * (m87 ? 32 : 57)) / 512) % 1);
      gl.uniform1f(uniform.closeEdge, m87 ? 2.92 : 2.68);
      gl.uniform3f(uniform.tones, 0.29, m87 ? 1.25 : 1.02, m87 ? 4.97 : 2.94);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.drawImage(canvas, win.left, win.top, win.w, win.h);
      return true;
    },
  };
}
