// Time actual scene draws during uninterrupted input, separately from idle
// redraws. Run by itself. This does not measure panel scan-out or GPU timing.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";
const engine = process.argv[2] || "chrome";
const cpu = process.env.CPU === "1";
const live = process.env.PAGES === "1";
const {url, close} = live ? {url:"https://abhranilp1998.github.io/Planetory", close(){}} : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const browser = await launch(engine,cpu);
const rows = [];
try {
  const page = await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"no-preference"});
  const errors = await configure(page,engine,cpu,url);
  await page.goto(url+"/cosmos.html#earth",{timeout:60000});
  console.log(engine,await probe(page),url);
  await page.evaluate(async()=>{
    const {CosmicScene} = await import("./cosmic-scene.js");
    const draw=CosmicScene.prototype.draw;
    window.readings=[];
    CosmicScene.prototype.draw=function(t){
      const start=performance.now();
      const result=draw.call(this,t);
      window.readings.push({time:start,ms:performance.now()-start,
        id:this.node.id,zoom:this.zoom,yaw:this.yaw,spin:this.autoOrbit,drag:this.dragging});
      return result;
    };
  });
  const ids=(process.env.MODELS || "earth,saturn,sun,mimas,vesta,andromeda,m87-star,crab-pulsar,sol").split(",");
  for (const id of ids) {
    await page.evaluate(key=>{ location.hash=key; }, id);
    await page.waitForFunction(id=>window.readings.at(-1)?.id===id &&
      !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"),id,{timeout:25000});
    await page.waitForTimeout(350);
    const spin=page.locator("#auto-orbit");
    if (await spin.getAttribute("aria-pressed") !== "true") await spin.click({timeout:4000});
    await page.waitForFunction(()=>window.readings.at(-1)?.spin);
    await page.waitForTimeout(200);
    await page.evaluate(()=>{window.readings=[]});
    await page.waitForTimeout(1550);
    const frames=await page.evaluate(()=>window.readings.filter(f=>f.spin));
    const gaps=frames.slice(1).map((f,i)=>f.time-frames[i].time);
    assert.ok(gaps.length>=3 && new Set(frames.map(f=>f.yaw)).size>=3,id+" stalled auto-rotation");
    const quantile=(a,q)=>+a.slice().sort((a,b)=>a-b)[Math.floor(q*(a.length-1))].toFixed(2);
    const rate=+(1000*gaps.length/(frames.at(-1).time-frames[0].time)).toFixed(1);
    const row={id,rate,median:quantile(gaps,.5),p95:quantile(gaps,.95),max:quantile(gaps,1),
      slow:gaps.filter(g=>g>50).length,ms:quantile(frames.map(f=>f.ms),.5)};
    console.log(JSON.stringify(row));
    rows.push(row);
    await spin.click();
    await page.waitForFunction(()=>!window.readings.at(-1)?.spin);
    await page.mouse.move(632,301);
    await page.mouse.down();
    await page.mouse.move(730,315,{steps:8});
    // WebKit may deliver the whole move sequence before the next refresh.
    await page.waitForFunction(()=>window.readings.some(f=>f.drag),null,{timeout:2500});
    await page.mouse.up();
    await page.waitForTimeout(160);
    assert.ok(await page.evaluate(()=>window.readings.some(f=>f.drag)),id+" missed drag");
  }
  assert.deepEqual(errors,[]);
} finally {
  await writeFile(resolve(out,engine+(cpu?"-cpu":"-gl")+".json"),JSON.stringify(rows,null,2));
  await browser.close();close();
}
