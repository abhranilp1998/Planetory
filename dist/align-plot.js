// North-up gnomonic view of the same topocentric vectors as the guide.
// Texture discs are enlarged symbols. Only their centres encode direction.
import {physical, separation, stars} from "./align-engine.js";
import {GeoVector} from "./vendor/astronomy-2.1.19.js";

const textures = new Map();
const tau = Math.PI*2;
const dot = (a,b) => a.reduce((s,x,i) => s+x*b[i],0);
const unit = a => a.map(x => x/Math.hypot(...a));
const vec = v => unit([v.x,v.y,v.z]);
function skyPositions(targets,w,h) {
  const rays = targets.map(p => vec(p.v));
  const centre = unit([0,1,2].map(i => rays.reduce((s,v) => s+v[i],0)));
  const [x,y,z] = centre, west = unit([y,-x,0]), north = unit([-x*z,-y*z,1-z*z]);
  const project = v => [dot(v,west)/dot(v,centre), -dot(v,north)/dot(v,centre)];
  const positions = rays.map(project);
  const max = i => Math.max(.004, ...positions.map(p => Math.abs(p[i])));
  const scale = Math.min(w*.30/max(0), h*.27/max(1), h*22);
  return {positions: positions.map(([u,v],i) => ({
    name:targets[i].name, x:w/2+u*scale, y:h/2+v*scale,
  })), scale, west, north};
}

function axisPositions(e, t, w, h) {
  const phase = e.kind === "phase", outside = e.bodies[2];
  const inner = phase || outside === "Venus" || outside === "Mercury";
  const origin = phase ? "Earth" : "Sun", reference = phase ? "Sun" : "Earth";
  const mover = phase ? "Moon" : outside;
  const offset = separation(e,t)*Math.PI/180;
  const left = w*.16, right = w*.84;
  const x0 = e.opposite ? w*.5 : left, d = (right-left)/2;
  const length = e.opposite ? -d : inner ? d : 2*d;
  return {positions:[
    {name:reference, x:!e.opposite && !inner ? w*.5 : right, y:h*.5},
    {name:origin, x:x0, y:h*.5},
    {name:mover, x:x0+length*Math.cos(offset), y:h*.5-length*Math.sin(offset)},
  ]};
}

function texture(name, refresh) {
  if (!textures.has(name)) {
    const img = new Image();
    textures.set(name,null);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img,0,0,512,256);
      textures.set(name,ctx.getImageData(0,0,512,256).data);
      refresh();
    };
    img.src = "./assets/textures/"+(name==="Moon" ? "" : "thumbs/")+name.toLowerCase()+".webp";
  }
  return textures.get(name);
}

// Orthographic sampling of the local equirectangular maps. The phase of the
// Moon follows the projected solar direction. Orientation of maps is illustrative.
function sphere(c, name, r, light, refresh) {
  const map = texture(name,refresh);
  c.fillStyle = name === "Sun" ? "#ffe8b4" : "#a7b9d1";
  c.beginPath(); c.arc(0,0,r,0,tau); c.fill();
  if (!map) return;
  const size = Math.ceil(r*4), canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"), pixels = ctx.createImageData(size,size);
  for (let i=0; i<size*size; i++) {
    const x = 2*((i%size+.5)/size)-1, y = 2*((Math.floor(i/size)+.5)/size)-1;
    const zz = 1-x*x-y*y;
    if (zz <= 0) continue;
    const z = Math.sqrt(zz), u = Math.floor(256+512*Math.atan2(x,z)/tau);
    const v = Math.floor(128+512*Math.asin(y)/tau);
    const incidence = light[0]*x + light[1]*y + light[2]*z;
    const factor = name === "Sun" ? 1.4 : (.15 + 1.02*Math.pow(Math.max(0,incidence),.45))*(.65+.35*z);
    for (let k=0;k<3;k++) pixels.data[4*i+k] = map[(v*512+u)*4+k]*factor;
    pixels.data[4*i+3] = 255;
  }
  ctx.putImageData(pixels,0,0);
  c.drawImage(canvas,-r,-r,2*r,2*r);
}

function symbol(c,p,r,light,refresh) {
  const star = stars.includes(p.name), sun = p.name === "Sun";
  const tint = sun || ["Antares","Aldebaran"].includes(p.name) ? "255,179,99" : "169,208,255";
  c.save();
  c.translate(p.x,p.y);
  const glow = c.createRadialGradient(0,0,0,0,0,r*2.6);
  glow.addColorStop(0,"rgba("+tint+","+(star || sun ? .85 : .24)+")");
  glow.addColorStop(.5,"rgba("+tint+","+(star || sun ? .2 : .055)+")");
  glow.addColorStop(1,"rgba("+tint+",0)");
  c.fillStyle=glow; c.fillRect(-3*r,-3*r,6*r,6*r);
  if (star) {
    c.fillStyle="#fff";
    for(let j=0;j<4;j++) {
      c.beginPath(); c.moveTo(0,r*1.8); c.lineTo(-1.6,0); c.lineTo(1.6,0); c.fill();
      c.rotate(Math.PI/2);
    }
    c.beginPath(); c.arc(0,0,4,0,tau); c.fill();
  } else {
    sphere(c,p.name,r,light,refresh);
    if (p.name === "Saturn") {
      c.lineWidth = .22*r; c.strokeStyle="#e9d3aaa8";
      c.beginPath(); c.ellipse(0,0,r*1.85,.35*r,-.3,0,tau); c.stroke();
    }
  }
  c.restore();
}

export function draw(canvas,e,t,sky,refresh) {
  const w=canvas.clientWidth, h=canvas.clientHeight, ratio=Math.min(2, devicePixelRatio);
  if (!w || !h) return;
  canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio);
  const c = canvas.getContext("2d");
  c.scale(ratio,ratio);
  const space = physical(e);
  const {positions,scale,west,north} = space ? axisPositions(e,t,w,h) : skyPositions(sky.targets,w,h);
  c.strokeStyle="#a5beef25";
  for (const radius of [.29,.59, .94, 1.4]) {
    c.beginPath(); c.arc(w/2,h/2,radius*h,0,tau); c.stroke();
  }
  c.beginPath(); c.moveTo(0,h/2); c.lineTo(w,h/2); c.moveTo(w/2,0); c.lineTo(w/2,h); c.stroke();
  c.strokeStyle = "#ffdaa790";
  c.setLineDash([4,5]);
  c.beginPath();
  for (const p of positions) c.lineTo(p.x,p.y);
  if (!space && positions.length===3) c.closePath();
  c.stroke(); c.setLineDash([]);
  c.font = "11px Atlas Sans, sans-serif"; c.fillStyle="#b8cde4";
  if (!space) {
    c.textAlign="center";
    c.fillText("N",w/2,14); c.fillText("E",16,h/2-7);
    const degrees = [15,10,5,2,1,.5,.2,.1].find(d => Math.tan(d*Math.PI/180)*scale < w*.15);
    const x = w-20, y=h-19, len = Math.tan(degrees*Math.PI/180)*scale;
    c.strokeStyle = "#b8cde4ac";
    c.beginPath(); c.moveTo(x-len,y-4); c.lineTo(x-len,y); c.lineTo(x,y); c.lineTo(x,y-4); c.stroke();
    c.fillText(degrees+"°",x-len/2,y-9);
  }
  const boxes = [];
  const isNear = p => Math.min(...positions.filter(q=>q!==p).map(q=>Math.hypot(q.x-p.x,q.y-p.y)));
  for (const p of positions) {
    const r = Math.max(4, Math.min(isNear(p)*.36, h*(space ? .14 : .175), w*(space ? .085 : .115)));
    p.radius = stars.includes(p.name) ? 15 : p.name==="Moon" && space ? r*.53 : r;
    let light = [-.53,-.26,.78];
    if (p.name==="Moon" && !space) {
      const s = vec(GeoVector("Sun",new Date(t),true));
      light = [dot(s,west), -dot(s,north), -dot(s,vec(sky.targets[0].v))];
    }
    symbol(c,p,p.radius,light,refresh);
  }
  c.textAlign="center"; c.textBaseline="middle";
  c.font="500 13px Atlas Sans, sans-serif";
  for (const p of positions) {
    const width = c.measureText(p.name).width+16;
    const x = Math.min(w-width/2-4,Math.max(width/2+4,p.x));
    const options=[1,-1].flatMap(sign => [0,24,48,72,96].map(d => p.y+sign*(p.radius+20+d)));
    const y=options.find(y=>y>14 && y<h-12 &&
      !boxes.some(q=>Math.abs(q.x-x)<(q.width+width)/2 && Math.abs(q.y-y)<23) &&
      !positions.some(q=>Math.abs(q.x-x)<width/2+q.radius && Math.abs(q.y-y)<q.radius+10));
    if (y==null) continue;
    boxes.push({x,y,width});
    c.shadowBlur=6; c.shadowColor="#000";
    c.fillStyle="#fff5e8"; c.fillText(p.name,x,y); c.shadowBlur=0;
  }
}
