// Observe the projected disk on real animation frames. Exercise the shipped
// wheel listener, not a second camera or a mock of the render loop.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1", baseline = process.env.BASELINE === "1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, {recursive:true});
const {url, close} = live
  ? {url:"https://abhranilp1998.github.io/Planetory", close(){}}
  : await serve();
const engines = process.argv.slice(2);

async function run(engine, cpu) {
  const browser = await launch(engine,cpu);
  const label = engine + (cpu ? "-cpu" : "-gl");
  const page = await browser.newPage({
    viewport:{width:1280,height:760}, hasTouch:true,
    deviceScaleFactor:cpu ? 1.5 : 1,
  });
  const errors = await configure(page,engine,cpu,url);
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(live ? 60000 : 15000);
  const shot = name => page.screenshot({path:resolve(out,label+"-"+name+".png"),scale:"css"});
  const earth = page.locator('.hit[data-id="earth"]:visible');
  const width = () => earth.evaluate(el => parseFloat(el.style.width));
  const wait = ms => page.waitForTimeout(ms);
  try {
    await page.goto(url+"/");
    await earth.waitFor();
    await wait(1200);
    const size = await width(), render = await probe(page);
    const at = {x:805,y:332};
    await page.mouse.move(at.x,at.y);
    await wait(300);
    await shot("before");
    await page.evaluate(point => {
      const disk = document.querySelector('.hit[data-id="earth"]');
      const main = document.querySelector("#main").getBoundingClientRect();
      const read = () => ({
        w:parseFloat(disk.style.width),
        x:main.left + parseFloat(disk.style.left),
        y:main.top + parseFloat(disk.style.top),
      });
      const a = read();
      window.trace = [];
      window.addEventListener("wheel", e => {
        window.delta = e.deltaY;
        const start = performance.now();
        const tick = stamp => {
          const b = read(), z = b.w/a.w;
          const error = Math.hypot(b.x + (point.x-a.x)*z - point.x, b.y + (point.y-a.y)*z - point.y);
          window.trace.push({ms:Math.round(stamp-start),z,error});
          if(stamp-start < 900) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, {capture:true, once:true});
    }, at);
    await page.mouse.wheel(0,-120);
    await wait(1000);
    const {delta,trace} = await page.evaluate(()=>({delta:window.delta,trace:window.trace}));
    const z = trace.at(-1).z, changes = new Set(trace.map(f=>f.z)).size - 1;
    const drift = Math.max(...trace.map(f=>f.error));
    const settle = trace.find(f=>f.z >= z-(z-1)*.01).ms;
    const peak = Math.max(...trace.map((f,i)=>f.z-(trace[i-1]?.z ?? 1)))/(z-1);
    const preview = await page.locator("#preview.shown").count();
    console.log(label,render,{delta,z,changes,settle,drift,peak,preview});
    await shot("zoom");
    if (baseline) return;
    assert.ok(changes >= 3 && settle < 430 && peak < .58,"uneven notch");
    assert.ok(trace.every((f,i)=>!i||f.z >= trace[i-1].z-1e-5));
    assert.ok(drift < 1 && z > 1.15 && z < 1.5);
    assert.equal(preview,0);
    await page.mouse.wheel(0,120);
    await wait(380);
    assert.ok(Math.abs((await width())-size)<.1);
    assert.equal(page.url(),url+"/");
    // Simulate one high-rate trackpad stream within a frame. Test line/page
    // conversion separately from Playwright's pixel-mode mouse.
    async function send(dy,count=1,mode=0,extra={}) {
      return page.evaluate(({dy,count,mode,extra})=>{
        const el = document.elementFromPoint(805,332);
        let consumed = 0;
        for(let i=0;i<count;i++) {
          const event = new WheelEvent("wheel",{bubbles:true,cancelable:true,
            clientX:805,clientY:332,deltaMode:mode,deltaY:dy,...extra});
          if (!el.dispatchEvent(event)) consumed++;
        }
        return consumed;
      },{dy,count,mode,extra});
    }
    assert.equal(await send(-60,1,0,{ctrlKey:true}),0);
    assert.equal(await send(-60,1,0,{metaKey:true}),0);
    assert.equal(await send(0,1,0,{deltaX:90}),0);
    // Chromium scales automation wheel deltas at 1.5 DPR. Reproduce the
    // measured CSS-pixel travel, independent of the input device units.
    assert.equal(await send(delta/64,64),64);
    await wait(340);
    assert.ok(Math.abs((await width())/size-z)<.002);
    await send(-100);
    await wait(60);
    await send(60);
    const reverse = await width();
    await wait(320);
    assert.ok((await width()) < reverse,"old inertia resisted reversal");
    await send(-100);
    await page.locator("#recenter").click();
    await wait(300);
    assert.ok(Math.abs((await width())-size)<.1,"continued after reset");
    await page.emulateMedia({reducedMotion:"reduce"});
    await send(-3,1,1);
    await wait(120);
    const line = await width();
    assert.ok(line > size*1.08 && line < size*1.12);
    await wait(150);
    assert.equal(await width(),line,"reduced motion kept easing");
    await send(-1,1,2);
    await wait(130);
    assert.ok((await width()) > line*1.3);
    await page.locator("#recenter").click();
    await wait(250);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.mouse.move(at.x,at.y);
    await page.mouse.wheel(0,120);
    await page.waitForURL("**/#/system/sol");
    await wait(1450);
    assert.equal(await page.locator("#preview.shown").count(), 0,
      "The previous view's wheel preview should not reopen over the map");
    const tag = page.locator('.body-tag[data-planet="earth"]:visible');
    const target = await tag.count() ? tag.first() : earth;
    const rect = await target.boundingBox();
    await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
    for (let i=0;i<Math.ceil(300/Math.abs(delta));i++) await page.mouse.wheel(0,-120);
    await page.waitForURL("**/#/local/earth");
    await wait(1400);
    assert.ok(Math.abs((await width())-size)<2,"coasted past Earth");
    await page.mouse.move(at.x,at.y);
    for (let i=0;i<Math.ceil(1200/Math.abs(delta));i++) await page.mouse.wheel(0,-120);
    await page.locator(".zoom-choice:not([hidden])").waitFor();
    await wait(430);
    assert.ok(page.url().endsWith("/local/earth"));
    await page.locator('[aria-label="Dismiss atmosphere suggestion"]').click();
    await page.locator("#recenter").click();
    await wait(280);
    if (engine === "chrome" && !cpu) {
      await page.setViewportSize({width:390,height:844});
      await wait(400);
      const box = await earth.boundingBox();
      const x = box.x+box.width/2, y = box.y+box.height/2;
      const session = await page.context().newCDPSession(page);
      for(const span of [25,32,42,58,72]){
        await session.send("Input.dispatchTouchEvent",{type:span===25?"touchStart":"touchMove",
          touchPoints:[{id:1,x:x-span,y},{id:2,x:x+span,y}]});
      }
      await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await wait(70);
      const end = await width();
      assert.ok(end > box.width*2.5);
      await wait(250);
      assert.equal(await width(),end);
      await shot("pinch");
    }
    assert.deepEqual(errors,[]);
    console.log(label,"reversal, reset, line/page, reduced motion, Earth → Sol → Earth, optional descent passed");
  } catch (err) {
    await shot("failure");
    console.error(label,page.url(),errors);
    throw err;
  } finally { await browser.close(); }
}
try {
  for (const engine of engines.length ? engines : ["chrome","firefox","webkit"]) {
    for (const cpu of [false,true]) await run(engine,cpu);
  }
} finally { close(); }
