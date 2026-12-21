// Keep the larger datasets and renderers out of ordinary navigation.
const experiments = {
  shadow: ["Kerr shadow", () => import("./shadow.js")],
  encounter: ["Galaxy encounter", () => import("./encounter.js")],
  evolution: ["Life of the Sun", () => import("./evolution.js")],
  scattering: ["Color of sunlight", () => import("./scattering.js")],
  tycho: ["Tycho relief", () => import("./tycho.js")],
};
const evidence = {
  shadow: "Calculated outline · Illustrative glow",
  encounter: "Gravity simulation · Illustrative starting positions",
  evolution: "Solar evolution model · Compressed disk sizes",
  scattering: "Single scattering model · Illustrative colors",
  tycho: "Measured elevation · Simulated lighting and relief scale",
};
function make(tag, text = "", cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  return el;
}
function action(text, click) {
  const el = make("button", text, "atlas-button");
  el.type = "button";
  el.onclick = click;
  return el;
}

export function experimentButton(id, label = experiments[id][0]) {
  const button = action(label, () => openExperiment(id,button));
  button.dataset.experiment = id;
  button.setAttribute("aria-haspopup","dialog");
  return button;
}

export function fieldGuide() {
  const menu = make("details","","atlas-fold atlas-experiments");
  menu.append(make("summary","Experiments"));
  for (const id of Object.keys(experiments)) menu.append(experimentButton(id));
  return menu;
}

async function openExperiment(id, trigger) {
  if (document.querySelector(".atlas-experiment[open]")) return;
  const [title,load] = experiments[id];
  const dialog = make("dialog","","atlas-dialog atlas-experiment");
  const header = make("header","","atlas-dialog-head");
  const heading = make("h2",title);
  heading.id = "experiment-title";
  dialog.setAttribute("aria-labelledby",heading.id);
  const close = action("Close",()=>dialog.close());
  header.append(heading,close);
  const body = make("div","","atlas-dialog-body");
  body.append(make("p","Preparing view…"));
  dialog.append(header,body);
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onkeydown = e => e.stopPropagation();
  document.body.append(dialog);
  const lifetime = new AbortController();
  dialog.onclose = () => {
    lifetime.abort();
    dialog.remove();
    if (trigger.isConnected) trigger.focus({preventScroll:true});
  };
  dialog.showModal();
  try {
    const module = await load();
    if (!dialog.open) return;
    const study = await module.create(trigger.dataset.start,lifetime.signal);
    if (!dialog.open) return;
    mount(body, study, lifetime.signal, evidence[id]);
  } catch (error) {
    if (!dialog.open) return;
    lifetime.abort();
    body.replaceChildren(make("p","This experiment couldn’t load. Close and reopen to retry."));
    console.warn(title,error);
  }
}

function mount(body, study, signal, evidenceLabel) {
  const caption = make("p",evidenceLabel,"experiment-evidence");
  caption.id = "experiment-evidence";
  const canvas = make("canvas");
  canvas.width = 720;
  canvas.height = 440;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-describedby",caption.id);
  canvas.setAttribute("aria-label",study.description);
  const ctx = canvas.getContext("2d");
  const readout = make("output");
  const controls = make("div","","experiment-controls");
  const actions = make("div","","experiment-actions");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const ranges = study.controls;
  const values = ranges.map(range => range.value);
  const inputs = [], labels = [];
  let frame, last, transition, playing = false;
  const play = action("Play",()=>setPlaying(!playing));
  if (study.advance) actions.append(play);
  function setPlaying(on) {
    transition = null;
    playing = on;
    play.textContent = on ? "Pause" : "Play";
    readout.setAttribute("aria-live", on ? "off" : "polite");
    last = undefined;
    request();
  }
  function request() {
    if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(render);
  }
  function render(time) {
    frame = 0;
    if (signal.aborted || document.hidden) return;
    if (playing && last !== undefined) {
      const more = study.advance(values, Math.min(0.06, (time-last)/1000));
      if (!more) setPlaying(false);
    }
    if (transition) {
      const {from,targets,start} = transition;
      const t = Math.min(1,Math.max(0,(time-start)/1100));
      for (const [i,end] of Object.entries(targets))
        values[i] = from[i]+(end-from[i])*t*t*(3-2*t);
      if (t===1) transition = null;
      else request();
    }
    last = time;
    ranges.forEach(({format}, i) => {
      const value = format ? format(values[i]) : String(values[i]);
      inputs[i].value = values[i];
      if (labels[i].textContent !== value) {
        labels[i].textContent = value;
        inputs[i].setAttribute("aria-valuetext",value);
      }
    });
    ctx.save();
    ctx.fillStyle = "#050913";
    ctx.fillRect(0,0,720,440);
    const summary = study.draw(ctx,...values);
    ctx.restore();
    if (readout.textContent !== summary) readout.textContent = summary;
    if (playing) request();
  }
  function set(i,value) {
    setPlaying(false);
    const {min,max,step=1} = ranges[i];
    values[i] = Math.max(min, Math.min(max, min + Math.round((value-min)/step)*step));
  }
  ranges.forEach(({name,min,max,step=1},i)=>{
    const field = make("label",name);
    const label = make("strong"), input = make("input");
    Object.assign(input,{type:"range",min,max,step,value:values[i]});
    input.setAttribute("aria-label",name);
    input.oninput = () => set(i,input.valueAsNumber);
    field.append(label,input);
    controls.append(field);
    inputs.push(input);
    labels.push(label);
  });
  for (const [label,valuesByIndex] of study.presets || [])
    actions.append(action(label,()=>{
      if (study.smooth && !motion.matches) {
        setPlaying(false);
        transition = {from:values.slice(),targets:valuesByIndex,start:performance.now()};
      } else Object.entries(valuesByIndex).forEach(([i,v])=>set(i,v));
    }));
  actions.append(action("Reset",()=>ranges.forEach(({value},i)=>set(i,value))));
  const ref = make("a",study.source[0]);
  Object.assign(ref,{href:study.source[1],target:"_blank",rel:"noopener noreferrer"});
  body.replaceChildren(caption,canvas,readout,controls,actions,make("p",study.description),ref);
  // One finger scrubs. A second finger can adjust scale on the lunar view.
  const fingers = new Map();
  const distance = () => {
    const [a,b] = [...fingers.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  let start,previous;
  function rebase() {
    start = values.slice();
    previous = fingers.size === 2 ? distance() : fingers.values().next().value?.x;
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0 || fingers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,e);
    rebase();
  };
  canvas.onlostpointercapture = e => { if (fingers.delete(e.pointerId)) rebase(); };
  canvas.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId,e);
    const pinch = fingers.size === 2;
    const i = pinch ? study.pinch : (study.drag ?? 0);
    if (i == null) return;
    const delta = (pinch ? distance() : e.x)-previous;
    set(i,start[i]+delta*(ranges[i].max-ranges[i].min)/canvas.clientWidth*(pinch?2:1));
  };
  signal.addEventListener("abort",()=>cancelAnimationFrame(frame));
  motion.addEventListener("change",()=>{if (motion.matches) setPlaying(false);},{signal});
  document.addEventListener("visibilitychange",()=>{
    last = undefined;
    if (!document.hidden) request();
  },{signal});
  setPlaying(!!study.autoplay && !motion.matches);
}
