// Motion-only implementation of the galaxy passes in volume-raster.js.
// Each sample keeps its 3D position. Additive point sprites deposit light
// and dust into a density grid, a coarser halo and a screen-space star map.
const project = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 light;
uniform mat3 camera;
uniform vec4 crop;
uniform vec2 size;
uniform int pass;
uniform float detail;
flat out vec2 center;
flat out vec4 value;
void main(){
  vec3 p=position*camera;
  float scale=1./(1.-.36*p.z);
  vec2 uv=.5+p.xy*vec2(scale,-scale);
  bool dust=light.r<0.;
  center=uv*(size-2.)+1.;
  value=dust ? vec4(0,0,0,-light.r*clamp(1.42+9.3*p.z,.15,4.9)) : vec4(light.rgb,0);
  gl_PointSize=2.;
  if(any(lessThan(uv,vec2(0))) || any(greaterThanEqual(uv,vec2(1))) || (pass!=0 && dust)){
    gl_Position=vec4(2.,2.,0.,1.);
    return;
  }
  if(pass==2){
    vec2 pixel=(uv-crop.xy)*size/crop.zw;
    if(any(lessThan(pixel,vec2(0))) || any(greaterThanEqual(pixel,size-1.))){
      gl_Position=vec4(2.,2.,0.,1.);
      return;
    }
    center=pixel+.5;
    float energy=(dot(light.rgb,vec3(.12+.18*detail))+light.a*(.84+.63*detail))*scale;
    value=vec4(energy,0,0,0);
  }
  if(pass==1){
    vec2 tile=vec2(gl_VertexID%8, (gl_VertexID/8)%8);
    center+=tile*size;
    gl_Position=vec4(2.*center/(8.*size)-1.,0.,1.);
  }else gl_Position=vec4(2.*center/size-1.,0.,1.);
}`;

const splat = `#version 300 es
precision highp float;
flat in vec2 center;
flat in vec4 value;
out vec4 color;
void main(){
  vec2 weight=max(vec2(0),1.-abs(gl_FragCoord.xy-center));
  color=value*weight.x*weight.y;
}`;

const screen = `#version 300 es
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

// Dense nuclei lose faint light if every point accumulates in one
// half-float halo texel. Split the sums across 64 tiles, then add them
// at full precision before applying the broad filter.
const combine = `#version 300 es
precision highp float;
uniform highp sampler2D source;
out vec4 color;
void main(){
  ivec2 size=textureSize(source,0)/8;
  vec3 sum=vec3(0);
  for(int i=0;i<64;i++)
    sum+=texelFetch(source,ivec2(gl_FragCoord.xy)+size*ivec2(i%8,i/8),0).rgb;
  color=vec4(sum,0.);
}`;

// Three [1 2 1] passes give [1 6 15 20 15 6 1]. Pair adjacent
// coefficients with hardware linear filtering, splitting the center.
const soften = `#version 300 es
precision highp float;
uniform highp sampler2D source;
out vec4 color;
void main(){
  vec2 stepSize=1./vec2(textureSize(source,0));
  const float offset[4]=float[4](-15./7.,-.6,.6,15./7.);
  const float weight[4]=float[4](7.,25.,25.,7.);
  vec3 sum=vec3(0);
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 p=gl_FragCoord.xy+vec2(offset[x],offset[y]);
    sum+=texture(source,p*stepSize).rgb*weight[x]*weight[y];
  }
  color=vec4(sum/4096.,0.);
}`;

const shade = `#version 300 es
precision highp float;
uniform highp sampler2D grid, halo, stars;
uniform vec4 crop;
uniform float density, blend;
out vec4 color;

// Two linear fetches per axis evaluate the same cubic B-spline as the
// software renderer. Keep bilinear interpolation along the model edges.
vec4 emission(vec2 uv,float n){
  vec2 p=uv*n+.5;
  if(blend==0. || any(lessThan(p,vec2(1))) || any(greaterThanEqual(p,vec2(n))))
    return texture(grid,(p+.5)/(n+2.));
  vec2 t=fract(p),u=1.-t;
  vec2 a=u*u*u*(blend/6.),b=t*t*t*(blend/6.);
  vec2 s=t+a-b;
  vec2 lo=(floor(p)+.5-a/(1.-s))/(n+2.);
  vec2 hi=(floor(p)+1.5+b/s)/(n+2.);
  return mix(mix(texture(grid,lo),texture(grid,vec2(hi.x,lo.y)),s.x),
             mix(texture(grid,vec2(lo.x,hi.y)),texture(grid,hi),s.x),s.y);
}

void main(){
  vec2 loc=gl_FragCoord.xy/vec2(textureSize(stars,0));
  loc.y=1.-loc.y;
  vec2 uv=crop.xy+loc*crop.zw;
  float n=float(textureSize(grid,0).x-2),h=float(textureSize(halo,0).x-2);
  vec4 field=emission(uv,n)*(n*n*.00000174*density);
  float star=texture(stars,loc).r;
  vec3 rgb=field.rgb+texture(halo,(uv*h+1.)/(h+2.)).rgb*
    (h*h*.000000746*density*(1.+.24*star));
  float trans=1./(1.+field.a);
  float power=max(rgb.r,max(rgb.g,rgb.b));
  float high=star*trans*.34/(.058+power);
  rgb=rgb*(trans*mix(vec3(1.,.66,.39),vec3(1),trans)+high)+star*vec3(.036,.047,.067);
  rgb=rgb/(.81+rgb);
  vec2 edge=abs(uv-.5);
  float fade=clamp((.5-max(edge.x,edge.y))*24.,0.,1.);
  float alpha=max(max(rgb.r,max(rgb.g,rgb.b)),.32*(1.-trans));
  color=vec4(rgb,alpha)*fade;
}`;

function program(gl, vs, fs, names) {
  const p = gl.createProgram();
  if (!p) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  return {p, names};
}

// Issue all four links before querying any status. On mobile drivers without
// parallel compile support, poll a fence without blocking the next input.
// Keep showing software frames while the GPU commands are in flight.
async function ready(gl, programs, current, parallel) {
  if (programs.some(item=>!item)) return false;
  const fence = parallel ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!parallel && !fence) return false;
  gl.flush();
  try {
    const started = performance.now();
    while (current() && !gl.isContextLost()) {
      // An unresponsive driver must not leave the scene preparing forever.
      if (performance.now() - started > 4000) return false;
      if (parallel) {
        if (programs.every(({p})=>gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)))
          break;
      } else {
        const state = gl.clientWaitSync(fence,0,0);
        if (state === gl.WAIT_FAILED) return false;
        if (state !== gl.TIMEOUT_EXPIRED) break;
      }
      await new Promise(resolve=>setTimeout(resolve,16));
    }
    if (!current() || gl.isContextLost()) return false;
    for (const item of programs) {
      if (!gl.getProgramParameter(item.p,gl.LINK_STATUS)) return false;
      for (const name of item.names.split(" "))
        item[name] = gl.getUniformLocation(item.p,name);
    }
    return true;
  } finally {
    if (fence) gl.deleteSync(fence);
  }
}

export async function gpuGalaxy(current = () => true) {
  if (typeof document === "undefined" || typeof WeakRef === "undefined") return null;
  const canvas = document.createElement("canvas");
  // A held drag can reuse the last complete image for multiple paints.
  const gl = canvas.getContext("webgl2", {
    antialias:false, depth:false, preserveDrawingBuffer:true,
    failIfMajorPerformanceCaveat:true,
  });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") ||
               gl.getExtension("EXT_color_buffer_half_float"))) return null;
  let lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; });
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const points = program(gl, project, splat, "camera crop size pass detail");
  const sum = program(gl, screen, combine, "source");
  const blur = program(gl, screen, soften, "source");
  const final = program(gl, screen, shade, "crop grid stars halo density blend");
  if (!await ready(gl,[points,sum,blur,final],current,parallel)) return null;
  gl.useProgram(sum.p);
  gl.uniform1i(sum.source, 1);
  gl.useProgram(blur.p);
  gl.uniform1i(blur.source, 4);
  gl.useProgram(final.p);
  gl.uniform1i(final.grid, 0);
  gl.uniform1i(final.stars, 2);
  gl.uniform1i(final.halo, 3);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  gl.blendFunc(gl.ONE, gl.ONE);
  const layers = Array.from({length:5}, (_,i) => {
    gl.activeTexture(gl.TEXTURE0+i);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return {texture, target:gl.createFramebuffer()};
  });
  function bind(i,w,h) {
    const layer = layers[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.target);
    gl.viewport(0,0,w,h);
    if (layer.w === w && layer.h === h) return true;
    gl.activeTexture(gl.TEXTURE0+i);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,layer.texture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    layer.w = w;
    layer.h = h;
    return true;
  }

  // Do not keep the previous galaxy model alive after navigating away.
  let previous;
  return {
    get lost() { return lost || gl.isContextLost(); },
    draw(model, camera, area) {
      if (lost || gl.isContextLost()) return null;
      const {width:w, height:h, u,v,du,dv} = area;
      const native = Math.min(2200,Math.max(2,Math.round(2*w/du)));
      const grid = Math.ceil(native*.345)+2, halo = Math.ceil(grid/6)+2;
      const crop = [(1+u)/2, (1-v)/2, du/2, dv/2];
      const resizing = canvas.width !== w || canvas.height !== h;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) return null;
      const changed = previous?.deref() !== model;
      if (changed) {
        gl.bufferData(gl.ARRAY_BUFFER, model.data, gl.STATIC_DRAW);
        previous = new WeakRef(model);
      }
      gl.useProgram(points.p);
      gl.uniformMatrix3fv(points.camera, false, camera);
      gl.uniform4fv(points.crop, crop);
      gl.uniform1f(points.detail, Math.min(1,Math.max(0,(2*w/du-1600)/2600)));
      gl.enable(gl.BLEND);
      for (const [i,width,height] of [[0,grid,grid],[1,halo,halo],[2,w,h]]) {
        if (!bind(i,i===1?width*8:width,i===1?height*8:height)) return null;
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(points.size,width,height);
        gl.uniform1i(points.pass,i);
        gl.drawArrays(gl.POINTS,0,model.data.length/7);
      }
      gl.disable(gl.BLEND);
      if (!bind(4,halo,halo)) return null;
      gl.useProgram(sum.p);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (!bind(3,halo,halo)) return null;
      gl.useProgram(blur.p);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,w,h);
      gl.useProgram(final.p);
      gl.uniform4fv(final.crop,crop);
      gl.uniform1f(final.density,model.density);
      gl.uniform1f(final.blend,Math.min(1,Math.max(0,(2*area.w/(du*(grid-2))-3)/3)));
      gl.drawArrays(gl.TRIANGLES,0,3);
      if ((resizing || changed) && gl.getError() !== gl.NO_ERROR) return null;
      return canvas;
    },
  };
}
