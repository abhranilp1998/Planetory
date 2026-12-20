// A homogeneous spherical shell. All distances in km. Extinction here
// means scattering out of a beam. No aerosols, absorption or multiple scattering.
const earth = 6371, depth = 8, outer = earth+depth, rad = Math.PI/180;
const wavelengths = [650,550,450];
function path(r,cos) {
  const along = r*cos;
  return Math.sqrt(along*along + (outer-r)*(outer+r))-along;
}
function coefficients(amount) {
  return wavelengths.map(nm=>amount*0.1*(550/nm)**4/depth);
}
export function transmission(elevation,amount) {
  const distance = path(earth,Math.sin(elevation*rad));
  return coefficients(amount).map(k=>Math.exp(-distance*k));
}

// Integrate sunlight scattered once along lines of sight in the solar
// vertical plane. Display tone and the angular size of the Sun are illustrative.
function sky(view,sun,k) {
  const c = Math.cos(view), s = Math.sin(view);
  const step = path(earth,s)/32;
  const phase = 0.75*(1+Math.cos(view-sun)**2);
  const light = [0,0,0];
  for(let i=0;i<32;i++) {
    const d = step*(i+0.5), x = d*c, y = earth+d*s;
    const r = Math.hypot(x,y);
    const sunlight = path(r,(x*Math.cos(sun)+y*Math.sin(sun))/r);
    for(let j=0;j<3;j++)
      light[j] += k[j]*step*phase*Math.exp(-k[j]*(d+sunlight));
  }
  return light;
}
function rgb(values) {
  return "rgb("+values.map(v=>Math.round(255*Math.min(1,v)**0.62)).join(",")+")";
}
export function create() {
  return {
    description:"Drag to raise the Sun. The bars show the direct light left at each wavelength. This single-scattering model uses an 8 km uniform shell with illustrative density and color. Clouds and aerosols are omitted.",
    source:["Rayleigh scattering · NASA GISS","https://www.giss.nasa.gov/edu/icp/research/ppa/1997/reyes/"],
    controls:[
      {name:"Sun elevation",min:0,max:90,value:4,format:v=>v+"°"},
      {name:"Air column",min:0,max:200,value:100,step:5,format:v=>(v/100).toFixed(2)+"×"}
    ],
    presets:[["Horizon",{0:0}],["Overhead",{0:90}],["Vacuum",{1:0}]],
    draw(ctx,elevation,air) {
      const sunlight = transmission(elevation,air/100), k = coefficients(air/100);
      const gradient = ctx.createLinearGradient(0,0,0,312);
      for(let i=0;i<=96;i++) {
        const light = sky((1-i/96)*Math.PI/2,elevation*rad,k);
        gradient.addColorStop(i/96,rgb(light.map(x=>x*1.7)));
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,720,312);
      const y = 312-elevation/90*288;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0,0,720,312);
      ctx.clip();
      ctx.fillStyle = rgb(sunlight.map(v=>v*2));
      ctx.shadowBlur = 38;
      ctx.shadowColor = ctx.fillStyle;
      ctx.beginPath();
      ctx.arc(360,y,21,0,2*Math.PI);
      ctx.fill();
      ctx.restore();
      ctx.font="23px Atlas Sans, sans-serif";
      for(let i=0;i<3;i++) {
        const y=331+i*37;
        ctx.fillStyle="#293141";
        ctx.fillRect(134,y,470,14);
        ctx.fillStyle=["#ff9f87","#95e5ab","#8bbdff"][i];
        ctx.fillText(wavelengths[i]+" nm",24,y+15);
        ctx.fillRect(134,y,470*sunlight[i],14);
        ctx.fillText(Math.round(100*sunlight[i])+"%",622,y+15);
      }
      return "Direct sunlight · "+sunlight.map((v,i)=>Math.round(100*v)+"% "+["red","green","blue"][i]).join(", ")+".";
    }
  };
}
