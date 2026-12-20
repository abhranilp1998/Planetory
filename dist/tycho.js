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
export function create() {
  const draw = relief();
  return {
    description:"Drag to rotate the 115 km tile. NASA’s LOLA grid is sampled about every 900 m near 43.30° S, 11.22° W. Heights use a 1,737.4 km lunar radius. Lighting, color and vertical exaggeration are illustrative.",
    source:["NASA LRO · LOLA elevation grid","https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.LBL"],
    controls:[
      {name:"Rotation",min:-180,max:180,value:-25,format:v=>v+"°"},
      {name:"Vertical scale",min:1,max:6,value:3,format:v=>v+"×"}
    ],
    presets:[["True scale",{1:1}]],
    draw(ctx,angle,factor) {
      draw(ctx,angle,factor);
      return "Tycho crater · "+low+" to +"+high+" m relative to the lunar reference sphere.";
    }
  };
}
