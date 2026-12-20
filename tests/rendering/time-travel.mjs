import assert from "node:assert/strict";
import {launch,configure} from "./browsers.mjs";
import {serve} from "./server.mjs";
import {mkdir} from "node:fs/promises";
const {url,close}=await serve();
const out=process.env.RESULTS||"test-results";
await mkdir(out,{recursive:true});
const engines=process.argv.slice(2);
try {
  for(const engine of engines.length?engines:["chrome","webkit","firefox"]) {
    const browser=await launch(engine);
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    const errors=await configure(page,engine,false,url);
    try {
      await page.goto(url+"/#/planet/earth");
      for (const date of ["1800-01-01","2027-04-23","2050-12-31"]) {
        await page.locator("#time-toggle").tap();
        await page.locator("#orbit-date").fill(date);
        assert.ok(await page.locator("#time-panel").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await page.locator("#seek-date button").tap();
        await page.waitForURL("**/#/system/sol");
        await page.locator(".map-mode").waitFor();
        assert.equal(await page.locator("#time-badge").innerText(),"PAUSED");
        assert.equal(await page.locator("#panel-date").getAttribute("datetime"),date+"T00:00:00.000Z");
      }
      await page.locator("#time-toggle").tap();
      await page.screenshot({path:out+"/"+engine+"-date.png"});
      await page.locator("#return-now").tap();
      assert.equal(await page.locator("#time-badge").innerText(),"LIVE");
      assert.deepEqual(errors,[]);
      console.log(engine,"1800, 2027, 2050 and live return passed");
    } catch(e) {
      console.log(page.url(),errors);
      await page.screenshot({path:out+"/"+engine+"-date-failure.png"});
      throw e;
    } finally {await browser.close();}
  }
} finally {close();}
