import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir } from "node:fs/promises";
const {url,close}=await serve();
const out=process.env.RESULTS || "test-results";
await mkdir(out,{recursive:true});
const engines=process.argv.slice(2);
try {
  for(const engine of engines.length?engines:["chrome","webkit","firefox"]) {
    const browser=await launch(engine);
    const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:"reduce",hasTouch:true});
    const errors=await configure(page,engine,false,url);
    page.setDefaultTimeout(13000);
    try {
      for(const path of ["/contents.html#collections","/atmosphere.html#mesosphere","/cosmos.html#earth"]) {
        await page.goto(url+path);
        await page.locator("#atlas-startup").waitFor({state:"detached"});
        await page.keyboard.press("Tab");
        await page.locator(".atlas-skip:focus").waitFor();
        await page.keyboard.press("Enter");
        await page.locator("main:focus").waitFor();
        assert.equal(page.url(),url+path);
        await page.evaluate(()=>document.documentElement.style.fontSize="150%");
        const trigger=page.locator('[data-atlas-open="search"]').first();
        await trigger.focus();
        await page.keyboard.press("Enter");
        const input=page.getByRole("searchbox",{name:"Search the atlas"});
        await input.fill("moon");
        await page.locator(".atlas-result-state").filter({hasText:/match/}).waitFor();
        await input.press("ArrowDown");
        await page.locator("#atlas-search-results a:focus").waitFor();
        await page.keyboard.press("End");
        await page.keyboard.press("Home");
        await page.keyboard.press("ArrowUp");
        assert.ok(await input.evaluate(el=>el===document.activeElement));
        assert.ok(await page.locator(".atlas-quick").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await page.keyboard.press("Escape");
        await page.locator('[data-atlas-open="search"]:focus').waitFor();
      }
      await page.goto(url+"/atmosphere.html#mesosphere");
      const ascend=page.locator("#ascend"), descend=page.locator("#descend");
      await page.locator('[data-layer="mesosphere"][aria-current="step"]').waitFor();
      assert.match(await ascend.getAttribute("aria-description"),/Thermosphere/);
      assert.match(await descend.getAttribute("aria-description"),/Stratosphere/);
      await ascend.press("Enter");
      await page.waitForURL("**#thermosphere");
      assert.match(await descend.getAttribute("aria-description"),/Mesosphere/);
      await ascend.press("Space");
      await page.waitForURL("**#exosphere");
      assert.ok(await ascend.isDisabled());
      assert.equal(await ascend.getAttribute("aria-description"),null);
      await page.goto(url+"/cosmos.html#earth");
      await page.evaluate(()=>document.documentElement.style.fontSize="150%");
      const spin=page.getByRole("button",{name:"Auto-rotate camera",exact:true});
      await spin.press("Space");
      assert.equal(await spin.getAttribute("aria-pressed"),"true");
      await spin.press("Enter");
      assert.equal(await spin.getAttribute("aria-pressed"),"false");
      assert.ok(await spin.evaluate(el=>el===document.activeElement));
      const enter=async id=>{
        await page.locator(id).focus();
        await page.keyboard.press("Enter");
      };
      await enter("#neighbors");
      await page.waitForURL("**#moon");
      await enter("#notes-open");
      await page.locator("dialog[open]").first().waitFor();
      await page.keyboard.press("Escape");
      await page.locator("#notes-open:focus").waitFor();
      await enter("#enter-object");
      await page.waitForURL("**#earth");
      assert.deepEqual(errors,[]);
      console.log(engine,"skip, large search, focus return, keyboard Moon trip passed");
    } catch(error) {
      console.log(page.url(),errors,await page.evaluate(()=>document.activeElement.outerHTML.slice(0,120)));
      await page.screenshot({path:out+"/"+engine+"-accessibility-failure.png"});
      throw error;
    } finally {await browser.close();}
  }
} finally {close();}
