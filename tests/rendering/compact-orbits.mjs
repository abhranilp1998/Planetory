// Look for actual text intersections on several camera bearings.
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const live=process.env.PAGES==="1";
const {url,close}=live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const directory=resolve(process.env.RESULTS || "test-results");
await mkdir(directory,{recursive:true});
try {
  for (const engine of process.argv.slice(2)) {
    const browser=await launch(engine);
    try {
      const page=await browser.newPage({viewport:{width:320,height:640}, reducedMotion:"reduce"});
      const errors=await configure(page,engine,false,url);
      await page.goto(url+"/#/local/sun",{timeout:60000});
      await page.waitForFunction(()=>document.querySelector("#hero-title")?.innerText==="Sun");
      await page.evaluate(()=>document.fonts.ready);
      for (const [width,height] of [[320,640],[390,844],[844,390]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(350);
        const counts=[], collisions=[];
        for (let i=0;i<6;i++) {
          if (i) {
            const rect=await page.locator("#main").boundingBox();
            const x=rect.x+width*(width>540?.67:.46),y=rect.y+rect.height*(width>540?.48:.24);
            await page.mouse.move(x-22,y);
            await page.mouse.down();
            await page.mouse.move(x+23,y+(i%2?8:-7),{steps:5});
            await page.mouse.up();
            await page.waitForTimeout(215);
          }
          const result=await page.evaluate(()=>{
            const boxes=[];
            for (const selector of ["#hero-title","#hero-kicker","#hero-scale summary","#hero-copy",".view-tools","#angle"]) {
              const n=document.querySelector(selector);
              if (!n) continue;
              const range=document.createRange();
              range.selectNodeContents(n);
              const r=selector[0]==="#" && selector!=="#angle" ? range.getBoundingClientRect() : n.getBoundingClientRect();
              if (r.width) boxes.push([selector,r]);
            }
            const bad=[];
            const disk=document.querySelector('.hit[data-id="sun"]').getBoundingClientRect();
            const cx=disk.x+disk.width/2, cy=disk.y+disk.height/2;
            for (const [id,b] of boxes) {
              const dx=Math.max(0,b.left-cx,cx-b.right), dy=Math.max(0,b.top-cy,cy-b.bottom);
              if (Math.hypot(dx,dy)<disk.width/2) bad.push([id,"Sun"]);
            }
            const tags=[...document.querySelectorAll(".satellite-label:not([hidden])")];
            for(const n of tags){
              const r=n.getBoundingClientRect(), key=n.dataset.planet;
              for(const [id,b] of boxes){
                if(Math.min(b.right,r.right)>Math.max(b.left,r.left)+1 &&
                  Math.min(b.bottom,r.bottom)>Math.max(b.top,r.top)+1)bad.push([id,key]);
              }
              boxes.push([key,r]);
            }
            return {count:tags.length,bad};
          });
          counts.push(result.count);
          collisions.push(...result.bad);
          if(!i || result.bad.length)await page.screenshot({path:resolve(directory,engine+"-"+width+"-"+i+".png")});
        }
        console.log(engine,width,counts,JSON.stringify(collisions));
        assert.ok(counts.every(v=>v>=1));
        assert.deepEqual(collisions,[]);
      }
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally {close();}
