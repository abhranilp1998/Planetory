import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir } from "node:fs/promises";
const {url,close} = await serve();
const out = process.env.RESULTS || "test-results";
await mkdir(out,{recursive:true});
const engines = process.argv.slice(2);
try {
  for(const engine of engines.length?engines:["chrome","webkit","firefox"]) {
    const browser=await launch(engine);
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"no-preference"});
    const errors=await configure(page,engine,false,url);
    page.setDefaultTimeout(15000);
    const toggle=page.locator("#auto-orbit");
    async function touchTargets() {
      const measurements = () => toggle.evaluate(button => {
        const r=button.getBoundingClientRect();
        const hit=[.08,.5,.92].every(x=>[.08,.5,.92].every(y=>
          button.contains(document.elementFromPoint(r.x+x*r.width,r.y+y*r.height))));
        const overlap=[...document.querySelectorAll(".object-actions > *, .hero-actions > *, #credits button, .switches button")]
          .filter(el=>el!==button).some(el=>{
            const b=el.getBoundingClientRect();
            return b.width && b.height && b.left<r.right-1 && b.right>r.left+1 &&
              b.top<r.bottom-1 && b.bottom>r.top+1;
          });
        return {hit,overlap,w:Math.round(r.width),h:Math.round(r.height),
          x:Math.round(r.x),y:Math.round(r.y)};
      });
      for (const [width,height] of [[320,568],[360,640],[568,320],[844,390],[768,1024],[390,844]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(180);
        const before=await measurements();
        assert.ok(before.hit&&!before.overlap&&before.w>=44&&before.h>=44,
          engine+" "+page.url()+" "+width+" "+JSON.stringify(before));
        await toggle.tap();
        assert.deepEqual(await measurements(),before,engine+" button moved at "+width);
        await toggle.tap();
      }
    }
    async function observe(deep) {
      await toggle.waitFor();
      await page.evaluate(async deep=>{
        const Class = deep?(await import("./cosmic-scene.js")).CosmicScene:(await import("./scene.js")).Scene;
        const method=deep?"draw":"paintFrame";
        const original=Class.prototype[method];
        Class.prototype[method]=function(...args) {
          window.pose={yaw:this.yaw,reduced:this.reduced.matches,spin:this.autoOrbit,id:(deep?this.node:this.body).id};
          return original.apply(this,args);
        };
      },deep);
    }
    async function turning(id,active) {
      await page.waitForFunction(id=>window.pose?.id===id,id);
      await page.locator('#auto-orbit[aria-pressed="'+active+'"]').waitFor();
      assert.equal(await toggle.getAttribute("aria-label"),"Auto-rotate camera");
      assert.match(await toggle.getAttribute("aria-description"),active ? /^Pause/ : /^Start/);
      await page.waitForTimeout(1100);
      const first=await page.evaluate(()=>window.pose.yaw);
      await page.waitForTimeout(520);
      const last=await page.evaluate(()=>window.pose.yaw);
      assert.equal(Math.abs(first-last)>0.002,active,engine+" "+id+" "+first+" → "+last);
    }
    try {
      await page.goto(url+"/#/local/earth");
      await observe(false);
      await turning("earth",true);
      await touchTargets();
      await page.locator("#zoom-in").tap();
      await turning("earth",true);
      await page.locator('#planet-list [data-planet="saturn"]').first().tap();
      await turning("saturn",true);
      await page.screenshot({path:out+"/"+engine+"-saturn-auto.png"});
      await toggle.tap();
      await turning("saturn",false);
      await page.goto(url+"/cosmos.html#earth");
      await observe(true);
      await turning("earth",false);
      await toggle.tap();
      await turning("earth",true);
      await page.locator("#closer").tap();
      await turning("earth",true);
      await page.goto(url+"/cosmos.html#saturn");
      await turning("saturn",true);
      for(const id of ["sun","moon","bennu","saturn"]) {
        await page.goto(url+"/cosmos.html#"+id);
        await turning(id,true);
      }
      await page.goto(url+"/cosmos.html#andromeda");
      await turning("andromeda",true);
      await touchTargets();
      await page.goto(url+"/cosmos.html#saturn");
      await page.emulateMedia({reducedMotion:"reduce"});
      await turning("saturn",false);
      await page.goto(url+"/#/planet/earth");
      await observe(false);
      await turning("earth",false);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await turning("earth",true);
      await page.goto(url+"/cosmos.html#sol?belt=358");
      const preview=page.locator("dialog[open] .enc-model");
      const pixels=()=>preview.locator("canvas").first().evaluate(el=>el.toDataURL());
      const pause=preview.getByRole("button",{name:"Pause motion"});
      await pause.waitFor();
      await preview.locator('canvas[aria-busy="false"]').first().waitFor();
      const start=await pixels();
      await page.waitForTimeout(500);
      assert.ok(start!==await pixels(),"belt model spins by default");
      await pause.tap();
      await page.waitForTimeout(250);
      const still=await pixels();
      await page.waitForTimeout(500);
      assert.ok(still===await pixels(),"belt model pause");
      await preview.getByRole("button",{name:"Play motion"}).tap();
      await page.waitForTimeout(500);
      assert.ok(still!==await pixels(),"belt model resumes");
      assert.deepEqual(errors,[]);
      console.log(engine,"auto-rotate, touch zoom, pause across viewers and reduced motion passed");
    } catch(error) {
      console.log(page.url(),errors);
      await page.screenshot({path:out+"/"+engine+"-rotation-failure.png"});
      throw error;
    } finally { await browser.close(); }
  }
} finally {close();}
