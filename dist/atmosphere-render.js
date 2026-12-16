import { flightSoftware } from "./flight-software.js?v=atlas-111";
import { loadModelImage, earthOverlay, textureStatus } from "./model-loading.js";
import { uploadTexture } from "./texture-upload.js";
import { flight, flightPose, earthRadiusKm, ionosphere } from "./atmosphere-data.js?v=39";
import { viewExtent } from "./flight-map.js?v=39";

const vertex = `
attribute vec2 position;
varying vec2 screen;
void main() { screen = position; gl_Position = vec4(position, 0., 1.); }
`;
const fragment = `
precision highp float;
varying vec2 screen;
uniform sampler2D earth, clouds, regional, detail;
uniform vec4 regionalUV, detailUV;
uniform vec3 focus;
uniform vec2 mapBlend;
uniform vec3 origin, east, up, look, sun, layerColor;
uniform vec2 aspect, shell, ionShell;
uniform float hasMap, hasClouds, overview, ion, clock, diagram;
const float PI = 3.14159265;
const float AIR = 1.018;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 crossing(vec3 o, vec3 d, float r) {
  float b = dot(o,d), h = r*r - dot(o,o) + b*b;
  if(h < 0.) return vec2(-1.);
  return vec2(-b-sqrt(h),-b+sqrt(h));
}
vec2 mapping(vec3 p) {
  vec3 n = normalize(p);
  return vec2(fract(.5+atan(n.x,n.z)/(2.*PI)),.5-asin(clamp(n.y,-1.,1.))/PI);
}
float guide(vec3 direction, float boundary, bool diagramMode) {
  if (boundary <= 1. || boundary > length(origin)) return 0.;
  float atClosest = -dot(origin,direction);
  if (atClosest < 0.) return 0.;
  float impact = length(origin + direction*atClosest);
  float width = boundary * (diagramMode ? .006 : .0024);
  float rim = exp(-abs(impact-boundary)/width);
  if (!diagramMode) return .3*rim;
  vec2 range = crossing(origin,direction,boundary);
  if (range.x <= 0.) return .62*rim;
  vec3 n = (origin + direction*range.x)/boundary;
  float latitudeLines = pow(.5+.5*cos(asin(clamp(n.y,-1.,1.))*63.),18.);
  float meridians = pow(.5+.5*cos(atan(n.x,n.z)*28.),22.)*(1.-pow(abs(n.y),5.));
  float grid = max(latitudeLines,meridians);
  return rim*.72 + (grid*.20+.07)*pow(1.-abs(dot(n,direction)),2.);
}
// Mercator offsets relative to the target. Subtract before projection:
// direct subtraction of two world UVs loses street detail near zoom 17.
vec2 offsetAt(vec3 land) {
  vec3 diff = land - focus;
  vec3 meridian = cross(east,vec3(0.,1.,0.));
  float forward = dot(land,meridian);
  float side = dot(diff,east);
  float dx = forward > 0. && abs(side)<.004*forward ? side/forward : atan(side, forward);
  float t = clamp(diff.y / max(.00001,1.-land.y*focus.y),-.99999,.99999);
  float dy = abs(t)<.004 ? t : .5*log((1.+t)/(1.-t));
  return vec2(dx,-dy)/(2.*PI);
}
vec3 mapped(vec3 base, sampler2D tex, vec4 transform, vec2 delta, float weight) {
  vec2 pos = transform.xy + delta*transform.zw;
  vec2 margin = min(pos,1.-pos);
  float fade = smoothstep(-.001,.05,min(margin.x,margin.y));
  return mix(base, texture2D(tex,pos).rgb, weight * fade);
}
void main(){
  vec3 ray = normalize(look + east*(screen.x*aspect.x) + up*(screen.y*aspect.y));
  vec3 light = normalize(sun);
  vec2 coords = (ray.xy + ray.z*vec2(.38,.79)) * 660.;
  float star = pow(hash(floor(coords)),110.) * (1.-smoothstep(.07,.42,length(fract(coords)-.5)));
  vec3 rgb = vec3(.008,.014,.032) + star*vec3(.43,.55,.77);
  vec2 ground = crossing(origin,ray,1.);
  vec2 air = crossing(origin,ray,AIR);
  float end = air.y;
  vec3 localZenith = normalize(origin);
  float altitude = max(0.,length(origin)-1.);
  float lowerAir = exp(-altitude*560.);
  float elevation = max(0.,dot(ray,localZenith));
  vec3 airglow = mix(vec3(.54,.72,.85),vec3(.11,.32,.63),smoothstep(0.,.56,elevation));
  if(ground.x <= 0.) {
    rgb = mix(rgb,airglow,lowerAir*.94);
    if(altitude < .00055 && hasClouds>.5) {
      float ceiling = crossing(origin,ray,1.00055).y;
      if(ceiling > 0.) {
        vec2 uv = mapping(origin+ray*ceiling);
        float cover = texture2D(clouds,vec2(fract(uv.x+clock*.000012),uv.y)).r;
        rgb = mix(rgb,vec3(.78,.83,.89),smoothstep(.25,.92,cover)*lowerAir*.68);
      }
    }
  }
  if(ground.x > 0.){
    vec3 land = normalize(origin + ray*ground.x);
    float sunlight = smoothstep(-.16,.82,dot(land,light));
    vec3 surface = mix(vec3(.037,.12,.23), texture2D(earth,mapping(land)).rgb,hasMap);
    float local = max(mapBlend.x,mapBlend.y);
    if(local > 0.) {
      vec2 delta = offsetAt(land);
      surface = mapped(surface,regional,regionalUV,delta,mapBlend.x);
      surface = mapped(surface,detail,detailUV,delta,mapBlend.y);
    }
    rgb = surface * mix(.12+.98*sunlight,1.,local);
    vec2 cloud = crossing(origin,ray,1.00055);
    if (cloud.x > 0. && cloud.x < ground.x) {
      vec3 p = origin + ray*cloud.x;
      vec2 uv = mapping(p);
      float weather = texture2D(clouds,vec2(fract(uv.x + clock*.000012),uv.y)).r;
      rgb = mix(rgb, vec3(.8,.86,.96)*(.20+.80*sunlight),smoothstep(.21,.92,weather)*hasClouds*.70*(1.-local));
    }
    float horizonHaze = lowerAir*(1.-exp(-ground.x*240.));
    rgb = mix(rgb,airglow,horizonHaze*mix(.83,.29,local));
    end = ground.x;
  }
  float start = max(0.,air.x);
  if (end > start && air.y > 0.){
    float depth = 0.;
    float stepSize = (end-start)/20.;
    for(int i=0;i<20;i++){
      float t = start+(float(i)+.5)*stepSize;
      vec3 p = origin + ray*t;
      float h = max(.0,length(p)-1.);
      float illumination = smoothstep(-.21,.43,dot(normalize(p),light));
      depth += exp(-h*795.)*(.041+.96*illumination)*stepSize;
    }
    float alpha = 1.-exp(-depth*46.);
    vec3 scattering = mix(vec3(.16,.35,.76),vec3(.42,.67,.98),smoothstep(.13,.8,dot(ray,-light)));
    rgb = mix(rgb, scattering, alpha*mix(.74,.20,max(mapBlend.x,mapBlend.y)));
  }
  if (diagram > .5) {
    rgb += guide(ray,1.10,true)*vec3(.40,.68,.81)*.31;
    rgb += guide(ray,1.23,true)*vec3(.30,.52,.98)*.32;
    rgb += guide(ray,1.36,true)*vec3(.68,.43,.94)*.31;
    rgb += guide(ray,1.65,true)*vec3(.34,.91,.69)*.29;
    rgb += guide(ray,1.98,true)*vec3(.45,.49,.97)*.29;
  }
  if (shell.y > 1.) {
    float trace = max(guide(ray,shell.x,diagram>.5)*.48,guide(ray,shell.y,diagram>.5));
    rgb += trace * layerColor * mix(.44,.95,overview);
  }
  if (ion > .5) {
    rgb += max(guide(ray,ionShell.x,diagram>.5),guide(ray,ionShell.y,diagram>.5))*vec3(.30,.64,.89)*.62;
  }
  gl_FragColor = vec4(rgb,1.);
}
`;

function programFor(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  return program;
}

export function atmosphereRenderer(canvas, ready) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  let uniforms, uploaded, textures, failed;
  const maps = [loadModelImage("./assets/textures/earth.webp"), earthOverlay("earth-clouds")];
  if (!gl) {
    const watch = () => { for (const map of maps) map.ready.then(ready, ready); };
    watch();
    return {
      get status() { return maps.some(m=>m.state==="loading") ? "loading" : textureStatus(maps); },
      retry() { for (const map of maps) if (map.state === "unavailable") map.retry(); watch(); },
      draw: flightSoftware(canvas, maps)
    };
  }
  function init() {
    const program = programFor(gl);
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries("regional detail regionalUV detailUV mapBlend focus earth clouds origin east up look sun layerColor aspect shell ionShell diagram hasMap hasClouds overview ion clock".split(" ").map((name) => [name, gl.getUniformLocation(program, name)]));
    uploaded = [];
    failed = [];
    textures = [];
    for (const [index, name] of ["earth", "clouds", "regional", "detail"].entries()) {
      gl.activeTexture(gl.TEXTURE0 + index);
      textures[index] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, textures[index]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(uniforms[name], index);
    }
  }
  try { init(); } catch (error) {
    console.error("Atmosphere renderer", error);
    return null;
  }
  let lost = false;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    ready();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    init();
    lost = false;
    ready();
  });
  const watch = () => { for (const asset of maps) asset.ready.then(ready, ready); };
  watch();
  const radius = (km) => 1 + km / earthRadiusKm;
  return {
    get status() { return lost || failed.some(Boolean) ? "unavailable" : maps.some((map) => map.state === "loading") ? "loading" : textureStatus(maps); },
    retry() { failed = []; maps.filter((map) => map.state === "unavailable").forEach((map) => map.retry()); watch(); },
    draw({ latitude, longitude, altitude, index, shells, ions, orbit, animate, time, maps: overlays, blend, target }) {
      if (lost) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(820000 / (rect.width * rect.height)));
      const w = Math.round(rect.width*dpr), h = Math.round(rect.height*dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0,0,w,h);
      for (const [i, asset] of maps.entries()) {
        if (!asset.image || uploaded[i] === asset.image || failed[i]) continue;
        gl.activeTexture(gl.TEXTURE0+i);
        if (uploadTexture(gl, asset.image)) uploaded[i] = asset.image;
        else {
          failed[i] = true;
          queueMicrotask(ready);
        }
      }
      const overview = Math.max(0, Math.min(1, Math.log(altitude/45)/4.5));
      const pose = flightPose(latitude, longitude + orbit, altitude, shells ? 0 : overview, !shells);
      for (const name of ["origin", "east", "up", "look", "sun"]) gl.uniform3fv(uniforms[name],pose[name]);
      const extent = shells ? [.66*Math.max(1,w/h), .66*Math.max(1,h/w)] : viewExtent(w/h,altitude);
      gl.uniform2fv(uniforms.aspect, extent);
      const center = flightPose(...target, altitude, 0, false);
      gl.uniform3fv(uniforms.focus, center.target);
      for (let k=0;k<2;k++) {
        const overlay = overlays[k];
        if (!overlay) continue;
        if (uploaded[k+2] !== overlay.image) {
          gl.activeTexture(gl.TEXTURE2+k);
          gl.bindTexture(gl.TEXTURE_2D, textures[k+2]);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,overlay.image);
          uploaded[k+2] = overlay.image;
        }
        gl.uniform4fv(k ? uniforms.detailUV : uniforms.regionalUV,overlay.transform);
      }
      gl.uniform2fv(uniforms.mapBlend,blend);
      gl.uniform1f(uniforms.hasMap, +!!uploaded[0]);
      gl.uniform1f(uniforms.hasClouds, +!!uploaded[1]);
      gl.uniform1f(uniforms.overview, overview);
      gl.uniform1f(uniforms.clock, animate ? time/1000 : 0);
      const { low, high, color } = flight[index];
      gl.uniform3fv(uniforms.layerColor, [1,3,5].map((i) => parseInt(color.slice(i,i+2),16)/255));
      const bounds = [1.98, 1.65, 1.36, 1.23, 1.10, 1.0];
      gl.uniform1f(uniforms.diagram, +shells);
      gl.uniform2f(uniforms.shell, shells ? bounds[index+1] ?? 0 : radius(low), shells ? bounds[index] : radius(high));
      gl.uniform2f(uniforms.ionShell, shells ? 1.224 : radius(ionosphere.low), shells ? 1.69 : radius(ionosphere.high));
      gl.uniform1f(uniforms.ion, ions ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
  };
}
