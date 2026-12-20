import data from "./tycho-data.js";

const bytes = new DataView(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
export const heights = Float32Array.from({length:129*129},(_,i)=>bytes.getInt16(2*i,true)/2);
const rad = Math.PI / 180;
const low = Math.round(Math.min(...heights)), high = Math.round(Math.max(...heights));

// Heights and slope light are interpolated at the same positions in the
// tile. Each screen column is traversed from front to back to hide far slopes.
function sample(grid,x,y) {
  const col = x|0, row = y|0, i = row*129+col, u = x-col, v = y-row;
  return (1-v)*(grid[i]*(1-u)+grid[i+1]*u) + v*(grid[i+129]*(1-u)+grid[i+130]*u);
}
function relief() {
  const shade = heights.map((h,i)=>{
    const x = i%129, y = Math.floor(i/129);
    const dx = (heights[x===128?i:i+1]-heights[x===0?i:i-1])/1800;
    const dy = (heights[y===128?i:i+129]-heights[y===0?i:i-129])/1800;
    const light = (0.31+0.85*dx+0.43*dy)/Math.hypot(1,dx,dy);
    return 24+220*Math.max(0,Math.min(1,light))**0.7;
  });
  const layer = document.createElement("canvas");
  layer.width = 600;
  layer.height = 360;
  const ctx = layer.getContext("2d");
  const image = ctx.createImageData(600,360);
  const pixels = image.data;
  return (target,angle,factor,tilt=0.53,scale=3.1)=>{
    const c = Math.cos(angle*rad), s = Math.sin(angle*rad);
    const elevation = Math.sqrt(1-tilt*tilt)*factor/900;
    pixels.fill(0);
    for (let u=0;u<600;u++) {
      let last=360;
      const a = (u-300)/scale;
      for(let b=91;b>=-91;b-=0.3) {
        const x = 64+a*c+b*s, y = 64+b*c-a*s;
        if(x<0 || x>=128 || y<0 || y>=128) continue;
        const h = sample(heights,x,y);
        const v = Math.max(0,Math.round(180+scale*(b*tilt-h*elevation)));
        if(v>=last) continue;
        const l = sample(shade,x,y);
        const warm = (h-low)/(high-low);
        if(last===360) last = Math.min(360,v+22);
        while(last>v) {
          const i = (--last*600+u)*4;
          const edge = last>v+4 ? 0.36 : 1;
          pixels[i] = l*(0.86+warm*0.26)*edge;
          pixels[i+1] = l*edge;
          pixels[i+2] = l*(1.14-warm*0.26)*edge;
          pixels[i+3] = 255;
        }
      }
    }
    ctx.putImageData(image,0,0);
    target.drawImage(layer,0,0,720,440);
  };
}
// Orthographic projection centered on Tycho. The packaged lunar albedo
// texture has the prime meridian in the middle, with north at the top.
async function globe() {
  const map = new Image();
  map.src = new URL("./assets/textures/moon.webp",import.meta.url);
  await map.decode();
  const layer = document.createElement("canvas");
  layer.width = map.width;
  layer.height = map.height;
  const ctx = layer.getContext("2d");
  ctx.drawImage(map,0,0);
  const texture = ctx.getImageData(0,0,map.width,map.height).data;
  layer.width = layer.height = 960;
  const disk = ctx.createImageData(960,960);
  const c = Math.cos(-43.3*rad), s = Math.sin(-43.3*rad);
  for(let i=0;i<960*960;i++) {
    const x = (i%960-479.5)/480, y = (479.5-(i/960|0))/480;
    const z2 = 1-x*x-y*y;
    if (z2<0) continue;
    const z = Math.sqrt(z2);
    const lon = -11.22*rad+Math.atan2(x,z*c-y*s);
    const lat = Math.asin(z*s+y*c);
    const u = Math.floor((lon/(2*Math.PI)+1.5)%1*map.width);
    const v = Math.floor((0.5-lat/Math.PI)*map.height);
    const light = 0.25+Math.max(0,z*0.9-x*0.36+y*0.37);
    for(let j=0;j<3;j++) disk.data[i*4+j]=texture[(v*map.width+u)*4+j]*light;
    disk.data[4*i+3]=255;
  }
  ctx.putImageData(disk,0,0);
  return layer;
}

export async function create(start) {
  const draw = relief();
  const moon = await globe().catch(()=>null);
  return {
    description:(moon ? "Pinch to travel between the Moon and Tycho, or use Approach. " : "Globe texture unavailable. ") +
      "Drag to rotate. NASA’s LOLA grid is sampled about every 900 m near 43.30° S, 11.22° W. Lighting and vertical exaggeration are illustrative.",
    source:["NASA LRO · LOLA elevation grid","https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.LBL"],
    controls:[
      {name:"Rotation",min:-180,max:180,value:start==="moon"?0:-25,format:v=>Math.round(v)+"°"},
      {name:"Vertical scale",min:1,max:6,value:3,format:v=>Math.round(v)+"×"},
      ...(moon ? [{name:"Approach",min:0,max:100,value:start==="moon"?0:100,
        format:v=>v===0?"Globe":v===100?"Relief":Math.round(v)+"%"}] : [])
    ],
    pinch:moon?2:null, smooth:true,
    presets:[...(moon?[["Globe",{2:0}],["Crater",{2:100}]]:[]),["True scale",{1:1}]],
    draw(ctx,angle,factor,progress=100) {
      const t = Math.max(0,(progress-76)/24);
      if (progress<100) {
        const r = 198*Math.pow(34,Math.min(1,progress/80));
        ctx.save();
        ctx.translate(360,220);
        ctx.rotate(angle*rad);
        ctx.globalAlpha = 1-t;
        ctx.drawImage(moon,-r,-r,r*2,r*2);
        ctx.strokeStyle = "#ffda9d";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0,0,Math.max(13,r*42.65/1737.4),0,Math.PI*2);
        ctx.stroke();
        ctx.restore();
      }
      if (t>0) {
        ctx.globalAlpha = t;
        draw(ctx,angle,factor,1-0.47*t);
      }
      return progress<76 ? "Tycho · 43.30° S, 11.22° W. The ring marks the crater on the lunar near side." :
        "Tycho · 115 km across this view. "+low+" to +"+high+" m relative to a 1,737.4 km sphere.";
    }
  };
}
