// Restricted encounter. G = 1, two unit masses plus massless tracers.
// Each disk starts in prograde circular motion around its softened core.
const soft2 = 0.15**2;
const dt = 0.01;
function gravity(x,y) {
  const r2 = soft2+x*x+y*y;
  return 1/(r2*Math.sqrt(r2));
}
export async function encounter(count=1200,signal) {
  // p sets the initial angular momentum of a nominal parabolic orbit.
  const p=1.4, r=6, cos=2*p/r-1, sin=-Math.sqrt(1-cos*cos);
  const pos=new Float64Array(4+count*4);
  const vel=new Float64Array(pos.length);
  const acc=new Float64Array(pos.length);
  for(let core=0;core<=2;core+=2) {
    const sign=core-1;
    pos[core]=sign*r*cos/2;
    pos[core+1]=sign*r*sin/2;
    vel[core]=-sign*sin/(2*Math.sqrt(p));
    vel[core+1]=sign*(1+cos)/(2*Math.sqrt(p));
    for(let i=0;i<count;i++) {
      const j=4+i*4+core;
      // Deterministic angular jitter avoids artificial rows of stars.
      const azimuth=2.39996323*i+0.35*Math.sin(i*73.734+core*9.8);
      const radius=0.08+1.12*Math.pow(i/count,0.93);
      const x=radius*Math.cos(azimuth), y=radius*Math.sin(azimuth);
      const omega=Math.sqrt(gravity(x,y));
      pos[j]=pos[core]+x;
      pos[j+1]=pos[core+1]+y;
      vel[j]=vel[core]-y*omega;
      vel[j+1]=vel[core+1]+x*omega;
    }
  }
  function forces() {
    for(let i=0;i<pos.length;i+=2) {
      const x=pos[0]-pos[i],y=pos[1]-pos[i+1];
      const u=pos[2]-pos[i],v=pos[3]-pos[i+1];
      const a=gravity(x,y),b=gravity(u,v);
      acc[i]=x*a+u*b;
      acc[i+1]=y*a+v*b;
    }
  }
  const frames=[];
  let closest=0, minimum=Infinity;
  forces();
  for(let f=0;f<=360;f++) {
    if(f && f%40===0 && signal) {
      await new Promise(resolve=>setTimeout(resolve,0));
      signal.throwIfAborted();
    }
    frames.push(Float32Array.from(pos));
    const distance=Math.hypot(pos[0]-pos[2],pos[1]-pos[3]);
    if (distance<minimum) {minimum=distance;closest=f;}
    // Velocity Verlet, four substeps between display samples.
    for(let k=0;k<4;k++) {
      for(let i=0;i<pos.length;i++) {
        vel[i]+=acc[i]*dt/2;
        pos[i]+=vel[i]*dt;
      }
      forces();
      for(let i=0;i<pos.length;i++) vel[i]+=acc[i]*dt/2;
    }
  }
  return {frames,closest};
}

export async function create(_,signal) {
  const {frames,closest}=await encounter(1200,signal);
  return {
    description:"Scrub through a close pass between two equal masses. Each color follows 1,200 stars from one disk. Gravity bends their paths. This simplified model omits gas, stellar self-gravity and orbital decay.",
    source:["Galactic Bridges and Tails · Toomre & Toomre","https://articles.adsabs.harvard.edu/pdf/1972ApJ...178..623T"],
    controls:[
      {name:"Encounter",min:0,max:360,value:closest,format:v=>Math.round(100*v/360)+"%"},
      {name:"Inclination",min:0,max:80,value:30,format:v=>v+"°"}
    ],
    presets:[["Start",{0:0}],["Closest",{0:closest}],["After",{0:240}]],
    advance(values,dt) {
      if(values[0]===360) values[0]=0;
      values[0]=Math.min(360,values[0]+dt*24);
      return values[0]<360;
    },
    draw(ctx,v,tilt) {
      const index=Math.round(v), frame=frames[index];
      const d=Math.hypot(frame[0]-frame[2],frame[1]-frame[3]);
      let extent=0;
      for (let i=0;i<frame.length;i+=2)
        extent=Math.max(extent,Math.abs(frame[i])*0.62,Math.abs(frame[i+1]));
      const scale=Math.min(118,209/extent);
      const sy=scale*Math.cos(tilt*Math.PI/180);
      ctx.translate(360,220);
      ctx.globalCompositeOperation="lighter";
      for(let core=0;core<=2;core+=2) {
        const tint=core?"143,193,255":"255,189,122";
        ctx.fillStyle="rgba("+tint+",0.7)";
        for(let i=4+core;i<frame.length;i+=4)
          ctx.fillRect(scale*frame[i],-sy*frame[i+1],2.2,2.2);
        const x=frame[core]*scale, y=-frame[core+1]*sy;
        const glow=ctx.createRadialGradient(x,y,0,x,y,scale);
        glow.addColorStop(0,"white");
        glow.addColorStop(0.13,"rgba("+tint+",0.55)");
        glow.addColorStop(1,"rgba("+tint+",0)");
        ctx.fillStyle=glow;
        ctx.fillRect(x-scale,y-scale,2*scale,2*scale);
      }
      return (index===closest?"Closest pass":index<closest?"Approach":"Departure")+
        " · Core separation "+d.toFixed(2)+" model units. Camera fits the full encounter.";
    }
  };
}
