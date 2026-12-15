// Responsive inspector checks with isolated browser profiles. Set PAGES=1 for deployment checks.
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const {url,close}=process.env.PAGES==="1" ? {url:"https://abhranilp1998.github.io/Planetory",close() {}} : await serve();
try {
  for (const [engine,cpu,width,height,dpr,n] of [
    ["chrome",false,1440,900,1,92],
    ["webkit",false,390,844,2,358],
    ["chrome",true,320,640,2,288],
    ["firefox",true,844,390,1,90],
  ]) {
    if (engines.length && !engines.includes(engine)) continue;
    const browser=await launch(engine,cpu);
    try {
      const page=await browser.newPage({
        viewport:{width,height},deviceScaleFactor:dpr,
        reducedMotion:"reduce",hasTouch:width<500,
      });
      const errors=await configure(page,engine,cpu,url);
      await page.goto(url+"/cosmos.html#sol?belt="+n);
      const canvas=page.locator('dialog[open] .enc-model canvas[aria-busy="false"]');
      await canvas.waitFor({state:"visible"});
      const dialog=page.locator("dialog[open]");
      const frame=await canvas.boundingBox();
      const clip=await dialog.boundingBox();
      assert.ok(frame.width>200 && frame.height>135);
      assert.ok(clip.x>=-1 && clip.x+clip.width<=width+1);
      const shot=part=>page.screenshot({path:resolve(out,"rock-"+width+"-"+part+".png"),clip,scale:"css"});
      await shot("opening");
      await dialog.getByRole("button",{name:"Expand 3D view"}).click();
      const settle=()=>canvas.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
      await settle();
      const big=await canvas.boundingBox();
      assert.ok(big.width>frame.width && big.height>frame.height, JSON.stringify({frame,big}));
      assert.ok(big.x>=0 && big.x+big.width<=width+1 && big.y+big.height<=height);
      await page.screenshot({path:resolve(out,"rock-"+width+"-expanded.png"),scale:"css"});
      const play=dialog.getByRole("button",{name:"Play motion"});
      await play.click();
      await canvas.evaluate(el=>new Promise((resolve,reject)=>{
        const ctx=el.getContext("2d");
        const sample=()=>ctx.getImageData(0,Math.floor(el.height/2),el.width,1).data;
        const a=sample();
        let count=0;
        function change(){
          if(sample().some((x,i)=>Math.abs(a[i]-x)>5)) return resolve();
          if(++count>=35) return reject(new Error("Playback did not move"));
          requestAnimationFrame(change);
        }
        requestAnimationFrame(change);
      }));
      await dialog.getByRole("button",{name:"Pause motion"}).click();
      if (cpu) await page.keyboard.press("Escape");
      else await dialog.getByRole("button",{name:"Restore 3D view"}).click();
      await dialog.getByRole("button",{name:"Expand 3D view"}).waitFor({state:"visible",timeout:3000});
      await settle();
      assert.equal((await canvas.boundingBox()).width,frame.width);
      const options=dialog.locator(".enc-options");
      const angle=options.getByLabel("Sun angle");
      await angle.press("End");
      await angle.press("Home");
      assert.equal(await angle.inputValue(),"-130");
      const mode=options.getByRole("button",{name:"Geometry only"});
      await mode.click();
      assert.equal(await mode.getAttribute("aria-pressed"),"true");
      await dialog.locator(".enc-science summary").click();
      const plot=dialog.locator(".enc-science input").first();
      await plot.press("End");
      assert.equal(await plot.inputValue(),await plot.getAttribute("max"));
      await shot("data");
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(errors,[]);
      console.log(engine,width,height,"passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
