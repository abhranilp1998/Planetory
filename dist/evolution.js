// Schröder & Smith (2008), Table 1. Age (Gyr), luminosity (solar),
// effective temperature (K), radius and mass (solar). Rounded stages can
// share an age. Never interpolate these as if sampled at regular times.
export const track = [
  ["Main sequence begins",0,0.7,5596,0.89,1],
  ["Sun today",4.58,1,5774,1,1],
  ["Hottest main sequence",7.13,1.26,5820,1.11,1],
  ["Main sequence ends",10,1.84,5751,1.37,1],
  ["Red giant tip",12.17,2730,2602,256,0.668],
  ["Core helium burning",12.17,53.7,4667,11.2,0.668],
  ["Asymptotic giant tip",12.30,2090,3200,149,0.546],
  ["Thermal pulse",12.30,4170,3467,179,0.544]
];
const x = t=>365+(6100-t)*0.082;
const y = l=>340-70*Math.log10(l);
function diagram(ctx,selected) {
  ctx.font = "22px Atlas Sans, sans-serif";
  ctx.fillStyle = "#c0ccdc";
  ctx.fillText("Solar luminosity",365,40);
  for(const value of [1,10,100,1000]) {
    ctx.fillStyle = "#283344";
    ctx.fillRect(360,y(value),320,1);
    ctx.fillStyle = "#c0ccdc";
    ctx.textAlign = "right";
    ctx.fillText(value,347,y(value)+7);
  }
  ctx.textAlign = "left";
  ctx.fillText("6000 K",360,397);
  ctx.fillText("2500 K",598,397);
  ctx.strokeStyle = "#bbc7db";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [,,l,t] of track) ctx.lineTo(x(t),y(l));
  ctx.stroke();
  for (const [,,l,t] of track) {
    ctx.fillStyle="#9ca9ba";
    ctx.beginPath();ctx.arc(x(t),y(l),5,0,Math.PI*2);ctx.fill();
  }
  const [,,l,t] = selected;
  ctx.fillStyle = "#ffcf94";
  ctx.shadowBlur=16;
  ctx.shadowColor=ctx.fillStyle;
  ctx.beginPath();ctx.arc(x(t),y(l),10,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;
}
function star(ctx,t,r) {
  const size = 29+Math.log10(r)*40;
  const green = Math.round(95+(t-2500)*0.041);
  const color = "255,"+green+","+Math.round(green*0.72);
  const glow = ctx.createRadialGradient(137,220,size*0.4,137,220,size*1.6);
  glow.addColorStop(0,"#fff2bb");
  glow.addColorStop(0.58,"rgb("+color+")");
  glow.addColorStop(0.59,"rgba("+color+",0.55)");
  glow.addColorStop(1,"rgba("+color+",0)");
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,330,440);
  ctx.fillStyle="#ffda99";
  ctx.font="24px Atlas Sans, sans-serif";
  ctx.fillText(t+" K",22,40);
  ctx.fillText(r+"× radius",22,397);
}
export function create() {
  let elapsed = 0;
  return {
    description:"Drag through eight stages from one solar model. The plot runs from hot to cool, with luminosity on a log scale. Disk sizes are compressed. Equal rounded ages can hide very short phases.",
    source:["Schröder & Smith · Table 1","https://arxiv.org/pdf/0801.4031#page=3"],
    controls:[{name:"Stage",min:0,max:7,value:1,format:i=>(i+1)+" of 8"}],
    presets:[["Today",{0:1}],["Red giant",{0:4}]],
    advance(values,dt) {
      if(values[0]===7) {values[0]=0;elapsed=0;}
      elapsed += dt;
      if(elapsed>2) {values[0]++;elapsed=0;}
      return values[0]<7;
    },
    draw(ctx,index) {
      const entry=track[index];
      const [name,age,l,t,r,m] = entry;
      star(ctx,t,r);
      diagram(ctx,entry);
      return name+" · "+age.toFixed(2)+" billion years. "+l+"× today’s luminosity, "+m+"× today’s mass.";
    }
  };
}
