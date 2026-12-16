// Actual contrast in the rendered scene at several scales, independent of
// projection coordinates. Hold the clock and turn off autonomous animation.
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const live = process.env.PAGES === "1";
const {url, close} = live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, {recursive:true});
const engines = process.argv.slice(2);
const ids = ["universe","local-group","milky-way","solar-neighborhood","sol","sun","saturn","triton",
  "vesta","trappist-1","trappist-1-e","polaris","pleiades","star-chart","night-sky","tarantula",
  "sn-1987a","crab-pulsar","sgr-a","m87-star","fields","hudf","lambda-cdm"];
function diff(a,b) {
  let sum = 0;
  for (let i=0;i<a.length;i++) if (i%4 !== 3) sum += Math.abs(a[i]-b[i]);
  return sum/(a.length*0.75);
}
try {
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    const page = await browser.newPage({viewport:{width:1220,height:800},reducedMotion:"reduce"});
    const errors = await configure(page,engine,false,url);
    const failed = [];
    try {
      await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
      const capture = async () => await page.screenshot({clip:{x:460,y:150,width:590,height:455}});
      for (const id of ids) {
        const route = url+"/cosmos.html#"+id;
        await page.goto(route,{timeout:60000});
        await page.waitForFunction(() => document.querySelector("#sky-title")?.textContent &&
          !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"));
        await page.mouse.move(765,310);
        await page.waitForTimeout(420);
        await page.mouse.move(301,43);
        await page.waitForTimeout(220);
        const before = PNG.sync.read(await capture()).data;
        await page.mouse.move(765,310);
        await page.mouse.wheel(0,-145);
        await page.waitForTimeout(320);
        const zoom = PNG.sync.read(await capture()).data;
        await page.mouse.wheel(0,145);
        await page.waitForTimeout(320);
        const back = PNG.sync.read(await capture()).data;
        const moved=diff(before,zoom), reset=diff(before,back);
        console.log(engine,id,"zoom",moved.toFixed(2),"return",reset.toFixed(2));
        if (page.url()!==route || moved<0.3 || reset > Math.max(2,moved*0.4)) {
          failed.push(id);
          await page.screenshot({path:resolve(out,engine+"-"+id+"-failure.png")});
        }
      }
      assert.deepEqual(errors,[]);
      assert.deepEqual(failed,[]);
    } finally {await browser.close()}
  }
} finally {close()}
