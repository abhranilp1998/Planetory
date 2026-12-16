import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { chartStars } from "../../dist/discoveries.js";
import { hipparcos } from "../../dist/hipparcos-flags.js";
import { objects } from "../../dist/cosmic-objects.js";

const {url,close} = process.env.PAGES === "1"
  ? {url:"https://abhranilp1998.github.io/Planetory",close() {}} : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport:{width:320,height:640}, hasTouch:true, reducedMotion:"reduce",
      });
      const errors = await configure(page,engine,false,url);
      await page.goto(url + "/cosmos.html#sirius");
      const dialog = page.locator("dialog[open]");
      let count = 0;
      for (const {id,hip,name} of chartStars) {
        await page.evaluate(id => {location.hash=id;},id);
        await page.waitForFunction(name =>
          document.getElementById("sky-title")?.textContent===name &&
          !document.querySelector("#sky-stage.flying,.model-notice:not([hidden])"),name);
        await page.locator("#notes-open").tap();
        const overview = await dialog.innerText();
        assert.ok(overview.includes("HIP "+hip),name);
        if (hipparcos[hip]?.startsWith("2C"))
          assert.ok(overview.includes(hip===36850 ? "Two disks in Deep Sky" : "One illustrative disk"),name);
        if (["arcturus","castor","mizar","algol"].includes(id)) {
          assert.ok(overview.includes(objects.get(id).description),name);
          await page.screenshot({path:resolve(out,engine+"-"+id+".png")});
        }
        await dialog.locator(".oi-tabs button").filter({hasText:"Sources"}).tap();
        const link = dialog.locator('a.oi-ref[href$="hipId='+hip+'"]');
        assert.equal(await link.count(),1,name);
        assert.ok(await link.evaluate(a=>a.scrollWidth<=a.clientWidth+1),name);
        assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name);
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
        count++;
      }
      assert.deepEqual(errors,[]);
      assert.equal(count,101);
      console.log(engine,count,"chart profiles and ESA references");
    } finally { await browser.close(); }
  }
} finally {close();}
