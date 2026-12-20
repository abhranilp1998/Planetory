// Exercise the actual wheel and Shift-drag paths. A stationary camera should
// refine the cropped model once and keep the higher-detail image afterward.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const baseline = process.env.BASELINE === "1";
const cpu = process.env.CPU === "1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, {recursive:true});
const {url,close} = live ? {url:"https://abhranilp1998.github.io/Planetory", close(){}} : await serve();
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome","webkit","firefox");

function observe() {
  return import("./volumes.js").then(({Volumes}) => {
    const original = Volumes.prototype.draw;
    window.trace = [];
    Volumes.prototype.draw = function(ctx,node,x,y,width,...rest) {
      const start = performance.now();
      const ok = original.call(this,ctx,node,x,y,width,...rest);
      if (node.id === "andromeda" && this.frame) {
        window.trace.push({x,y,width,time:start,ms:performance.now()-start,
          pixels:this.frame.width*this.frame.height});
      }
      return ok;
    };
  });
}

try {
  for (const engine of engines) {
    const browser = await launch(engine,cpu);
    const id = engine+(cpu?"-cpu":"-gl");
    try {
      const page = await browser.newPage({viewport:{width:1280,height:800}});
      const errors = await configure(page,engine,cpu,url);
      await page.goto(url+"/cosmos.html#andromeda",{timeout:60000});
      // This measures restoration at rest. An enabled camera is never at rest.
      const orbit=page.locator('#auto-orbit[aria-pressed="true"]');
      if (await orbit.isVisible()) await orbit.click();
      await page.evaluate(observe);
      await page.waitForFunction(()=>window.trace.length>2 && !document.querySelector("#sky-stage.flying"));
      const track = () => page.evaluate(()=>window.trace);
      const crop = async state => {
        const png = await page.screenshot({clip:{x:610,y:200,width:420,height:360}});
        await writeFile(resolve(out,id+"-"+state+".png"),png);
        return PNG.sync.read(png).data;
      };
      await page.waitForTimeout(400);
      const home=(await track()).at(-1);
      await page.mouse.move(792,302);
      for (let i=0;i<4;i++) await page.mouse.wheel(0,-200);
      await page.waitForTimeout(950);
      const zoom=(await track()).at(-1);
      assert.ok(zoom.width>home.width*2);
      const before=await crop("zoom");
      await page.evaluate(()=>{window.trace=[]});
      await page.keyboard.down("Shift");
      await page.mouse.down();
      for (let i=1;i<=20;i++) {
        await page.mouse.move(792+7*i,302+3*i);
        await page.waitForTimeout(18);
      }
      await page.mouse.up();
      await page.keyboard.up("Shift");
      await page.waitForTimeout(480);
      const trace=await track();
      const moved=trace.filter((f,i)=>i>0 && f.x!==trace[i-1].x);
      const settled=trace.at(-1);
      assert.ok(moved.length>4 && settled.x-zoom.x>115, id+" missed pan");
      const after=await crop("pan");
      const delta=after.reduce((s,v,i)=>s+Math.abs(v-before[i]),0)/after.length;
      assert.ok(delta>3,"pan failed to change pixels");
      const times=moved.map(f=>f.ms).sort((a,b)=>a-b);
      const peak=Math.max(...moved.map(f=>f.pixels));
      console.log(id,JSON.stringify({frames:moved.length,median:times[Math.floor(times.length/2)],
        max:times.at(-1),peak,restored:settled.pixels,delta}));
      if (!baseline) assert.ok(peak<180000 && settled.pixels>800000, id+" wrong moving or resting quality");
      assert.equal(settled.pixels,zoom.pixels);
      assert.deepEqual(errors,[]);
    } finally {await browser.close()}
  }
} finally {close()}
