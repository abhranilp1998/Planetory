// Touch input through Chrome's protocol on emulated phones and tablets.
// The belt inspector is CPU-rasterized independently of WebGL.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const live = process.env.PAGES === "1";
const {url,close} = live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const browser=await launch("chrome");
try {
  for (const [width,height,number,models] of [
    [360,740,243,["ida","eros","bennu"]],
    [390,844,261,[]],
    [820,1180,90,["gaspra","vesta","phobos"]],
    [900,1200,370,[]],
    [1024,768,4,["mathilde","deimos"]],
  ]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
      deviceScaleFactor:2,reducedMotion:"reduce"});
    page.setDefaultTimeout(11000);
    page.setDefaultNavigationTimeout(live?80000:25000);
    const errors=await configure(page,"chrome",false,url);
    await page.addInitScript(()=>{
      window.rockFrames=[];
      const prototype=CanvasRenderingContext2D.prototype;
      for (const method of ["drawImage","putImageData"]) {
        const original=prototype[method];
        prototype[method]=function(src,...args){
          if (this.canvas.matches(".enc-model canvas") ||
              (this.canvas.id==="sky-canvas" && src instanceof HTMLCanvasElement && args.length===4 &&
               !document.querySelector("dialog[open]") && src.width*src.height>125000 && src.width*src.height<=812000))
            window.rockFrames.push([method,src.width*src.height,performance.now()]);
          return original.call(this,src,...args);
        };
      }
    });
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,points=[])=>cdp.send("Input.dispatchTouchEvent",{
      type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y})),
    });
    const shot=name=>page.screenshot({path:resolve(out,"rock-touch-"+width+"-"+name+".png"),scale:"css"});
    const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
    async function dragAndPinch(node,pinching) {
      const rect=await node.boundingBox();
      const x=rect.x+rect.width/2, y=rect.y+rect.height/2;
      assert.ok(x>=66 && x<width-66 && y>=20 && y<height-30,JSON.stringify(rect));
      for(let i=0;i<=8;i++){
        const d=18+5*i;
        await touch(i?"touchMove":"touchStart",pinching ? [[x-d,y],[x+d,y]] : [[x-24+7*i,y+3*i]]);
        await page.waitForTimeout(20);
      }
      await touch("touchEnd");
      await settle();
    }
    const figure=page.locator("dialog[open] .enc-model");
    const canvas=figure.locator('canvas[aria-busy="false"][tabindex="0"]');
    const sample=()=>canvas.evaluate(c=>{
      const data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      const pixels=[];
      for(let i=1;i<data.length;i+=4*61) pixels.push(data[i]);
      return pixels;
    });
    const diff=(a,b)=>a.reduce((total,v,i)=>total+(Math.abs(v-b[i])>6),0);
    const button=name=>figure.getByRole("button",{name,exact:true});
    try {
      await page.goto(url+"/cosmos.html#sol?belt="+number);
      await canvas.waitFor();
      await button("Expand 3D view").tap();
      await settle();
      const original=await sample();
      await dragAndPinch(canvas,true);
      const zoomed=await sample();
      assert.ok(await button("Zoom in").isDisabled(),"pinch did not reach 2.4×");
      assert.equal(zoomed.length,original.length);
      assert.ok(diff(original,zoomed)>100);
      await shot("inspector");
      await page.evaluate(()=>window.rockFrames=[]);
      await dragAndPinch(canvas,false);
      const frames=await page.evaluate(()=>window.rockFrames);
      const draft=frames.filter(f=>f[0]==="drawImage");
      assert.ok(draft.length>=2 && draft.every(f=>f[1]<=141000),JSON.stringify(frames));
      assert.equal(frames.at(-1)[0],"putImageData");
      assert.ok(frames.at(-1)[1]>draft[0][1]);
      const gaps=draft.slice(1).map((f,i)=>Math.round(f[2]-draft[i][2]));
      console.log(width,"preview area",draft[0][1],"settled",frames.at(-1)[1],"event-driven ms",gaps);
      const turned=await sample();
      assert.ok(diff(zoomed,turned)>100);
      const lamp = figure.getByRole("slider", { name: "Sun angle" });
      await page.evaluate(()=>window.rockFrames=[]);
      await lamp.focus();
      for (let step=0;step<6;step++) await lamp.press("PageUp");
      await page.waitForFunction(()=>window.rockFrames.at(-1)?.[0]==="putImageData");
      const lighting = await page.evaluate(()=>window.rockFrames);
      assert.ok(lighting.some(([type,size])=>type==="drawImage" && size<=141000));
      assert.ok(diff(turned,await sample())>100);
      for (let step=0;step<6;step++) await lamp.press("PageDown");
      await page.waitForTimeout(175);
      await settle();
      assert.equal(diff(turned,await sample()),0);
      await button("Geometry only").tap();
      await settle();
      assert.ok(diff(turned,await sample())>50);
      await button("Geometry only").tap();
      await button("Reset view").tap();
      await settle();
      const final=await sample();
      assert.equal(original.length,final.length);
      assert.equal(diff(original,final),0);
      await button("Restore 3D view").tap();
      console.log(width,"belt",number,"zoom and drag samples",diff(original,zoomed),diff(zoomed,turned),"reset exact");
      for(const id of models) {
        await page.goto(url+"/cosmos.html#"+id);
        const target=page.locator("#focus-object");
        await target.waitFor();
        await page.waitForFunction(id=>document.querySelector("#sky-title")?.textContent.toLowerCase()===id &&
          !document.querySelector("#sky-stage.flying,.model-notice:not([hidden])"),id,{timeout:24000});
        await settle();
        const small=await target.boundingBox();
        await page.evaluate(()=>window.rockFrames=[]);
        await dragAndPinch(target,true);
        await page.waitForTimeout(380);
        const big=await target.boundingBox();
        assert.ok(big.width>small.width*1.6,id+" zoom "+big.width+"/"+small.width);
        await dragAndPinch(target,false);
        await page.waitForFunction(()=>{
          const preview=window.rockFrames.findIndex(f=>f[1]>=130000 && f[1]<141000);
          return preview>=0 && window.rockFrames.slice(preview+1).some(f=>f[1]>350000);
        },null,{timeout:3000}).catch(()=>{});
        const areas=await page.evaluate(()=>window.rockFrames.map(f=>f[1]));
        const preview=areas.findIndex(area=>area>130000 && area<141000);
        assert.ok(preview>=0 && areas.slice(preview+1).some(area=>area>350000),id+" scene buffers "+areas.slice(0,25));
        await shot(id);
        assert.equal(await page.locator("dialog[open]").count(),0,id+" opened a dialog");
        await page.locator("#center").tap();
        await page.waitForTimeout(480);
        assert.ok(Math.abs((await target.boundingBox()).width-small.width)<2,id+" reset");
        console.log(width,id,"magnified",(big.width/small.width).toFixed(2),"and reset");
      }
      assert.deepEqual(errors,[]);
    } catch(error) {
      await shot("failure");
      console.error(width,page.url(),errors);
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); close(); }
