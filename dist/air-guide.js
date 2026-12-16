import { solarLayers } from "./solar-layers.js";
import { airGuide } from "./atmospheres.js";

function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
export function setAirGuide(control, subject) {
  const info = airGuide(subject);
  control.hidden = !info;
  control.onclick = null;
  if (!info) return;
  const title = subject.id === "mercury" ? "Exosphere" : "Atmosphere";
  control.textContent = title;
  if (subject.id === "earth") {
    control.removeAttribute("aria-haspopup");
    control.onclick = () => location.assign("./atmosphere.html");
    return;
  }
  control.setAttribute("aria-haspopup", "dialog");
  const open = (layer = 0) => {
    const dialog = node("dialog", "", "atlas-dialog air-guide");
    const head = node("header", "", "atlas-dialog-head");
    const name = node("h2", subject.name);
    name.id = "air-title";
    dialog.setAttribute("aria-labelledby", name.id);
    const close = node("button", "Close", "atlas-close");
    const dismiss = () => dialog.close();
    close.onclick = dismiss;
    head.append(name, close);
    const body = node("section", "", "atlas-dialog-body");
    const source = node("a", info.citation || "NASA Science ↗");
    source.href = info.source;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    body.append(node("small", title));
    if (subject.id === "sun") solarLayers(body, layer);
    else body.append(node("h3", info.headline), node("p", info.detail), node("p", info.feature));
    body.append(source);
    dialog.append(head,body);
    document.body.append(dialog);
    dialog.addEventListener("close", () => {
      window.removeEventListener("hashchange",dismiss);
      dialog.remove();
    }, { once:true });
    dialog.onclick = (event) => { if (event.target === dialog) dismiss(); };
    window.addEventListener("hashchange", dismiss);
    dialog.showModal();
  };
  control.onclick = () => open();
  return open;
}
