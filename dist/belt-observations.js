import { beltFits } from "./belt-fits.js";
import { visits } from "./belt-visits.js";

function make(tag, label) {
  const el = document.createElement(tag);
  if (label != null) el.textContent = label;
  return el;
}

export function studyControls(subject, panel, redraw) {
  const sun = make("label", "Sun angle");
  const slider = make("input");
  const value = make("output", "−57°");
  slider.type = "range";
  slider.min = -130;
  slider.max = 130;
  slider.value = -57;
  slider.setAttribute("aria-label", "Sun angle");
  slider.oninput = () => {
    subject.sunAngle = slider.valueAsNumber;
    value.value = slider.value+"°";
    redraw({ lightingOnly: true });
  };
  sun.append(slider,value);
  const plain = make("button", "Geometry only");
  plain.type = "button";
  plain.setAttribute("aria-pressed","false");
  plain.onclick = () => {
    subject.plain = !subject.plain;
    plain.setAttribute("aria-pressed",String(subject.plain));
    redraw();
  };
  panel.append(sun,plain);
  if (!beltFits[subject.number]?.study) return;
  const button = make("button", "Diameter only");
  button.type = "button";
  button.setAttribute("aria-pressed", "false");
  button.onclick = () => {
    subject.diameterOnly = !subject.diameterOnly;
    plain.disabled = subject.diameterOnly;
    button.setAttribute("aria-pressed", String(subject.diameterOnly));
    redraw();
  };
  panel.append(button);
}

// A compact scatter plot. A range input exposes every observation, including
// nearly coincident points, to touch and keyboard users.
function plot(parent, data, title, description, readout, inverse) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 320 104");
  svg.setAttribute("aria-hidden","true");
  const xs = data.map(row => row[0]), ys = data.map(row => row[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const dx = Math.max(...xs) - x0 || 1, dy = Math.max(...ys) - y0 || 1;
  const marker = document.createElementNS(ns,"circle");
  marker.setAttribute("r",5);
  marker.setAttribute("fill","#ffbe65");
  const points = data.map(([x,y]) => {
    const cx = 12 + (x-x0)/dx*296;
    const cy = inverse ? 11 + (y-y0)/dy*82 : 93 - (y-y0)/dy*82;
    const dot = document.createElementNS(ns,"circle");
    dot.setAttribute("cx",cx);
    dot.setAttribute("cy",cy);
    dot.setAttribute("r",data.length > 10 ? 2.6 : 3.8);
    dot.setAttribute("fill","#9bbfe1");
    svg.append(dot);
    return [cx,cy];
  });
  svg.append(marker);
  const heading = make("strong",title);
  const slider = make("input"), value = make("output");
  slider.type = "range";
  slider.min = 0;
  slider.max = points.length-1;
  slider.setAttribute("aria-label",title);
  function select(index) {
    slider.value = index;
    const [x,y] = points[index];
    marker.setAttribute("cx",x);
    marker.setAttribute("cy",y);
    value.value = readout(data[index]);
    slider.setAttribute("aria-valuetext",value.value);
  }
  slider.oninput = () => select(slider.valueAsNumber);
  svg.onclick = event => {
    const rect = svg.getBoundingClientRect();
    const x = (event.clientX-rect.left)*320/rect.width;
    const y = (event.clientY-rect.top)*104/rect.height;
    const distances = points.map(([a,b]) => Math.hypot(x-a,y-b));
    select(distances.indexOf(Math.min(...distances)));
  };
  select(0);
  parent.append(heading,make("p",description),svg,value,slider);
}

export function observations(body, spectrum) {
  const rows = visits[body.number];
  const box = make("details");
  box.className = "enc-science";
  const release = body.number === 39 ? "DR3" : "DR4";
  const summary = make("summary", "Gaia observations");
  summary.append(make("span", rows ? rows.length + " visits" : "Reflectance"));
  box.append(summary);
  box.ontoggle = () => {
    if (!box.open || box.childElementCount > 1) return;
    if (rows) {
      const data = rows.map(([day,angle,g]) => [angle,g,day]).sort((a,b)=>a[0]-b[0]);
      plot(box, data, "Brightness by phase angle",
        "Each point is one Gaia visit, corrected for distance. Brighter visits appear higher. Phase angle increases to the right. Select any point or use the slider.",
        ([angle,g,t]) => angle.toFixed(2)+"° · G "+g.toFixed(3)+" mag · "+
          new Date(Date.UTC(2010,0,1)+t*86400000).toISOString().slice(0,10), true);
      const ref = make("a","How the shape was estimated ↗");
      ref.href="https://github.com/abhranilp1998/Planetory/blob/main/research/photometry.md";
      ref.rel="noopener noreferrer";
      ref.target="_blank";
      box.append(ref);
    }
    const data = [480,520,560,600,690].map((nm,i)=>[nm,spectrum[i+1]/1000]);
    plot(box, data, "Visible reflectance",
      "Five samples from Gaia "+release+" ("+spectrum[0]+" spectra). Wavelength increases to the right. Higher points indicate stronger relative reflection."+
        (release==="DR3" ? " Values interpolate adjacent DR3 bands." : ""),
      ([nm,r]) => nm+" nm · "+r.toFixed(3)+" relative reflectance",false);
  };
  return box;
}
