// One evidence row and two actual renderer views for each member of the
// original cohort. Run from the checkout, without launching a browser.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { Rocks, rockNote, rockSources } from "../../dist/rocks.js";
import { belt } from "../../dist/small-encounters.js";
import { beltFits } from "../../dist/belt-fits.js";
import { damitCatalog } from "../../dist/damit-catalog.js";
import { homePose, turn } from "../../dist/orientation.js";

const research = new URL("../../research/", import.meta.url);
const out = new URL("./test-results/", import.meta.url);
await mkdir(out, {recursive:true});
const audit = await readFile(new URL("asteroid-audit.csv", research), "utf8");
const ids = audit.trim().split("\n").slice(1).map(row => Number(row.split(",")[0]));
assert.equal(ids.length, 87);
assert.equal(new Set(ids).size, 87);
const engine = new Rocks(), size = 192;
const md = [
  "# The 87 reviewed asteroids", "",
  "Select an object to open its live inspector. The [data audit](README.md) explains model selection, conflicting periods and uncertainties. Each preview uses independent framing. The diameter column gives JPL effective diameters.", "",
  "| Live inspector | km | Displayed geometry | Primary source |",
  "| --- | ---: | --- | --- |",
];
const html = [];
const groups = new Map();
function view(body, pose) {
  const frame = engine.render(body,pose,0,size);
  assert.ok(frame.z.filter(Number.isFinite).length > 1500, body.name);
  const image = new PNG({width:size,height:size});
  image.data.set(frame.pixels);
  return PNG.sync.write(image).toString("base64");
}
function category(body) {
  const n = body.number, fit = beltFits[n];
  if (damitCatalog[n]) return "DAMIT";
  if (n === 92) return "Survey mesh";
  if (fit.mesh) return "VLT/SPHERE";
  if (fit.components) return "Binary";
  if (fit.amplitude) return "Lightcurve illustration";
  if (n === 358) return "Experimental fit";
  if (fit.assumption) return "Hypothesis";
  if (!fit.axes) return "Diameter only";
  return fit.note.includes("Tentative") ? "Tentative fit" : "Ellipsoid";
}
for (const n of ids) {
  const body = belt.find(o => o.number === n);
  assert.equal(await engine.prepare(body), "ready", body.name);
  const group = category(body);
  groups.set(group,(groups.get(group) || 0) + 1);
  const pose = homePose(body.name.toLowerCase());
  const a = view(body,pose), b = view(body,turn(pose,1.33,-.69));
  const plain = {...body,plain:true};
  const c = view(plain,pose), d = view(plain,turn(pose,1.33,-.69));
  assert.ok(a !== b && a !== c && b !== d,body.name);
  const title = n + " " + body.name;
  const link = "https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=" + n;
  const [label, url] = rockSources(body)[0];
  md.push("| ["+title+"]("+link+") | "+body.diameter+" | "+group+" | ["+label+"]("+url+") |");
  html.push(`<article data-kind="${group}"><small>${group} &nbsp; · &nbsp; ${body.diameter} km</small>
    <h2><a href="${link}">${title} ↗</a></h2>
    <div><img alt="${title} · first angle" data-alt="data:image/png;base64,${c}" src="data:image/png;base64,${a}"><img alt="${title} · second angle" data-alt="data:image/png;base64,${d}" src="data:image/png;base64,${b}"></div>
    <p>${rockNote(body)}</p><a href="${url}">${label} ↗</a></article>`);
}
const report = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Orbital Atlas · Asteroid audit</title>
<style>
*{box-sizing:border-box}body{background:#080c12;color:#f4f2ed;max-width:1460px;margin:auto;padding:4vw;font:15px/1.45 system-ui}
h1{font:normal clamp(34px,5vw,64px)/1 Georgia;margin:14px 0}h2{margin:5px 0;font-size:23px}
small{color:#efb970;letter-spacing:.08em;text-transform:uppercase}a{color:#e9bc80;text-decoration:none}h2 a{color:inherit}a:hover{text-decoration:underline}
p{color:#b3becb;max-width:70ch}nav{display:flex;gap:8px;flex-wrap:wrap;margin:26px 0}button{border:1px solid #3e4957;border-radius:24px;padding:10px 14px;color:inherit;background:#151b24;cursor:pointer}
button[aria-pressed=true]{background:#f9bd72;color:#181612}
main{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}
article{background:#111720;padding:20px;border:1px solid #252f3d;border-radius:15px}
article div{background:#070a0f;display:flex;padding:20px 2%;gap:6%;margin:14px 0;border-radius:8px}img{width:47%;height:auto;align-self:center}
</style>
<header><small>Orbital Atlas &nbsp; / &nbsp; 16 December 2026</small>
<h1>87 asteroids, two views each</h1>
<p>Each pair shows the same object from two angles, sized to fit. Surface texture is illustrative. Switch to geometry only to inspect the silhouette without added grain or crater shading. Kilometers refer to the JPL effective diameter. Select a name to open the live 3D model or the source below to inspect the evidence.</p></header>
<button id="surface" type="button" aria-pressed="false">Geometry only</button>
<nav>${[["All",87],...groups].map(([g,c])=>`<button type="button" aria-pressed="${g==='All'}" data-filter="${g}">${g} · ${c}</button>`).join("")}</nav>
<main>${html.join("\n")}</main>
<script>
const surface=document.getElementById("surface");
surface.onclick=()=>{
  surface.setAttribute("aria-pressed",surface.getAttribute("aria-pressed")!=="true");
  for(const img of document.images){
    const prev=img.getAttribute("src");
    img.src=img.dataset.alt;
    img.dataset.alt=prev;
  }
};
for(const button of document.querySelectorAll("nav button"))button.onclick=()=>{
const f=button.dataset.filter;
for(const b of document.querySelectorAll("nav button"))b.setAttribute("aria-pressed",b===button);
for(const card of document.querySelectorAll("article"))card.hidden=f!=="All"&&card.dataset.kind!==f;
}</script></html>`;
await writeFile(new URL("asteroids.html",out),report);
if (process.argv.includes("--index")) await writeFile(new URL("objects.md",research),md.join("\n")+"\n");
console.log(Object.fromEntries(groups));
