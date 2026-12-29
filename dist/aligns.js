import {
  categories, configurations, planets, stars, localSky, status,
  milestone, physical, separation, DAY,
} from "./align-engine.js";
import {alignmentView} from "./align-view.js";
import {takeAlignment, openNightSky} from "./align-handoff.js";
import {cities} from "./night-guide.js";
import {validCoordinates, requestLocation} from "./device-location.js";
import {direction} from "./horizon.js";
import {applyIcons} from "./icons.js";

const $ = id => document.getElementById(id);
function element(tag, text, style) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (style) el.className = style;
  return el;
}
function button(text, action) {
  const b = element("button", text);
  b.type = "button";
  b.onclick = action;
  return b;
}
const press = (node, value) => node.setAttribute("aria-pressed", String(value));
const angle = a => a.toFixed(2)+"°";
const pad = n => String(n).padStart(2,"0");
const incoming = takeAlignment();
let place = incoming?.place ?? cities[0], events = [], active, time, worker;
let selected = [], calendar = false, day = "", searching = false, days = 120;
let now = Date.now(), anchor = now, restore = incoming;
function retainEvent() {
  if (active) restore = {bodies:active.bodies, peak:active.peak};
}
const allBodies = ["Moon", ...planets, ...stars, "Earth", "Sun"];
const formats = new Map();
const zone = () => place[3] || "UTC";
function format(t, options, locale = "en-GB") {
  const key = JSON.stringify([zone(), options, locale]);
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale, {timeZone:zone(),...options}));
  return formats.get(key).format(t);
}
const ymd = t => format(t, {year:"numeric", month:"2-digit", day:"2-digit"}, "sv-SE");
const date = t => format(t, {day:"numeric", month:"short"});
const stamp = t => format(t, {day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"}).replace(" at ",", ");
const shortTime = t => format(t, {hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"});
const utc = t => new Date(t).toISOString().slice(0,19).replace("T"," ")+" UTC";
function title(e) {
  if (e.kind === "phase") return e.opposite ? "Near full Moon" : "Near new Moon";
  return e.bodies.join(e.bodies.length===2 ? " & " : " · ");
}
function family(e) {
  if (e.kind === "phase") return "Spatial · Earth, Moon & Sun";
  if (e.kind === "axis") return "Spatial · "+(e.opposite ? "Opposite sides" : "Same side of Sun");
  return e.kind === "group" ? "Apparent · Planet group" : "Apparent · Close approach";
}

function countdown() {
  if (!active) return;
  const next = milestone(active, now);
  $("stage").textContent = next ? next[1]+" in" : "Event ended";
  const seconds = Math.ceil(((next ? next[0] : now)-(next ? now : active.end))/1000);
  const days = Math.floor(seconds/86400);
  $("timer").textContent = (days ? days+"d " : "")+pad(Math.floor(seconds/3600)%24)+":"+
    pad(Math.floor(seconds/60)%60)+":"+pad(seconds%60)+(next ? "" : " ago");
}

const diagram = alignmentView(t=>preview(t,true));
function preview(t, playing=false) {
  if (!playing) diagram.pause();
  time = Math.trunc(t);
  const e = active, sky = localSky(e,time,place), space = physical(e);
  $("slider").value = (time-e.start)/(e.end-e.start)*10000;
  $("slider").setAttribute("aria-valuetext",stamp(time)+" "+zone());
  $("where").textContent = place[0]+" · "+zone();
  $("moment").textContent = stamp(time);
  $("moment").title = utc(time);
  $("plot-stamp").textContent = date(time)+" · "+shortTime(time);
  $("distance").textContent = space ? angle(separation(e,time))+" off axis"
    : angle(sky.gap)+(sky.targets.length>2 ? " widest pair" : " apart here");
  $("directions").replaceChildren();
  const good = sky.margin >= 0 && !(e.kind==="phase" && !e.opposite);
  const reason = sky.solar > -6 ? "Sky too bright" : sky.targets.some(p=>p.altitude<10)
    ? "Target too low" : "Near the Moon’s limb";
  const state = element("strong", good ? "In viewing window" : reason,good ? "good" : "");
  $("directions").append(state);
  for (const p of sky.targets) {
    const text = p.altitude<0 ? Math.abs(p.altitude).toFixed(1)+"° below horizon" : direction(p);
    $("directions").append(element("span",p.name+" · "+text));
  }
  $("circumstances").textContent = space ?
    "Only "+e.targets[0]+" is a viewing target. Never look at the Sun or point unfiltered optics or a camera at it."
    : e.targets.some(n=>["Neptune","Uranus"].includes(n)) ? "Optical aid is usually needed for Uranus and Neptune." : "";
  $("preview").onclick = () => {
    const names = sky.targets.map(p => p.name.toLowerCase());
    diagram.pause();
    const chosen = sky.targets.find(p=>p.name===diagram.selected && p.altitude>=0);
    const focus = (chosen || sky.targets.find(p=>p.altitude>=0))?.name.toLowerCase() ?? null;
    if (!openNightSky(place,time,focus,names)) $("preview-error").hidden = false;
  };
  for (const b of $("event").querySelectorAll('button[data-instant][aria-pressed="true"]')) press(b,false);
  for (const b of $("event").querySelectorAll('button[data-instant="'+time+'"]')) press(b,true);
  diagram.update(time,sky);
}
function instant(text,t) {
  const b = button(text,()=>preview(t));
  b.dataset.instant = t;
  press(b,false);
  b.title = utc(t);
  return b;
}
function showWindows(e) {
  const box = $("windows"), windows = e.windows;
  const bands = $("view-bands");
  bands.replaceChildren();
  box.replaceChildren(element("h3","Viewing times in "+place[0]+(windows ? " · "+windows.length : "")));
  if (!windows) return box.append("Calculating for "+place[0]+"…");
  if (!windows.length) box.append("No suitable viewing time here during this alignment. You can still explore the simulation.");
  const list = element("div",null,"window-list");
  const next = windows.find(w=>w.end>now);
  for (const w of windows) {
    const bar = element("span");
    bar.style.left = (w.start-e.start)/(e.end-e.start)*100+"%";
    bar.style.width = (w.end-w.start)/(e.end-e.start)*100+"%";
    bands.append(bar);
    const t = Math.round((w.start+w.end)/2);
    const b = instant(stamp(w.start)+" – "+(ymd(w.start)===ymd(w.end) ? shortTime(w.end) : stamp(w.end)),t);
    b.title = utc(w.start)+" – "+utc(w.end);
    b.append(element("small",w===next ? (w.start > now ? "Next" : "Open") : "View"));
    list.append(b);
  }
  if (windows.length) box.append(list);
  const rule = "We count times when each target is at least 10° up and the Sun is at least 6° below the horizon. Clouds, glare or buildings may still block your view.";
  box.append(element("p",(windows.length ? "Green marks under the slider show these viewing times. Select a time range to preview its midpoint. " : "")+rule));
  const facts = $("facts");
  facts.replaceChildren();
  if (e.local) {
    const b = instant("Closest here · "+stamp(e.local.time)+" · "+angle(e.local.gap),e.local.time);
    facts.append(b);
  }
  if (e.phaseTime != null) facts.append(instant((e.opposite ? "Full" : "New")+" Moon · "+stamp(e.phaseTime),e.phaseTime));
  const detail = element("details"), summary = element("summary","Model times in UTC");
  detail.append(summary);
  for (const [label,key] of [["Start","start"],["Closest","peak"],["End","end"]])
    detail.append(element("p",label+" · "+utc(e[key])));
  detail.append(element("p","Model precision is limited. Allow minutes or more, especially for slow or grazing passes."));
  for (const w of windows) detail.append(element("p","Window · "+utc(w.start)+" – "+utc(w.end)));
  facts.append(detail);
}

function choose(e, move = false) {
  diagram.select(e);
  active = e;
  $("notice").hidden = !!e;
  $("event").hidden = !e;
  if (!e) return;
  $("preview-error").hidden = true;
  $("title").textContent = title(e);
  $("family").textContent = family(e);
  const what = physical(e) ? "off axis" : e.kind==="group" ? "widest pair" : "at Earth’s centre";
  $("quality").textContent = angle(e.gap)+" "+what+" · "+Math.round(e.gap/e.limit*100)+"% of the "+e.limit+"° limit";
  $("scheme").textContent = physical(e) ? "Geometry · distances compressed" : "Local sky · symbols enlarged";
  $("times").replaceChildren();
  for (const [label,key] of [["Start","start"],["Closest","peak"],["End","end"]]) {
    const b = instant(null,e[key]);
    b.append(element("small",label),element("span",date(e[key])),element("span",shortTime(e[key])));
    $("times").append(b);
  }
  showWindows(e);
  countdown();
  // Start at the geometric minimum if observable, otherwise the closest
  // window's midpoint. A deliberate scrub always wins over a late result.
  let initial = e.peak;
  if (e.windows?.length && (initial<now && e.end>now ||
      !e.windows.some(w=>w.start<=initial && initial<=w.end))) {
    const future = e.windows.filter(w=>w.end>now);
    const w = (future.length ? future : e.windows).reduce((a,b)=>
      Math.abs(a.start+a.end-2*e.peak)<Math.abs(b.start+b.end-2*e.peak) ? a : b);
    initial = w.start<=now && w.end>now ? now : Math.round((w.start+w.end)/2);
  }
  preview(initial);
  for (const row of $("results").children) press(row,events[Number(row.dataset.index)]===e);
  if (move && matchMedia("(max-width: 800px)").matches) {
    $("detail").focus({preventScroll:true});
    $("detail").scrollIntoView({block:"start"});
  }
}

function row(e) {
  const b = button(null, ()=>choose(e,true));
  b.dataset.index = events.indexOf(e);
  const [day,month] = date(e.peak).split(" ");
  const calendar = element("span",null,"date");
  calendar.append(element("b",day),month);
  const info = element("span",null,"summary");
  const when = status(e,now);
  const tag = e.windows ? e.windows.length ? e.windows.length+" viewing time"+(e.windows.length===1?"":"s") : "No viewing time here" : "Checking…";
  info.append(element("strong",title(e)),element("small",when+" · "+tag,e.windows?.length ? "good" : ""));
  b.append(calendar,info,element("span",angle(e.gap),"gap"));
  press(b,e===active);
  return b;
}
function applies(e) {
  if (!$("observable").checked) return true;
  if (!e.windows?.length) return false;
  if (calendar) {
    const key = day || monthKey();
    return e.windows.some(w=>ymd(w.start).slice(0,key.length)<=key && ymd(w.end).slice(0,key.length)>=key);
  }
  return !searching && ["Past","All"].includes($("period").value) || e.windows.some(w=>w.end>now);
}
function updateList() {
  const filter = $("period").value;
  const month = calendar ? monthKey() : "";
  const filtered = events.filter(e => {
    if (!applies(e)) return false;
    if (calendar) {
      const key = day || month;
      if (ymd(e.start).slice(0,key.length)>key || ymd(e.end).slice(0,key.length)<key) return false;
    }
    return filter==="All" || (filter==="future" ? e.end>now : status(e,now)===filter);
  });
  $("results").replaceChildren(...filtered.map(row));
  $("count").textContent = filtered.length+" event"+(filtered.length===1?"":"s");
  if (!filtered.includes(active)) {
    const wanted = restore && filtered.find(e=>restore.bodies ?
      e.bodies.join()===restore.bodies.join() && Math.abs(e.peak-restore.peak)<5000 :
      restore.time>=e.start && restore.time<e.end &&
        (!restore.target || e.targets.some(b=>b.toLowerCase()===restore.target)));
    const best = wanted || (filter === "Past" ? filtered.at(-1) : filtered[0]);
    choose(best);
    if (wanted) {
      const row = $("results").querySelector('[aria-pressed="true"]');
      $("results").scrollTop += row.getBoundingClientRect().top-$("results").getBoundingClientRect().top;
      if (restore.time) preview(restore.time);
    }
    if (best || !worker) restore=null;
    if (best && filter==="Past") $("results").scrollTop = $("results").scrollHeight;
  }
  if (!filtered.length) $("notice").textContent = worker ? "Checking viewing times…" :
    "No matches in this range. Try a different month, event type or location.";
  if (calendar) renderGrid();
}
function monthKey() { return $("year").value+"-"+pad($("mo").selectedIndex+1); }
function renderGrid() {
  const grid = $("grid"), month = monthKey();
  const start = new Date(month+"-01T00:00Z"), count = new Date(Date.UTC(+$("year").value,$("mo").selectedIndex+1,0)).getUTCDate();
  grid.replaceChildren(...[..."MTWTFSS"].map(n=>element("span",n)));
  for (let i=0;i<(start.getUTCDay()+6)%7;i++) grid.append(element("span"));
  for (let n=1;n<=count;n++) {
    const key = month+"-"+pad(n);
    const matches = events.filter(e => (!$("observable").checked || e.windows?.some(w=>ymd(w.start)<=key && ymd(w.end)>=key)) &&
      ymd(e.start)<=key && ymd(e.end)>=key);
    const b = button(n,()=>{ day = day===key ? "" : key; updateList(); $("grid").querySelectorAll("button")[n-1].focus(); });
    press(b,key===day);
    b.classList.toggle("has-event",!!matches.length);
    b.classList.toggle("today",key===ymd(now));
    b.setAttribute("aria-label",key+" · "+matches.length+" events");
    b.title = matches.map(title).join(", ");
    grid.append(b);
  }
  $("all-days").textContent = day ? "Show whole month ×" : "• Days with events";
  $("all-days").disabled = !day;
  $("range").textContent = day || month;
}

function load(next = false) {
  worker?.terminate();
  searching = next;
  events = []; choose(null);
  $("results").replaceChildren();
  $("count").textContent = "Searching…";
  $("notice").textContent = next ? "Looking for the next closest approach…" : "Calculating positions…";
  $("place").querySelector("span").textContent = place[0];
  $("selection").hidden = !selected.length && !next;
  $("selection").querySelector("span").textContent = (next ? "Next · " : "")+selected.join(" + ");
  $("month").hidden = !calendar;
  $("period").hidden = calendar || next;
  $("extend").hidden = calendar || next;
  $("kind").hidden = next;
  press($("timeline"),!calendar); press($("calendar"),calendar);
  let from = anchor-days*DAY, to = anchor+days*DAY;
  if (calendar) {
    // Pad UTC month edges. Civil-date filtering below uses the city time zone.
    from = Date.UTC(+$("year").value,$("mo").selectedIndex,0);
    to = Date.UTC(+$("year").value,$("mo").selectedIndex+1,2);
    renderGrid();
  } else {
    if (next) { from=now; to=now+7305*DAY; }
    else if ($("period").value==="future" || $("period").value==="Upcoming") from=now;
    else if ($("period").value==="Past") to=now;
    $("range").textContent = next ? "Searching up to 20 years" : ymd(from)+" → "+ymd(to);
  }
  const runner = new Worker(import.meta.resolve("./align-engine.js"),{type:"module"});
  worker = runner;
  runner.onerror = () => {
    $("notice").hidden = false;
    $("notice").textContent = "Calculation unavailable. Reload this page to retry.";
    runner.terminate();
    worker = null;
  };
  runner.onmessage = ({data}) => {
    if (runner!==worker) return;
    if (data.events) {
      events = data.events;
      if (next) $("range").textContent = events.length ? "Closest on "+ymd(events[0].peak) : "Through "+ymd(to);
      updateList();
    } else if (data.done) {
      runner.terminate(); worker=null;
      updateList();
    } else {
      const e = events[data.i];
      e.windows = data.windows;
      e.local = data.local;
      if (e===active) {
        if (time===e.peak) choose(e);
        else { showWindows(e); preview(time); countdown(); }
      }
    }
  };
  runner.postMessage({from,to,place,selected,kind:$("kind").value,next,observable:$("observable").checked});
}

function setMonth(t) {
  const [year,month] = ymd(t).split("-");
  $("year").value=year; $("mo").selectedIndex=Number(month)-1;
}
function setCalendar(value) {
  if (value) { retainEvent(); setMonth(active?.peak ?? anchor); }
  calendar=value; day=""; anchor=now; days=120;
  $("period").value=value?"All":"future";
  load();
}
applyIcons();
for (const [key,name] of Object.entries(categories)) $("kind").add(new Option(name,key));
for (let i=0;i<12;i++) $("mo").add(new Option(new Date(2000,i,1).toLocaleString("en",{month:"long"})));
for (let y=1900;y<=2100;y++) $("year").add(new Option(y));
$("timeline").onclick = ()=>setCalendar(false);
$("calendar").onclick = ()=>setCalendar(true);
$("period").onchange = $("kind").onchange = ()=>load();
$("observable").onchange = ()=>searching ? load(true) : updateList();
$("mo").onchange = $("year").onchange = ()=>{ day=""; load(); };
for (const [key,sign] of [["back",-1],["forward",1]]) $(key).onclick = ()=>{
  const t = Date.UTC(+$("year").value,$("mo").selectedIndex+sign,15);
  if (t>=Date.UTC(1900,0) && t<Date.UTC(2101,0)) {setMonth(t); day=""; load();}
};
$("all-days").onclick = ()=>{day="";updateList();};
$("extend").onclick = ()=>{retainEvent(); days+=120; load();};
$("reset").onclick = ()=>{selected=[]; $("kind").value=""; $("observable").checked=false; setCalendar(false);};
$("slider").oninput = ()=>preview(Math.round(active.start+(active.end-active.start)*Number($("slider").value)/10000));
$("return").onclick = ()=>{ $("timeline").focus(); $("browse").scrollIntoView(); };
$("help").onclick = $("explain").onclick = ()=>$("method").showModal();
for (const close of document.querySelectorAll(".close")) close.onclick = ()=>close.closest("dialog").close();

let locationRequest=0;
function locate(placeTuple) {
  retainEvent();
  place=placeTuple;
  $("location-picker").close();
  load(searching);
}
$("location-picker").onclose = ()=>locationRequest++;
$("place").onclick = ()=>{
  $("lat").value=place[1]; $("lon").value=place[2];
  $("location-status").textContent="";
  $("location-picker").showModal();
};
for (const city of cities) $("cities").append(button(city[0],()=>locate(city)));
$("locate").onclick = ()=>{
  const id=++locationRequest;
  $("location-status").textContent="Waiting for your device…";
  requestLocation(navigator,([lat,lon])=>{
    if (id===locationRequest && $("location-picker").open) locate(["My location",lat,lon]);
  },()=>{ if (id===locationRequest) $("location-status").textContent="Location unavailable. Use a city or enter coordinates."; });
};
$("coordinates").onsubmit = event=>{
  event.preventDefault();
  const lat=$("lat").value, lon=$("lon").value;
  if (validCoordinates(lat,lon)) locate(["Custom",Number(lat),Number(lon)]);
  else $("location-status").textContent="Latitude must be within ±90°, longitude within ±180°.";
};

let picks = [];
function picker() {
  for(const b of $("bodies").children) press(b,picks.includes(b.textContent));
  const ok = picks.length && configurations(picks).length;
  $("matches").textContent = picks.length ? ok ? picks.join(" + ") : "No supported combination. Try a planet pair or the Moon and a star." : "Choose one or more bodies.";
  $("next").disabled=$("apply-picks").disabled=!ok;
}
for(const name of allBodies) $("bodies").append(button(name,()=>{
  picks = picks.includes(name) ? picks.filter(n=>n!==name) : [...picks,name];
  picker();
}));
$("find").onclick = ()=>{picks=[...selected];picker();$("finder").showModal();};
$("clear-picks").onclick = ()=>{picks=[];picker();};
function apply(next) {
  selected=[...picks];
  $("finder").close();
  $("kind").value="";
  if (next) {calendar=false; $("period").value="All";}
  load(next);
}
$("apply-picks").onclick = ()=>apply(false);
$("next").onclick = ()=>apply(true);
$("sky-link").onclick = event=>{
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (openNightSky(place,Date.now(),null)) event.preventDefault();
};

setInterval(()=>{
  const before=now; now=Date.now();
  if (events.some(e=>status(e,before)!==status(e,now) ||
      ($("observable").checked && before<e.windows?.at(-1)?.end && now>=e.windows.at(-1).end))) updateList();
  if (active?.windows?.some(w=>[w.start,w.end].some(t=>before<t && t<=now))) {
    showWindows(active); preview(time);
  }
  countdown();
},1000);
if (incoming && Math.abs(incoming.time-now)>DAY && incoming.time>=Date.UTC(1900,0) && incoming.time<Date.UTC(2101,0)) {
  calendar=true; setMonth(incoming.time); day=ymd(incoming.time); $("period").value="All";
}
load();
