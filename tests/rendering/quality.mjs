// Collect frames from the running Deep Sky viewer, including its WebGL and
// front canvases. The test observes the shipped renderer in the page. The date is fixed and
// autonomous motion is reduced. Assets and shaders are the application’s own.
import assert from "node:assert/strict";
import {mkdir, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {objects} from "../../dist/cosmic-objects.js";
import {launch, configure, probe} from "./browsers.mjs";
import {serve} from "./server.mjs";

const live = process.env.PAGES === "1";
const engine = process.argv[2] || "chrome", cpu = process.env.CPU === "1";
const out = resolve(process.env.RESULTS || "test-results", engine + (cpu ? "-cpu" : "-gl"));
const ids = [...objects.keys()].filter(id => !process.env.ONLY || new RegExp(process.env.ONLY).test(id));
assert.ok(ids.length);
await mkdir(out,{recursive:true});
const {url,close} = live ? {url:"https://abhranilp1998.github.io/Planetory", close(){}} : await serve({cache:true});

// paintModelNotice intentionally emits no label under five pixels. Follow
// actual miniature loads through the application's async decode callback,
// without requesting, preloading or substituting any image.
function observeMiniatures() {
  const proto = HTMLImageElement.prototype;
  const src = Object.getOwnPropertyDescriptor(proto,"src");
  const pending = window.pendingMiniatures = new Set();
  Object.defineProperty(proto,"src",{...src,set(path) {
    const loaded = this.onload;
    if (typeof loaded === "function" && /-small\.webp(?:\?|$)/.test(path)) {
      pending.add(this);
      this.addEventListener("error",()=>{
        pending.delete(this);
        throw Error("Miniature failed: "+path);
      },{once:true});
      this.onload = async function(event) {
        try { await loaded.call(this,event); }
        finally { pending.delete(this); }
      };
    }
    src.set.call(this,path);
  }});
}

async function observe() {
  const {objects} = await import("./cosmic-objects.js");
  const {CosmicScene} = await import("./cosmic-scene.js");
  const {turn} = await import("./orientation.js");
  const {hasVolume} = await import("./volumes.js");
  const {moonRadii} = await import("./moon-geometry.js");
  const {moonDetailStatus} = await import("./moon-model.js");
  const {loadCluster,ClusterRenderer} = await import("./cluster-view.js");
  const {remnantAsset} = await import("./remnant-view.js");
  const {chartFor} = await import("./sky-layout.js");
  const {StellarDisc} = await import("./stellar-disc.js");
  const {MeshPass} = await import("./moon-shader.js");
  const {Rocks} = await import("./rocks.js");
  const {SoftwareGlobe} = await import("./software-globe.js");
  const {Volumes} = await import("./volumes.js");
  const draw = CosmicScene.prototype.draw;
  let scene, calls;
  CosmicScene.prototype.draw = function(...args) {
    scene = this;
    return draw.apply(this,args);
  };
  for (const [type, name] of [[StellarDisc,"star"],[MeshPass,"mesh"],[Rocks,"rock"],
      [SoftwareGlobe,"software"],[Volumes,"volume"]]) {
    const paint = type.prototype.draw;
    type.prototype.draw = function(...args) {
      const result = paint.apply(this,args);
      if (calls && result !== false && type === SoftwareGlobe && args[1]?.id === "mercury")
        calls.push("mercury");
      if (calls && result !== false && (name!=="software" || args[1]?.id===scene.node.id))
        calls.push(name);
      return result;
    };
  }
  // The large model can finish before an orbiting moon or a chart
  // thumbnail. Observe the actual incremental draws, without prefetching
  // assets the application would otherwise have skipped.
  let pending;
  const cluster = ClusterRenderer.prototype.draw;
  ClusterRenderer.prototype.draw = function(ctx,node,...args) {
    const status = cluster.call(this,ctx,node,...args);
    if (pending && status!=="ready") pending.add(node.id);
    return status;
  };
  const preview = Volumes.prototype.preview;
  Volumes.prototype.preview = function(ctx,node,...args) {
    const ok = preview.call(this,ctx,node,...args);
    if (pending && !ok) pending.add(node.id);
    return ok;
  };
  const proto=CanvasRenderingContext2D.prototype, label=proto.fillText;
  const placeholders=new Set(["Loading…","Unavailable","···","–"]);
  proto.fillText = function(text,...args) {
    if (pending && placeholders.has(text) &&
        (this.canvas===scene.canvas || this.canvas===scene.front?.canvas))
      pending.add(text);
    return label.call(this,text,...args);
  };
  function visibleModelsReady() {
    pending=new Set();
    try {
      scene.draw(performance.now());
      return !pending.size && !window.pendingMiniatures.size;
    } finally {pending=null;}
  }
  const sleep = ms => new Promise(done => setTimeout(done,ms));
  async function waitFor(ok,id) {
    const start = performance.now();
    while (!ok()) {
      if (performance.now() - start > 22000)
        throw Error(id+" not settled: "+scene?.node?.id+" "+
          [...document.querySelectorAll(".model-notice:not([hidden])")].map(e=>e.innerText).join(", "));
      await sleep(35);
    }
  }
  const make = (w,h) => {
    const c = document.createElement("canvas");
    c.width=w; c.height=h;
    return c.getContext("2d",{willReadFrequently:true});
  };
  const size = 480;
  const view = make(size,size), blank = make(size,size);
  const photos = make(size*3,size);
  const sheet = make(1200,4*224);
  window.newSheet = () => {sheet.fillStyle="#060b12"; sheet.fillRect(0,0,1200,896)};
  window.sheet = rows => {
    const page=make(1200,rows*224);
    page.drawImage(sheet.canvas,0,0);
    return page.canvas.toDataURL("image/jpeg",.87);
  };
  window.review = async ({id,slot,save,cpu}) => {
    const begin = performance.now();
    location.hash=id;
    await waitFor(()=>scene?.node?.id===id && !scene.flight && !scene.inspecting,id);
    const n=scene.node, kind = n.system ? "system" : n.starType ? "star" :
      n.satellite ? "moon" : n.body ? "planet" : n.asteroid ? "asteroid" :
      n.cluster ? "cluster" : n.scaleFactor ? "expansion" : hasVolume(n) ? "volume" :
      chartFor(id) ? "chart" : "unclassified";
    const errors = [];
    const title=document.querySelector("#sky-title").textContent;
    if (title !== (id==="universe" ? "The Universe" : n.name)) errors.push("unexpected title "+title);
    if (n.scaleFactor) {
      const control=document.querySelector("#epoch");
      control.value="1.35";
      control.dispatchEvent(new Event("input"));
      if (scene.epoch!==1.35) errors.push("epoch not applied");
    }
    scene.center();
    scene.draw(performance.now());
    const settled = () => {
      if (scene.node!==n || scene.flight) return false;
      if (scene.polar && (scene.constellations.status()!=="ready" || (scene.night && !scene.sky))) return false;
      if (n.body && (!scene.globes.images.get(id)?.image ||
          scene.globes.detailAssets(n.body).some(a => a && a.state !== "ready"))) return false;
      if (n.remnant && !remnantAsset(id).value) return false;
      if (n.cluster && !loadCluster(id).value) return false;
      if (id==="clusters" && [...scene.points.keys()].some(key=>!loadCluster(key).value)) return false;
      if (moonRadii[id] && moonDetailStatus(id)!=="ready") return false;
      if (id==="moons" && [...scene.points.keys()].some(key=>
          moonRadii[key] && moonDetailStatus(key)!=="ready")) return false;
      return !document.querySelector(".model-notice:not([hidden])");
    };
    await waitFor(settled,id);
    const loaded = Math.round(performance.now()-begin);
    const crop = (c,layer) => {
      const span = Math.min(scene.h*.9,scene.w*.69);
      const x=Math.max(0,Math.min(scene.w-span,scene.focus.x-span/2));
      const y=Math.max(0,Math.min(scene.h-span,scene.focus.y-span/2));
      const k=layer.width/scene.w;
      c.drawImage(layer,x*k,y*k,span*k,span*k,0,0,size,size);
    };
    const back = scene.background.draw;
    const arrays=[], samples=[];
    let retries=0;
    for (let i=0;i<3;i++) {
      if (i===1 && scene.rotatable) Object.assign(scene,turn(scene,0.89,-0.46));
      if (i===2) {
        // The centre of the cluster index is intentionally empty sky.
        const target = id==="clusters" ? scene.points.get("m13") : null;
        scene.changeZoom(2.65,target?.px ?? scene.focus.x,target?.py ?? scene.focus.y,false);
        scene.followZoom();
      }
      scene.draw(performance.now());
      if (i===2 || hasVolume(n) || kind==="chart") await sleep(200);
      await waitFor(settled,id);
      if (kind==="chart" || scene.orbitScene)
        await waitFor(visibleModelsReady,id+" previews");
      blank.fillStyle="#02060c"; blank.fillRect(0,0,size,size);
      scene.background.draw = function(...args) {
        const result=back.apply(this,args);
        crop(blank,scene.canvas);
        return result;
      };
      calls=[];
      try { scene.draw(performance.now()); } finally { scene.background.draw=back; }
      const path = calls;
      calls=null;
      if (id==="sun" && i<2 && !path.includes("mercury"))
        errors.push("Mercury missing in solar view "+i);
      crop(view,scene.canvas);
      if (n.body && scene.globes.gl && !scene.glCanvas.hidden) crop(view,scene.glCanvas);
      if (scene.overlay) crop(view,scene.front.canvas);
      if (!settled()) {
        if (++retries>4) throw Error(id+" unstable asset state");
        await waitFor(settled,id); i--; continue;
      }
      if (n.starType && path.filter(p=>p==="star").length < (n.radiusPair ? 2 : 1))
        errors.push("incomplete stellar system");
      if (n.system && (scene.points.size!==n.system.planets.length+1 ||
          n.children.some(key=>!objects.has(key)||!Number.isFinite(scene.points.get(key)?.px))))
        errors.push("incomplete orbit scene");
      if (moonRadii[id] && !cpu && !path.includes("mesh")) errors.push("moon GL skipped");
      if (n.body && (cpu ? !path.includes("software") :
          !scene.globes.maps.has(id) || path.includes("software"))) errors.push("wrong globe path");
      if ((n.asteroid || ["deimos","phobos"].includes(id)) && !path.includes("rock")) errors.push("rock skipped");
      if (hasVolume(n) && !path.includes("volume")) errors.push("volume skipped");
      if (n.cluster && scene.clusters.points.length !== loadCluster(id).value.points.length) errors.push("cluster subset");
      if (i===2 && scene.zoom < 2.6) errors.push("lens did not magnify");
      photos.drawImage(view.canvas,i*size,0);
      const data=view.getImageData(0,0,size,size).data, base=blank.getImageData(0,0,size,size).data;
      const gray=new Uint8Array(size*size);
      let zoomDiff=0, signal=0, lit=0, edges=0, clipped=0, diff=0, hash=2166136261;
      for(let k=0,j=0;k<data.length;k+=4,j++) {
        const v=gray[j]=(data[k]+data[k+1]*2+data[k+2])>>2;
        hash=Math.imul(hash^v,16777619);
        if(i===2) zoomDiff+=Math.abs(v-arrays[1][j]);
        if(i) diff+=Math.abs(v-arrays[0][j]);
        if(Math.max(Math.abs(data[k]-base[k]),Math.abs(data[k+1]-base[k+1]),Math.abs(data[k+2]-base[k+2]))<7) continue;
        signal++;
        if (v>=28) lit++;
        if (v>=253) clipped++;
        if (j%size && j>=size) edges+=Math.abs(v-gray[j-1])+Math.abs(v-gray[j-size]);
      }
      arrays.push(gray);
      samples.push({signal,lit,clipped,gradient:+(edges/(2*signal||1)).toFixed(3),
        zoomDelta:+(zoomDiff/gray.length).toFixed(4),delta:+(diff/gray.length).toFixed(4),hash:(hash>>>0).toString(16),path});
    }
    if (kind==="unclassified") errors.push("no renderer class");
    if (samples[0].signal<100 || samples[0].lit<30) errors.push("little visible signal");
    if (scene.rotatable && !samples[1].delta) errors.push("identical after rotation");
    if (!samples[2].zoomDelta || samples[2].signal<20) errors.push("empty or identical close view");
    const x=(slot%6)*200,y=Math.floor(slot/6)*224;
    sheet.imageSmoothingQuality="high";
    sheet.drawImage(photos.canvas,0,0,size,size,x,y,200,200);
    sheet.font="13px system-ui"; sheet.fillStyle="#e7d8bd";
    sheet.fillText(n.name+(n.system ? " · system" : ""),x+5,y+216,190);
    return {id,kind,loaded,rotation:scene.rotatable,samples,errors,
      frames:save ? photos.canvas.toDataURL("image/jpeg",.94):null};
  };
}
async function saveFrame(file,url) {
  await writeFile(resolve(out,file+".jpg"),Buffer.from(url.split(",")[1],"base64"));
}
const browser = await launch(engine,cpu);
try {
  const page = await browser.newPage({viewport:{width:1080,height:720},reducedMotion:"reduce"});
  const errors=await configure(page,engine,cpu,url);
  await page.addInitScript(observeMiniatures);
  let delayed = false;
  if (process.env.DELAY_MERCURY === "1") {
    assert.ok(ids.includes("sun"));
    await page.route(url+"/assets/models/mercury-small.webp",async route=>{
      delayed = true;
      await new Promise(done=>setTimeout(done,700));
      await route.continue();
    });
  }
  page.on("pageerror",err=>console.error("page",String(err).slice(0,240)));
  // Include stylesheets. A healthy canvas can outlive a failed CSS load.
  function networkError(message) {
    console.error(message);
    errors.push(message);
  }
  page.on("response",r=>{
    if (r.url().startsWith(url+"/") && r.status()>=400)
      networkError("HTTP "+r.status()+" "+r.url().slice(url.length));
  });
  page.on("requestfailed",r=>{
    if (r.url().startsWith(url+"/"))
      networkError(r.failure()?.errorText+" "+r.url().slice(url.length));
  });
  let gallery;
  page.on("request",r=>{
    if (!gallery || !r.url().includes("/assets/models/")) return;
    const name=r.url().split("/").at(-1);
    if (gallery.has(name)) networkError("repeated visible moon map "+name);
    gallery.add(name);
  });
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
  await page.goto(url+"/cosmos.html#earth",{timeout:60000});
  await page.locator("#sky-title").waitFor();
  const renderer=await probe(page);
  console.log(engine,renderer,url,ids.length);
  assert.equal(renderer==="no WebGL",cpu);
  await page.evaluate(observe);
  const rows=[], hashes=new Map();
  for (const [i,id] of ids.entries()) {
    const slot=i%24;
    if (!slot) await page.evaluate(()=>window.newSheet());
    try {
      gallery=id==="moons" ? new Set() : null;
      const {frames,...row}=await page.evaluate(arg=>window.review(arg),{
        id,slot,cpu,save:process.env.FRAMES!=="0",
      });
      if (gallery) console.log("gallery requests",gallery.size,[...gallery].filter(k=>!k.endsWith("-small.webp")));
      if (frames) await saveFrame(id,frames);
      const hash=row.samples.map(s=>s.hash).join("/");
      if (hashes.has(hash)) row.errors.push("duplicate "+hashes.get(hash));
      hashes.set(hash,id);
      rows.push(row);
      if(row.errors.length)console.log(id,row.errors);
    } catch(e) {
      console.error(id,String(e).slice(0,300));
      rows.push({id,errors:[String(e).slice(0,350)]});
    }
    if(slot===23 || i===ids.length-1) {
      await saveFrame("sheet-"+Math.floor(i/24),await page.evaluate(rows=>window.sheet(rows),Math.floor(slot/6)+1));
      await writeFile(resolve(out,"frames.json"),JSON.stringify({live,renderer,rows,errors}));
      console.log(rows.length,"of",ids.length,"through",id);
    }
  }
  assert.deepEqual(errors,[]);
  if (process.env.DELAY_MERCURY === "1") assert.ok(delayed,"Mercury was not requested");
  assert.deepEqual(rows.filter(r=>r.errors.length).map(r=>r.id),[]);
} finally {await browser.close();close()}
