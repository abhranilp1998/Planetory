// Store only destinations supplied by the two catalog renderers. Never use
// location.href, searches, local observer data or flight targets as records.
const max = {saved:40, recent:8};
const memory = new Map();
let current;
function valid(row) {
  return typeof row?.label === "string" && row.label.length <= 125 &&
    typeof row.href === "string" &&
    /^\.\/(?:cosmos\.html#[a-z0-9_-]+|#\/(?:system|planet|local|shower)\/[a-z0-9_-]+)$/i.test(row.href);
}
function store(kind) {
  return kind === "saved" ? localStorage : sessionStorage;
}
function list(kind, rows) {
  const key = "atlas.places."+kind;
  if (memory.has(kind)) {
    if (rows) memory.set(kind,rows);
    return memory.get(kind);
  }
  try {
    if (rows) store(kind).setItem(key,JSON.stringify(rows));
    const stored = JSON.parse(store(kind).getItem(key) || "[]");
    return Array.isArray(stored) ? stored.filter(valid).slice(0,max[kind]) : [];
  } catch {
    memory.set(kind,rows || []);
    return memory.get(kind);
  }
}
function prepend(kind, entry) {
  list(kind,[entry,...list(kind).filter(item=>item.href!==entry.href)].slice(0,max[kind]));
}

export function rememberVisit(href, label) {
  current = valid({href,label}) ? {href,label} : null;
  if (current) prepend("recent",current);
}

export function savedPlaces() {
  const details = document.createElement("details");
  details.className = "atlas-fold atlas-places";
  const summary = document.createElement("summary");
  const area = document.createElement("div");
  const status = document.createElement("p");
  status.setAttribute("role","status");
  details.append(summary,area,status);
  function draw() {
    const saved = list("saved"), recent = list("recent");
    summary.textContent = "Saved places ("+saved.length+") and recent visits";
    area.replaceChildren();
    function button(title,activate) {
      const el=document.createElement("button");
      el.type="button";
      el.className="atlas-button";
      el.textContent=title;
      el.onclick=activate;
      return el;
    }
    function remove(item) {
      list("saved",saved.filter(row=>row.href!==item.href));
      draw();
      summary.focus();
      status.textContent="Removed "+item.label;
    }
    if (current && !saved.some(row=>row.href===current.href)) {
      const add=button("Save "+current.label,()=>{
        prepend("saved",current);
        draw();
        summary.focus();
        status.textContent="Saved "+current.label+(memory.has("saved")?" for this page only.":" on this device.");
      });
      if (saved.length>=max.saved) {
        add.disabled=true;
        add.textContent="Remove a place before saving another";
      }
      area.append(add);
    }
    for(const [title,items] of [["Saved on this device",saved],["Recent in this tab",recent]]) {
      const heading=document.createElement("h3");
      heading.textContent=title;
      area.append(heading);
      if(!items.length) area.append("No places here yet.");
      for (const item of items) {
        const row=document.createElement("div");
        const go=document.createElement("a");
        go.href=item.href;
        go.textContent=item.label;
        const view=document.createElement("small");
        view.textContent=item.href.startsWith("./#")?"Explorer":"Deep Sky";
        go.append(view);
        row.append(go);
        if(items===saved) {
          const clear=button("Remove",()=>remove(item));
          clear.setAttribute("aria-label","Remove "+item.label);
          row.append(clear);
        }
        area.append(row);
      }
    }
    if(recent.length) area.append(button("Clear recent visits",()=>{
      list("recent",[]);
      draw();
      summary.focus();
      status.textContent="Recent visits cleared";
    }));
    if(memory.size) status.textContent="Storage unavailable. Changes last only on this page.";
  }
  details.addEventListener("toggle",()=>{if(details.open) draw();});
  draw();
  return details;
}
