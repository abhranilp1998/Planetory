// Keep diagram motion independent of both the real countdown and the ephemeris.
import { draw } from "./align-plot.js";
import { icon } from "./icons.js";
import { direction } from "./horizon.js";

const $ = id => document.getElementById(id);
const clamp = (value, low, high) => Math.min(high,Math.max(low,value));
const defaults = {x:0,y:0,zoom:1,selected:null,hover:null};
const steps = [0.6,0.8,1,1.5,2,3,4,5];

export function alignmentView(seek) {
  const canvas = $("plot"), dialog = $("plot-dialog"), tools = $("plot-targets");
  const view = {...defaults};
  const pointers = new Map();
  let positions = [], event, sky, time, renderId, animationId, tap, playing = false;
  const control = (id, glyph, text) => {
    const b = $(id);
    b.innerHTML = icon(glyph);
    b.title = text;
    b.setAttribute("aria-label",text);
  };
  function render() {
    renderId = null;
    if (!event || !sky) return;
    positions = draw(canvas,event,time,sky,invalidate,view);
    canvas.dataset.panX = view.x;
    canvas.dataset.panY = view.y;
    $("plot-zoom").textContent = Number(view.zoom.toFixed(2))+"×";
    $("plot-in").disabled = view.zoom >= steps.at(-1);
    $("plot-out").disabled = view.zoom <= steps[0];
    const name = view.selected || view.hover;
    const target = sky.targets.find(p=>p.name===name);
    let info = "Tap a body · Drag to pan · Pinch or scroll to zoom";
    if (target) {
      info = name+" · "+(target.altitude<0 ? Math.abs(target.altitude).toFixed(1)+"° below horizon" : direction(target));
      if (sky.targets.length>1) info += " · "+sky.gap.toFixed(2)+"° "+(sky.targets.length>2 ? "widest pair" : "apart");
    } else if (name==="Sun") info = "Sun · Geometry only. Never look directly at the Sun.";
    else if (name==="Earth") info = "Earth · Your observing planet";
    $("inspect").textContent = info;
    for (const b of tools.children) b.setAttribute("aria-pressed",String(b.textContent===view.selected));
    canvas.classList.toggle("pointing",!!view.hover);
  }
  function invalidate() {
    if (renderId == null) renderId = requestAnimationFrame(render);
  }
  function pause() {
    if (!playing) return;
    playing=false;
    cancelAnimationFrame(animationId);
    control("plot-play","play","Play simulation");
  }
  function play() {
    if (playing) return pause();
    const start = time>=event.end ? event.start : time;
    const then = performance.now();
    playing = true;
    control("plot-play","pause","Pause simulation");
    // An entire pass takes 24 real seconds. Sample simulated instants from
    // elapsed time so lower frame rates do not alter the playback speed.
    let last = -Infinity;
    function frame(t) {
      if (!playing) return;
      if (t-last>=40) {
        last=t;
        const next = Math.min(event.end,start+Math.max(0,t-then)*(event.end-event.start)/24000);
        seek(Math.round(next));
        if (next>=event.end) return pause();
      }
      animationId=requestAnimationFrame(frame);
    }
    animationId=requestAnimationFrame(frame);
  }
  function reset() {
    Object.assign(view,defaults);
    pointers.clear();
    canvas.classList.remove("dragging");
    tap=null;
    invalidate();
  }
  function pan(x,y) {
    const limit = .34*view.zoom+.22;
    view.x=clamp(x,-canvas.clientWidth*limit,canvas.clientWidth*limit);
    view.y=clamp(y,-canvas.clientHeight*limit,canvas.clientHeight*limit);
    invalidate();
  }
  function zoom(value, x=0, y=0) {
    const next=clamp(value,steps[0],steps.at(-1)), ratio=next/view.zoom;
    view.zoom=next;
    pan(x+(view.x-x)*ratio,y+(view.y-y)*ratio);
  }
  function step(inward) {
    const point = positions.find(p=>p.name===view.selected);
    const next = inward ? steps.find(k=>k>view.zoom+.001) : steps.findLast(k=>k<view.zoom-.001);
    if (!next) return;
    if (point && inward) {
      // Centre the selected object before magnifying, even at a field edge.
      const dx=point.x-canvas.clientWidth/2,dy=point.y-canvas.clientHeight/2;
      const ratio=next/view.zoom;
      view.zoom=next;
      pan((view.x-dx)*ratio,(view.y-dy)*ratio);
    } else zoom(next);
  }
  function pick(name) {
    view.selected = name===view.selected ? null : name;
    view.hover=null;
    const p = positions.find(p=>p.name===view.selected);
    if (p && (p.x<p.radius || p.x>canvas.clientWidth-p.radius || p.y<p.radius || p.y>canvas.clientHeight-p.radius))
      pan(view.x+canvas.clientWidth/2-p.x,view.y+canvas.clientHeight/2-p.y);
    invalidate();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return {x:e.clientX-r.left,y:e.clientY-r.top};
  }
  function hit({x,y}) {
    const label = positions.find(({label:l}) => l && Math.abs(x-l.x)<l.width/2 && Math.abs(y-l.y)<12);
    if (label) return label.name;
    const distance = p => Math.hypot(x-p.x,y-p.y);
    return positions.filter(p=>distance(p)<=Math.max(p.radius+6,22)).sort((a,b)=>distance(a)-distance(b))[0]?.name ?? null;
  }
  const midpoint = (p,q) => ({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const length = (p,q) => Math.max(1,Math.hypot(p.x-q.x,p.y-q.y));
  canvas.onpointerdown = e => {
    if (e.button!==0 || pointers.size>=2) return;
    canvas.setPointerCapture(e.pointerId);
    const p=point(e);
    tap=pointers.size ? null : p;
    pointers.set(e.pointerId,p);
    canvas.classList.add("dragging");
  };
  canvas.onpointermove = e => {
    const p=point(e), old=pointers.get(e.pointerId);
    if (!old) {
      if (e.pointerType!=="mouse" || pointers.size) return;
      const name=hit(p);
      if (view.hover!==name) {view.hover=name; invalidate();}
      return;
    }
    if (tap && length(p,tap)<5) return;
    tap=null;
    view.hover=null;
    pointers.set(e.pointerId,p);
    if (pointers.size===2) {
      const other=[...pointers.values()].find(v=>v!==p);
      const from=midpoint(old,other), to=midpoint(p,other);
      zoom(view.zoom*length(p,other)/length(old,other),from.x-canvas.clientWidth/2,from.y-canvas.clientHeight/2);
      pan(view.x+to.x-from.x,view.y+to.y-from.y);
    } else pan(view.x+p.x-old.x,view.y+p.y-old.y);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (tap && e.type==="pointerup" && length(point(e),tap)<5) pick(hit(tap));
    tap=null;
    if (!pointers.size) canvas.classList.remove("dragging");
  };
  canvas.onpointerleave = ()=>{view.hover=null;invalidate();};
  canvas.addEventListener("wheel",e=>{
    if (e.metaKey || (e.ctrlKey && e.deltaMode!==0)) return;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    const next=clamp(view.zoom*Math.exp(-delta*.0025),steps[0],steps.at(-1));
    if (next===view.zoom) return;
    e.preventDefault();
    const p=point(e);
    zoom(next,p.x-canvas.clientWidth/2,p.y-canvas.clientHeight/2);
  },{passive:false});
  canvas.onkeydown = e=>{
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    const keys={
      ArrowLeft:()=>pan(view.x-28,view.y),ArrowRight:()=>pan(view.x+28,view.y),
      ArrowDown:()=>pan(view.x,view.y+28),ArrowUp:()=>pan(view.x,view.y-28),
      "+":()=>step(true),"=":()=>step(true),"-":()=>step(false),Home:reset," ":play,
    };
    if (Object.hasOwn(keys,e.key)) {e.preventDefault();keys[e.key]();}
  };
  $("plot-in").onclick=()=>step(true);
  $("plot-out").onclick=()=>step(false);
  $("plot-reset").onclick=reset;
  $("plot-play").onclick=play;
  $("plot-expand").onclick=()=>{
    if (dialog.open) return dialog.close();
    dialog.append($("event"));
    control("plot-expand","collapse","Exit expanded view");
    dialog.showModal();
    $("plot-expand").focus({preventScroll:true});
  };
  dialog.onclose=()=>{
    $("return").before($("event"));
    control("plot-expand","expand","Expand view");
    $("plot-expand").focus({preventScroll:true});
  };
  document.addEventListener("visibilitychange",()=>{if (document.hidden) pause();});
  window.addEventListener("pagehide",pause);
  new ResizeObserver(invalidate).observe(canvas);
  return {
    pause,
    get selected() { return view.selected; },
    select(e) {
      pause();
      if (event===e) return;
      reset();
      event=e; sky=null; positions=[];
      tools.replaceChildren();
      if (!event) { if (dialog.open) dialog.close(); return; }
      for (const name of e.bodies) {
        const b=document.createElement("button");
        b.type="button";
        b.textContent=name;
        b.onclick=()=>pick(name);
        tools.append(b);
      }
    },
    update(t,local) { time=t; sky=local; invalidate(); },
  };
}
