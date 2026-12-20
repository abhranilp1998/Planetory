// Interactive paths from the real canvas strokes. No private scene access.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const {url, close} = live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const engines = process.argv.slice(2);

function trace() {
  const proto = CanvasRenderingContext2D.prototype;
  const current = new WeakMap();
  const matches = c => ["space","sky-canvas"].includes(c.canvas.id);
  for (const method of ["beginPath","moveTo","lineTo","stroke"]) {
    const original = proto[method];
    proto[method] = function(...args) {
      if (window.findOrbit && matches(this)) {
        if (method === "beginPath") current.set(this, []);
        else if (method === "stroke") {
          const line = current.get(this);
          if (line?.length > 32 && [0.8,0.85].some(v=>Math.abs(v-this.lineWidth)<0.001)) {
            const box = this.canvas.getBoundingClientRect();
            window.paths.push(line.map(([x,y])=>[x+box.x,y+box.y]));
          }
        } else current.get(this)?.push(args);
      }
      return original.apply(this,args);
    };
  }
}
async function route(page, deep, body = "sol") {
  await page.goto(url+(deep?"/cosmos.html#":body==="sol"?"/#/system/":"/#/local/")+body);
  await page.waitForSelector(deep?"#focus-object":".hit:visible");
  await page.waitForTimeout(1650);
}
async function paths(page) {
  await page.evaluate(()=>{window.paths=[];window.findOrbit=true;});
  await page.waitForFunction(()=>window.paths.length>=5);
  return page.evaluate(()=>{
    window.findOrbit=false;
    return window.paths.slice(0,8).flat().filter(([x,y])=>{
      const el=document.elementFromPoint(x,y);
      return x>innerWidth*.37 && x<innerWidth*.9 && y>innerHeight*.28 &&
        y<innerHeight*.71 && el && !el.closest(".hit,.body-tag,.map-pin,nav,#subject,.hero-frame");
    }).sort((a,b)=> b[1]-a[1]);
  });
}
async function check(engine) {
  const browser=await launch(engine);
  const page=await browser.newPage({viewport:{width:1280,height:760},hasTouch:true});
  page.setDefaultTimeout(6500);
  page.setDefaultNavigationTimeout(live?60000:15000);
  const errors=await configure(page,engine,false,url);
  await page.addInitScript(trace);
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
  const shot = name => page.screenshot({path:resolve(out,engine+"-"+name+".png")});
  const wait = ms => page.waitForTimeout(ms);
  const card = page.locator("#preview.shown");
  try {
    for(const deep of [false,true]){
      const view=deep?"deep":"explorer";
      await route(page,deep);
      const start=page.url();
      const candidates=await paths(page);
      assert.ok(candidates.length,view+" projected paths");
      let x, y;
      for (const pos of candidates.slice(0,15)){
        [x,y]=pos.map(Math.round);
        await page.mouse.move(x,y);
        await wait(320);
        if (await card.locator(".peek-follow").isVisible() &&
           (await card.innerText()).toLowerCase().includes("orbital path")) break;
      }
      assert.match(await card.innerText(),/orbital path/i);
      const name=await card.locator("strong").innerText();
      console.log(engine,view,x,y,name);
      assert.match(await card.innerText(),/Orbital period/i);
      await shot(view+"-path");
      const covered = await card.evaluate(el => {
        const box = el.getBoundingClientRect();
        return [...document.querySelectorAll(".map-pin[data-id],.hit[data-id]:not(.star-hit),.pin-label,.body-tag")].filter(node => {
          const r = node.getBoundingClientRect();
          return r.width && r.height && r.left < box.right && r.right > box.left &&
            r.top < box.bottom && r.bottom > box.top;
        }).map(node => node.dataset.id || node.textContent.trim());
      });
      console.log(engine, view, "overlapping system targets and labels", covered);
      if (process.env.BASELINE !== "1") assert.deepEqual(covered, []);

      const diameter=()=>page.locator("#focus-object").evaluate(el=>parseFloat(el.style.width));
      const width=deep?await diameter():1;
      await page.mouse.wheel(0,-120);
      await wait(680);
      assert.equal(await card.locator("strong").innerText(),name);
      for(let i=0;i<9;i++)await page.mouse.wheel(0,-120);
      await wait(630);
      assert.equal(page.url(),start);
      const zoom=deep?(await diameter())/width:parseFloat(await page.locator("#camera-value").textContent());
      console.log(engine,view,"path magnification",zoom);
      assert.ok(zoom>6);
      assert.equal(await card.locator("strong").innerText(),name,"anchored path after sustained zoom");
      await shot(view+"-detail");
      if (!deep) {
        const overlap = await card.evaluate(el => {
          const box = el.getBoundingClientRect();
          const zoom = document.querySelector("#camera-value").getBoundingClientRect();
          return zoom.width && zoom.height && box.left < zoom.right && box.right > zoom.left &&
            box.top < zoom.bottom && box.bottom > zoom.top;
        });
        assert.equal(overlap,false,"orbit preview clips the magnification");
      }
      // Move the pointer off the arc to the toolbar. Both button directions
      // must preserve its focus and leave the system selected.
      await page.locator(deep?"#closer":"#zoom-in").click();
      await wait(770);
      const manual=deep?(await diameter())/width:parseFloat(await page.locator("#camera-value").textContent());
      assert.ok(manual>zoom*1.25);
      assert.equal(page.url(),start);
      await page.locator(deep?"#wider":"#zoom-out").click();
      await wait(820);
      await page.mouse.move(x,y);
      await wait(465);
      assert.equal(await card.locator("strong").innerText(),name);
      for(let i=0;i<10;i++)await page.mouse.wheel(0,120);
      await wait(450);
      if (!deep) await page.locator("#camera-value").waitFor({state:"hidden"});
      assert.equal(page.url(),start);
      if(deep)assert.ok(Math.abs(await diameter()-width)<2);
      await page.mouse.move(x,y);
      await wait(480);
      await card.locator(".peek-actions button").first().click();
      await page.locator("#oi-name").waitFor();
      assert.ok((await page.locator("#oi-name").innerText()).includes(name));
      await page.keyboard.press("Escape");
      await wait(360);
      const sun=page.locator(deep?".map-pin[data-id=sun] .pin-label":".body-tag[data-planet=sun]");
      await sun.hover();
      await wait(450);
      assert.equal(await card.locator("strong").innerText(),"Sun");
      await card.locator(".peek-follow").click();
      await page.waitForURL("**"+(deep?"#sun":"#/local/sun"));
      await wait(1560);
      assert.equal(await card.count(),0);
      console.log(engine,view,"path info and Sun flight passed");
    }
    assert.deepEqual(errors,[]);
  }catch(e){await shot("error"); console.log(page.url(),errors); throw e;}
  finally{await browser.close()}
}
try{
  for(const engine of engines.length?engines:["chrome","webkit","firefox"])await check(engine);
}finally{close();}
