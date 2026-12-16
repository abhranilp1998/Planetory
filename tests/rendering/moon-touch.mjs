// Pinch and drag on a real Chrome page, using emulated touch and DPR.
// Compare model pixels in the central portion, excluding HTML labels.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { moonRadii } from "../../dist/moon-geometry.js";

const live = process.env.PAGES==="1";
const {url,close}=live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const out=resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const ids=Object.keys(moonRadii);
function difference(a,b) {
  assert.equal(a.length,b.length);
  let total=0;
  for (let i=0;i<a.length;i+=4) total+=Math.abs(a[i+1]-b[i+1]);
  return 4*total/a.length;
}
try {
  for (const [width,height,cpu,bodies] of [
    [360,740,false,ids.slice(0,6)],
    [820,1180,true,ids.slice(6)],
  ]) {
    const browser=await launch("chrome",cpu);
    try {
      const page=await browser.newPage({viewport:{width,height},isMobile:true,
        deviceScaleFactor:2,hasTouch:true,reducedMotion:"reduce"});
      const errors=await configure(page,"chrome",cpu,url);
      const client=await page.context().newCDPSession(page);
      const touch=(type,points=[])=>client.send("Input.dispatchTouchEvent",{
        type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y})),
      });
      await page.goto(url+"/cosmos.html#"+bodies[0],{timeout:65000});
      for(const id of bodies) {
        await page.evaluate(key=>location.hash=key,id);
        await page.waitForFunction(key=>document.querySelector("#sky-title")?.textContent.toLowerCase()===key &&
          document.querySelector('.model-texture-notice[data-state="ready"]') &&
          !document.querySelector(".model-notice:not([hidden])"),id);
        const target=page.locator("#focus-object");
        const base=await target.boundingBox();
        const x=base.x+base.width/2,y=base.y+base.height/2;
        const size=Math.floor(base.width*.64);
        const clip={x:Math.round(x-size/2),y:Math.round(y-size/2),width:size,height:size};
        const pixels=async()=> {
          await page.waitForTimeout(370);
          return PNG.sync.read(await page.screenshot({clip,scale:"css"})).data;
        };
        const original=await pixels();
        for(let i=0;i<=6;i++) {
          const offset=20+i*5;
          await touch(i?"touchMove":"touchStart",[[x-offset,y],[x+offset,y]]);
        }
        await touch("touchEnd");
        const zoomed=await pixels();
        const ratio=(await target.boundingBox()).width/base.width;
        assert.ok(ratio>1.7 && difference(original,zoomed)>1,id+" pinch "+ratio);
        for(let i=0;i<=7;i++)
          await touch(i?"touchMove":"touchStart",[[x-42+12*i,y-25+7*i]]);
        await touch("touchEnd");
        const rotated=await pixels();
        const movement=difference(zoomed,rotated);
        assert.ok(movement>.08,id+" no visible drag "+movement);
        assert.equal(await page.locator("dialog[open]").count(),0);
        await page.screenshot({path:resolve(out,id+"-touch.png"),scale:"css"});
        await page.locator("#center").tap();
        const reset=await pixels();
        assert.ok(Math.abs((await target.boundingBox()).width-base.width)<2,id+" zoom reset");
        const error=difference(original,reset);
        assert.ok(error<1.2,id+" reset drift "+error);
        console.log(width,id,"pinch",ratio.toFixed(2),"drag",movement.toFixed(2),"reset",error.toFixed(2));
      }
      assert.deepEqual(errors,[]);
    } finally {await browser.close();}
  }
} finally { close(); }
