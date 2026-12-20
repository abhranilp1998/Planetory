// Distant observer in vacuum, impact coordinates in GM/c². Perlick &
// Tsupko (2022), Eqs. 57–58. Compute the upper branch and reflect it.
export function silhouette(spin, inclination) {
  const a = spin;
  if (!(a>=0 && a<1 && inclination>=1 && inclination<=90)) throw RangeError("Outside shadow model");
  if (!a) return Array.from({length:257},(_,i)=>{
    const t = Math.PI*i/256;
    return [-Math.sqrt(27)*Math.cos(t),Math.sqrt(27)*Math.sin(t)];
  });
  const angle = inclination*Math.PI/180;
  const s = Math.sin(angle), c = Math.cos(angle);
  function ray(r) {
    const xi = (r*r*(r-3)+a*a*(r+1))/(a*(1-r));
    const eta = r**3*(4*a*a-r*(r-3)**2)/(a*(1-r))**2;
    return [-xi/s,eta+a*a*c*c-(xi*c/s)**2];
  }
  const orbit = x=>2*(1+Math.cos(2/3*Math.acos(x)));
  const inner = orbit(-a), outer = orbit(a);
  // xi = 0 is inside both roots, even close to the polar axis.
  let lo = inner, hi = outer;
  for(let i=0;i<48;i++) {
    const mid=(lo+hi)/2;
    if (ray(mid)[0]<0) lo=mid;
    else hi=mid;
  }
  function edge(bound) {
    let inside=(lo+hi)/2;
    for(let i=0;i<48;i++) {
      const r=(inside+bound)/2;
      if(ray(r)[1]>=0) inside=r;
      else bound=r;
    }
    return inside;
  }
  const left=edge(inner), right=edge(outer);
  return Array.from({length:257},(_,i)=>{
    const t = (1-Math.cos(Math.PI*i/256))/2;
    const [x,y2]=ray(left+(right-left)*t);
    return [x, i===0 || i===256 ? 0 : Math.sqrt(Math.max(0,y2))];
  });
}
export function create() {
  return {
    description:"Drag to change spin. The gold outline is a Kerr shadow seen from far away in vacuum. Dashes mark zero spin. Width uses GM/c². The glow is illustrative. No measured spin is assumed.",
    source:["Perlick & Tsupko · Equations 57–58","https://arxiv.org/pdf/2105.07101#page=18"],
    controls:[
      {name:"Spin",min:0,max:998,value:950,step:1,format:v=>(v/1000).toFixed(3)},
      {name:"View from axis",min:1,max:90,value:80,format:v=>v+"°"}
    ],
    presets:[["Zero spin",{0:0}],["Edge-on",{0:998,1:90}],["Near pole",{1:1}]],
    draw(ctx,spin,angle) {
      const points=silhouette(spin/1000,angle);
      const left=points[0][0], right=points.at(-1)[0];
      const scale=36;
      ctx.translate(328,220);
      ctx.fillStyle="#142236";
      for(let i=-10;i<=10;i++) {
        ctx.fillRect(i*scale,-220,1,440);
        ctx.fillRect(-328,i*scale,720,1);
      }
      ctx.beginPath();
      for(const [x,y] of points) ctx.lineTo(scale*x,-scale*y);
      for(let i=points.length-1;i>=0;i--) ctx.lineTo(scale*points[i][0],scale*points[i][1]);
      ctx.closePath();
      ctx.strokeStyle="#ff9039";
      ctx.shadowColor="#f89246";
      ctx.shadowBlur=30;
      ctx.lineWidth=10;
      ctx.stroke();
      ctx.shadowBlur=0;
      ctx.fillStyle="#010208";
      ctx.fill();
      ctx.strokeStyle="#ffe5ab";
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle="#bdd5f4";
      ctx.lineWidth=2;
      ctx.setLineDash([7,8]);
      ctx.arc(0,0,scale*Math.sqrt(27),0,2*Math.PI);
      ctx.stroke();
      ctx.fillStyle="#bed0e3";
      ctx.fillRect(-8,-1,16,2);
      ctx.fillRect(-1,-8,2,16);
      return "Shadow width "+(right-left).toFixed(2)+" GM/c² · Horizontal offset "+((right+left)/2).toFixed(2)+" GM/c².";
    }
  };
}
