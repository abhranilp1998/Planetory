import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { objects } from "../../dist/cosmic-objects.js";
const out = resolve(process.env.RESULTS || "test-results");
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const read = (name) =>
  JSON.parse(readFileSync(resolve(out, name + ".json"), "utf8"));
const panels = {};
for (const name of engines) {
  const gpu = read(name + "-gl"),
    cpu = read(name + "-cpu");
  const stats = read(name + "-metrics");
  const layout = ["gl", "cpu"].flatMap((mode) =>
    [1366, 768, 390, 360, 844].flatMap((w) =>
      ["", "explorer-"].map((kind) => read(name + "-" + mode + "-" + kind + w)),
    ),
  );
  const failures = layout.reduce(
    (sum, o) =>
      sum + o.errors.length + o.results.filter((r) => r.problems.length).length,
    0,
  );
  const count = layout.reduce((sum, o) => sum + o.results.length, 0);
  const belt = read(name + "-belt").length;
  const shots = ["gl", "cpu"].flatMap((mode) =>
    [1366, 390, 844].flatMap((w) =>
      read(name + "-" + mode + "-" + w + "-sections"),
    ),
  );
  panels[name] = {
    label:
      name + " " + gpu.version + " · " + gpu.renderer + " / " + cpu.renderer,
    count,
    failures,
    belt,
    shots: shots.map((x) => x.id),
    models: gpu.frames.map(({ id, kind }, index) => {
      const rows = stats.filter((r) => r.id.startsWith(id + "#"));
      return {
        id,
        name: objects.get(id).name,
        kind,
        index,
        rgb: Math.max(...rows.map((r) => r.rgb)).toFixed(1),
        poses: rows.length,
      };
    }),
  };
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Orbital Atlas · Render review</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:24px;max-width:1320px;background:#080c12;color:#e8edf5;font:15px/1.5 system-ui}h1{font:42px Georgia;margin:6px 0}header,small{color:#ffce89;letter-spacing:.08em}p{color:#b6c3d4}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(238px,1fr));gap:12px}article{padding:14px;border:1px solid #293443;border-radius:10px;background:#0d131d}button,input,select{background:#141e2d;border:1px solid #364558;color:#f4f5fc;font:inherit;border-radius:6px;padding:8px;margin:3px}nav{position:sticky;top:0;background:#080c12ed;padding:6px 0;z-index:1}article div{display:flex;justify-content:space-around;text-align:center}figure{margin:0}i{display:block;width:108px;height:108px}figcaption{font-size:12px;color:#aab4c4}a{color:#ffd796}article p{margin:6px 0 0;font-size:12px}details{padding:8px 0}summary{cursor:pointer}img{max-width:100%}</style>
<header>ORBITAL ATLAS &nbsp; / &nbsp; QA</header><h1>Render review</h1><p id="summary"></p>
<nav><select id="engine" aria-label="Browser"></select><input id="query" type="search" placeholder="Find a model or type" aria-label="Filter models"></nav>
<p id="caption"></p><details><summary>Page screenshots</summary><select id="image" aria-label="Screenshot"></select><br><img id="proof" alt="Selected browser screenshot"></details>
<section></section>
<script>
const data=${JSON.stringify(panels).replace(/</g, "\\u003c")};
const get=s=>document.querySelector(s);
const browser=get('#engine'),query=get('#query'),choices=get('#image');
for(const engine in data)browser.add(new Option(engine,engine));
function render(){
 const name=browser.value,run=data[name],panel=get('section');
 const results=run.models.filter(m=>(m.name+' '+m.kind+' '+m.id).toLowerCase().includes(query.value.toLowerCase()));
 get('#summary').textContent=run.label+' · '+run.count.toLocaleString()+' route checks · '+run.failures+' issues · '+run.belt+' belt inspectors';
 get('#caption').textContent=results.length+' of '+run.models.length+' models. The error is the largest mean RGB difference across poses, adjusted for transparency and normalized to disk area. Channel values range from 0 to 255.';
 panel.replaceChildren();
 for(const m of results){
   const card=document.createElement('article');
   const title=document.createElement('strong');title.textContent=m.name;card.append(title);
   const row=document.createElement('div');
   for(const [i,label] of ['WebGL','Software'].entries()){
     const fig=document.createElement('figure'),img=document.createElement('i'),txt=document.createElement('figcaption');
     img.style.backgroundImage='url('+name+'-sheet.png)';
     img.style.backgroundPosition=(-108*(m.index%10))+'px '+(-108*(Math.floor(m.index/10)*2+i))+'px';
     txt.textContent=label;fig.append(img,txt);row.append(fig);
   }
   const line=document.createElement('p');line.textContent=m.kind+' · '+m.poses+' poses · RGB error '+m.rgb;card.append(row,line);panel.append(card);
 }
}
function changed(){choices.replaceChildren();for(let id of data[browser.value].shots)choices.add(new Option(id,id));choices.onchange();render();}
choices.onchange=()=>get('#proof').src=choices.value+'.png';query.oninput=render;browser.onchange=changed;changed();
</script></html>`;
writeFileSync(resolve(out, "report.html"), html);
