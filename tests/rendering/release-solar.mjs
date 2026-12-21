// PAGES=1 exercises the published Explorer and Deep Sky without test-only markup.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const live = process.env.PAGES==="1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const {url,close} = live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome");
try {
  for (const engine of engines) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({reducedMotion:"reduce",hasTouch:true});
      const errors = await configure(page,engine,false,url);
      const shot = name=>page.screenshot({path:resolve(out,"release-solar-"+engine+"-"+name+".png")});
      page.setDefaultTimeout(live ? 45000 : 12000);
      let count = 0;
      for (const [width,height] of [[320,568],[320,640],[360,640],[375,667],[390,740],[390,844],[491,914],[844,390],[1366,820]]) {
        // End the previous batch on Mercury. Sample the FIRST landscape
        // ResizeObserver delivery, before a later idle refresh can mask
        // a stretched WebGL canvas under reduced motion.
        if (width===844) await page.evaluate(()=>{
          const main = document.querySelector("#main");
          const observer = new ResizeObserver(()=>{
            if (innerWidth!==844) return;
            const space = document.querySelector("#space");
            const worlds = document.querySelector("#worlds");
            const gl = worlds.getContext("webgl");
            window.solarResize = (gl ? [space,worlds] : [space]).map(c=>{
              const r = c.getBoundingClientRect();
              return [c.id,c.width,c.height,r.width,r.height];
            });
            observer.disconnect();
          });
          observer.observe(main);
        });
        await page.setViewportSize({width,height});
        if (width===844) {
          await page.waitForFunction(()=>window.solarResize);
          const layers = await page.evaluate(()=>window.solarResize);
          for (const [id,w,h,cw,ch] of layers)
            assert.ok(Math.abs((w/h)/(cw/ch)-1)<.01,id+" stretched "+w+"×"+h+" to "+cw+"×"+ch);
        }
        for (const [path,name,value] of [
          ["local/earth","Earth","12,756 km"],
          ["local/moon","Moon","3,475 km"],["local/sun","Sun","4.6 billion years"],
          ["planet/neptune","Neptune","60,189 days"],["planet/mercury","Mercury","4,881 km"],
        ]) {
          await page.goto(url+"/#/"+path);
          await page.waitForFunction(name=>document.querySelector("#hero-title")?.textContent===name,name);
          await page.waitForFunction(()=>!document.querySelector(".model-notice:not([hidden])"));
          await page.evaluate(async()=>{
            await document.fonts.ready;
            for (let i=0;i<6;i++) await new Promise(requestAnimationFrame);
          });
          const stats = await page.locator("#hero-facts").evaluate(el=>({
            text:el.textContent,
            clipping:[el,...el.querySelectorAll("div,span")].filter(item=>{
              const r = item.getBoundingClientRect();
              return r.width && (r.left < -1 || r.right > innerWidth+1 || item.scrollWidth>item.clientWidth+1);
            }).map(node=>node.textContent),
          }));
          assert.ok(stats.text.includes(value),path+" "+stats.text);
          assert.deepEqual(stats.clipping,[],width+"px "+path+" "+stats.clipping);
          if (path.startsWith("planet/")) assert.match(stats.text,/Equatorial diameter.*Sidereal orbit/);
          if (width===320 || name==="Mercury") await shot(width+"-"+height+"-"+name);
          if ((width <= 540 && path.startsWith("local/")) ||
              (width===844 && path.startsWith("planet/"))) {
            const overlap = await page.evaluate(id => {
              const disk=document.querySelector('.hit[data-id="'+id+'"]').getBoundingClientRect();
              const cx=disk.x+disk.width/2, cy=disk.y+disk.height/2;
              return [".view-tools","#angle","#hero-kicker"].filter(selector=>{
                const node=document.querySelector(selector);
                const r=node.getBoundingClientRect();
                const dx=Math.max(r.left-cx,0,cx-r.right);
                const dy=Math.max(r.top-cy,0,cy-r.bottom);
                return r.width && Math.hypot(dx,dy)<disk.width/2;
              });
            },path.split("/")[1]);
            assert.deepEqual(overlap,[],width+"×"+height+" "+name+" overset "+overlap);
            if (width<=540) {
              const button=page.locator('.hit[data-id="'+path.split("/")[1]+'"]');
              assert.ok((await button.boundingBox()).width>=43.9,name+" hit target too small");
            }
          }
          count++;
        }
      }
      await page.setViewportSize({width:320,height:640});
      await page.goto(url+"/cosmos.html#mercury");
      await page.locator("#notes-open").tap();
      const dialog = page.locator("dialog[open]");
      assert.match(await dialog.innerText(),/4,881 km/);
      for (const tab of ["Compare","Sources"]) {
        await dialog.locator(".oi-tabs button").filter({hasText:tab}).tap();
        assert.match(await dialog.innerText(),tab==="Compare" ? /equatorial diameters/ : /2,440\.53 km.*2,439\.4 km/s);
        assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await shot("320-"+tab);
      }
      assert.deepEqual(errors,[]);
      console.log(engine,count,"Explorer labels and Mercury comparison and sources at 320 px");
    } finally {await browser.close();}
  }
} finally {close();}
