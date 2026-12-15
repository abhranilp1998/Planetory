import { softwareCity } from "./street-software.js?v=atlas-111";
import { streetMesh, streetPose, paving } from "./street-mesh.js?v=44";

const vertex = `
attribute vec3 pos;
attribute vec2 uv;
attribute vec3 style;
uniform vec3 eye, east, up, look;
uniform vec2 extent;
uniform bool shade;
uniform float sunSide;
varying vec3 world, material, lightUV;
varying vec2 local;
void main(){
  world=pos;
  material=style;
  local=uv;
  // Project along the incoming light onto a ground-aligned shadow atlas.
  vec2 sunPoint=pos.xz-pos.y*vec2(.91,1.06)*sunSide;
  lightUV=vec3(.5+sunPoint/380.,.72-pos.y/360.);
  if(shade) {
    gl_Position=vec4(lightUV*2.-1.,1.);
  } else {
    vec3 p=pos-eye;
    float depth=dot(p,look);
    float nearPlane=max(.12,eye.y*.006);
    float farPlane=3600.;
    gl_Position=vec4(vec2(dot(p,east),dot(p,up))/extent,
      ((farPlane+nearPlane)*depth-2.*farPlane*nearPlane)/(farPlane-nearPlane),depth);
  }
}`;
const fragment = `
precision highp float;
varying vec3 world, material, lightUV;
varying vec2 local;
uniform sampler2D district, block, shadowMap, satellite, signage;
uniform vec4 photoUV;
uniform vec3 eye;
uniform bool shade;
uniform float imagery, texel;
uniform bool heightSources;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float shadow(vec2 uv) {
  vec2 code=texture2D(shadowMap,uv).rg;
  return step(lightUV.z-.0017,code.x+code.y/255.);
}
float sunlit() {
  vec2 p=lightUV.xy;
  float blend=smoothstep(.40,.49,max(abs(p.x-.5),abs(p.y-.5)));
  vec2 d=vec2(.64,-.64)*texel;
  return mix(.25*(shadow(p+d.xx)+shadow(p+d.xy)+shadow(p+d.yx)+shadow(p+d.yy)),1.,blend);
}
vec3 plaster(float seed) {
  if(seed<.18)return vec3(.84,.73,.57);
  if(seed<.32)return vec3(.76,.47,.36);
  if(seed<.49)return vec3(.66,.77,.72);
  if(seed<.64)return vec3(.83,.64,.42);
  if(seed<.79)return vec3(.73,.68,.62);
  if(seed<.88)return vec3(.55,.67,.75);
  return vec3(.88,.83,.73);
}
vec3 facade(float key, float d){
  vec2 cell=floor(local);
  vec2 f=fract(local);
  float rand=hash(cell+key);
  vec3 wall=plaster(key);
  wall*=.93+.07*rand;
  float seam=hash(vec2(cell.x,key));
  wall*=1.-.095*smoothstep(.76,.92,f.y)*seam;
  if(key>.48 && key<.65) wall*=.95+.05*step(.06,fract(f.y*13.));
  float small=step(1.,cell.y);
  float height=mix(.08,.24,small);
  float width=mix(.34,key>.5?.31:.235,small);
  // Arched upper openings on some older-style elevations.
  if(key<.27 && small>.5 && f.y>.57) width*=sqrt(max(0.,1.-pow((f.y-.57)*5.1,2.)));
  float x=abs(f.x-.5);
  vec3 rim=mix(wall,vec3(.98,.92,.82),.46);
  vec3 color=wall*(.79+.21*smoothstep(0.,.18,f.y));
  color*=1.-.25*smoothstep(.72,1.,f.y);
  if (f.y>.92 || x>.463)color=rim;
  if(f.y>.86 && f.y<.91)color*=.63;
  if(x<width+.045 && f.y>height-.045 && f.y<.79) {
    color=rim;
    if(x<width && f.y>height && f.y<.745) {
      float top=(f.y-height)/(.745-height);
      color=mix(vec3(.08,.105,.14),vec3(.30,.42,.51),top)*(.55+rand*.68);
      if(rand>.78)color=mix(color,vec3(.94,.70,.42),.35);
      if(key<.32 && small>.5) {
        color=mix(vec3(.07,.15,.145),vec3(.16,.27,.23),smoothstep(.28,.75,fract(f.y*24.)));
        if(x<.012 || x>width-.023 || top>.94 || top<.05)color*=.54;
      }
      if(small<.5 && rand<.58){
        color=vec3(.30,.34,.36)*(.89+.11*sin(f.y*198.));
      } else if(x<.012 || abs(top-.65)<.02 || abs(x-.15)<.006) color=wall*.54;
      if(top>.93 || x>width-.024) color*=.52;
    }
  }
  if(cell.y==0. && f.y<.08)color=wall*.49;
  if(local.y<0.)color=wall*.62;
  if (cell.y==0. && f.y>.775 && f.y<.87 && x<.42)
    color=mix(vec3(.16,.30,.29),vec3(.65,.19,.11),step(.5,key))*(.82+.18*step(.5,fract(f.x*11.)));
  color*=.68+.32*smoothstep(0.,.48,local.y);
  return mix(color,wall*.83,smoothstep(70.,250.,d));
}
void main(){
  if(material.x>4.5 && material.x<5.5) {
    float rail=fract(local.y+.025);
    if(rail>.046 && rail<.24 && fract(local.x*17.)>.22) discard;
  }
  if(shade) {
    float z=gl_FragCoord.z;
    gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);
    return;
  }
  float dist=length(world-eye);
  float key=fract(material.z);
  float direct=sunlit();
  vec3 c;
  float facing=material.y;
  if(material.x<.5){
    vec2 uv=world.xz;
    float close=1.-smoothstep(95.,126.,max(abs(uv.x),abs(uv.y)));
    c=mix(texture2D(district,.5+uv/2200.).rgb,texture2D(block,.5+uv/256.).rgb,close);
    float grain=hash(floor(uv*56.));
    float grit=hash(floor(uv*6.));
    c*=1.+(.16*(grain-.5)+.09*(grit-.5))*(1.-smoothstep(8.,55.,dist));
    if(c.r>.60 && dist<36.) {
      vec2 p=fract(uv*vec2(2.,3.));
      c*=.82+.18*smoothstep(0.,.06,min(p.x,p.y));
    }
    float macro=smoothstep(20.,430.,eye.y);
    vec3 photo=texture2D(satellite,photoUV.xy+uv*photoUV.zw).rgb;
    c=mix(c,photo,imagery*mix(.06,.87,macro));
    facing=material.y;
  }else if(material.x>9.5){
    float variegation=hash(floor(world.xz*6.3+world.y*9.));
    c=vec3(local,key)*(.73+.46*variegation);
    if(variegation<.045)discard;
  }else if(material.x>8.5 && (!heightSources || material.z>=6.)){
    c=texture2D(signage,local).rgb;
    if(heightSources)c=vec3(.82,.61,.98);
  }else if(material.x>6.5 && material.x<7.5 && material.z>=6.){
    // Individually modelled landmark stonework, separate from height estimates.
    c=vec3(local,key);
    float grain=hash(floor(world.xz*13.+world.y*23.));
    float row=floor(world.y*2.);
    vec2 seam=fract(vec2((world.x+world.z)*.82+row*.5,world.y*2.));
    c*=.966+.05*grain;
    if(c.r>.56)c*=.93+.07*smoothstep(.0,.035,min(seam.x,seam.y));
    if(heightSources)c=vec3(.82,.61,.98);
  }else if(heightSources){
    c=material.z>3.5 ? vec3(.98,.66,.28) : material.z>1.5 ? vec3(.43,.74,1.) : vec3(.32,.91,.73);
    if(material.x>2.5) c*=.72;
  }else if(material.x>7.5){
    c=facade(key,dist);
    vec2 f=fract(local);
    float shop=hash(vec2(key,floor(local.x)));
    float rain=hash(floor(vec2((world.x+world.z)*6.,key)));
    c*=.93+.08*hash(floor(world.xy*12.+world.z*8.));
    c*=1.-.24*rain*smoothstep(.39,.95,f.y);
    if(floor(local.y)==0.){
      if(f.y>.75 && f.y<.91 && abs(f.x-.5)<.48){
        c=mix(vec3(.09,.24,.26),vec3(.59,.18,.09),step(.44,shop));
        if(f.y<.77||f.y>.89)c=vec3(.86,.69,.36);
      }
      if(f.y<.73 && f.y>.02 && abs(f.x-.5)<.4){
        c=shop<.36 ? vec3(.32,.36,.35)*(.8+.2*sin(f.y*148.)) :
          mix(vec3(.09,.1,.115),vec3(.42,.29,.16),f.y*shop);
        if(shop>=.36){
          if(abs(f.x-.5)<.014||f.y>.69)c=vec3(.62,.48,.28);
          if(abs(f.x-.5)>.13 && f.y<.52)c+=vec3(.46,.31,.12)*step(.83,fract(f.y*8.))*hash(floor(f*vec2(20.,8.)));
        }
      }
    }else if(abs(f.x-.5)<.2&&f.y>.25&&f.y<.72&&shop<.64){
      c=vec3(.105,.235,.196)*(.63+.37*step(.3,fract(f.y*28.)));
      if(abs(f.x-.5)<.014)c*=.42;
    }
  }else if(material.x>6.5){
    c=vec3(local,key);
  }else if(material.x<1.5){
    c=facade(key,dist);
  }else if(material.x<2.5){
    c=mix(vec3(.42,.41,.38),vec3(.83,.76,.65),key);
    c*=.93+.07*hash(floor(local*.72));
    facing=.93;
  }else if(material.x<3.5){
    c=plaster(key)*.45;
  }else if(material.x<4.5){
    c=plaster(key)*1.12;
  }else if(material.x<5.5){
    c=vec3(.12,.16,.18);
  }else{
    vec3 fabric=key<.245 ? vec3(.09,.38,.32) : vec3(.75,.26,.13);
    c=mix(fabric,vec3(.92,.83,.62),step(.68,fract(local.x*6.)));
    c*=.72+.3*fract(local.y);
  }
  c*=mix(vec3(.55,.63,.73),vec3(1.15,1.06,.94),direct*facing);
  float haze=1.-exp(-max(0.,dist-eye.y-12.)*.0031);
  haze*=1.-smoothstep(90.,750.,eye.y);
  haze=max(haze,smoothstep(390.,780.,dist)*(1.-smoothstep(160.,470.,eye.y)));
  if(material.x>6.5 && material.z>=6.)haze*=.22;
  c=mix(c,vec3(.85,.85,.80),haze);
  gl_FragColor=vec4(c,1.);
}`;
const skyVertex = `
attribute vec2 pos;
varying vec2 screen;
void main(){screen=pos; gl_Position=vec4(pos,0.,1.);}`;
const skyFragment = `
precision highp float;
varying vec2 screen;
uniform vec3 east,up,look;
uniform float sunSide;
uniform vec2 extent;
float hash(vec2 p){return fract(sin(dot(p,vec2(27.3,79.1)))*4917.12);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  vec3 v=normalize(look+east*screen.x*extent.x+up*screen.y*extent.y);
  float t=max(v.y,0.);
  vec3 color=mix(vec3(.85,.85,.80),vec3(.22,.52,.79),1.-exp(-t*3.1));
  vec2 q=v.xz/(t+.04)*1.8;
  float cloud=.55*noise(q)+.25*noise(q*2.2)+.14*noise(q*4.5)+.06*noise(q*9.);
  color=mix(color,vec3(.97,.96,.93),smoothstep(.55,.84,cloud)*smoothstep(0.,.45,t)*.87);
  float sun=max(dot(v,normalize(vec3(.91*sunSide,1.,1.06*sunSide))),0.);
  color+=vec3(1.,.79,.53)*(.36*pow(sun,18.)+.45*pow(sun,320.));
  gl_FragColor=vec4(color,1.);
}`;

function shader(gl, vert, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  for (const [i, name] of ["pos", "uv", "style"].entries()) gl.bindAttribLocation(p, i, name);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  return {
    p,
    ...Object.fromEntries(
      "eye east up look extent shade district block shadowMap satellite photoUV imagery texel heightSources sunSide signage"
        .split(" ")
        .map((k) => [k, gl.getUniformLocation(p, k)]),
    ),
  };
}

// Render labels locally. Only the planetarium carries a proper building name.
// Bowbazar uses category names instead of assigning businesses to addresses.
function lettering() {
  const sheet=document.createElement("canvas");
  sheet.width=1024;sheet.height=512;
  const ctx=sheet.getContext("2d");
  const labels=["M. P. Birla Planetarium","জুয়েলার্স","SWEETS","বইঘর","PHARMACY","মিষ্টান্ন","OPTICALS","বস্ত্রালয়"];
  ctx.textAlign="center";ctx.textBaseline="middle";
  labels.forEach((label,i)=>{
    ctx.fillStyle=["#e3d9bf","#882615","#163f45","#2f4150"][i===0?0:1+(i%3)];
    ctx.fillRect(0,i*64,1024,64);
    ctx.save();
    ctx.translate(512,i*64+32);
    ctx.scale(i===0?1.64:2.45,1);
    ctx.font=i===0?"bold 49px Georgia,serif":"bold 40px system-ui,sans-serif";
    ctx.fillStyle=i===0?"#18202a":"#ffe8ae";
    ctx.fillText(label,0,0,i===0?587:365);
    ctx.restore();
  });
  return sheet;
}

export function cityRenderer(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) return softwareCity(canvas);
  const sky = shader(gl, skyVertex, skyFragment),
    city = shader(gl, vertex, fragment);
  const mesh = gl.createBuffer(),
    quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const size = Math.min(
    2048,
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
  );
  const shadow = gl.createFramebuffer(),
    depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadow);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  const textures = [];
  for (const [i, name] of ["district", "block", "shadowMap", "satellite", "signage"].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.uniform1i(city[name], i);
    const tex = (textures[i] = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      i === 2 ? size : 1,
      i === 2 ? size : 1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    if (i === 2) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    for (const flag of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, flag, i === 2 ? gl.NEAREST : gl.LINEAR);
    for (const flag of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, flag, gl.CLAMP_TO_EDGE);
  }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error("Shadow buffer unavailable");
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.uniform1f(city.texel, 1 / size);
  let count, site, photo, ground;
  function useMesh() {
    gl.useProgram(city.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, [3, 2, 3][i], gl.FLOAT, false, 32, [0, 12, 20][i]);
    }
    gl.enable(gl.DEPTH_TEST);
  }
  function upload(index, image) {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (index < 2 || index === 4) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
  }
  function camera(program, pose) {
    for (const name of ["east", "up", "look"]) gl.uniform3fv(program[name], pose[name]);
    gl.uniform2fv(program.extent, pose.extent);
  }
  return {
    load(data) {
      site = data.site;
      const origin = data.elevation(site.x, site.z);
      ground = (x, z) => data.elevation(x, z) - origin;
      const geometry = streetMesh(data);
      count = geometry.vertices.length / 8;
      const sunSide=data.focus ? -1 : 1;
      gl.useProgram(sky.p);
      gl.uniform1f(sky.sunSide,sunSide);
      useMesh();
      gl.uniform1f(city.sunSide,sunSide);
      if(data.focus||data.bowbazar||data.blocks.some(b=>b.landmark))upload(4,lettering());
      gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW);
      upload(0, paving(data, 2200, size));
      upload(1, paving(data, 256, size));
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.uniform1i(city.shade, 1);
      gl.viewport(0, 0, size, size);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, geometry.firstWall, count - geometry.firstWall);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, textures[2]);
      gl.uniform1i(city.shade, 0);
    },
    draw(height, turn, pitch, map, lat, showSources, position = site) {
      const { width, height: cssHeight } = canvas.getBoundingClientRect();
      if (!width || !cssHeight) return 0;
      const ratio = Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(1250000 / (width * cssHeight)));
      const w = Math.round(width * ratio),
        h = Math.round(cssHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      const pose = streetPose(position, height, w / h, turn, pitch);
      pose.eye[1] += ground(pose.eye[0], pose.eye[2]);
      gl.useProgram(sky.p);
      camera(sky, pose);
      gl.disable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      useMesh();
      camera(city, pose);
      gl.uniform3fv(city.eye, pose.eye);
      gl.uniform1i(city.heightSources, +showSources);
      if (map && photo !== map.image) {
        photo = map.image;
        upload(3, photo);
        const [x, z, s, t] = map.transform,
          meters = 2 * Math.PI * 6371000 * Math.cos((lat * Math.PI) / 180);
        gl.uniform4f(city.photoUV, x, z, s / meters, t / meters);
      }
      gl.uniform1f(city.imagery, map ? Math.min(1, Math.max(0, (height - 12) / 110)) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      return pose.yaw;
    },
  };
}
