import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const engines = process.argv.slice(2);
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines.length ? engines : ["chrome", "firefox", "webkit"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ reducedMotion: "reduce", viewport: {width:390,height:844} });
      const errors = await configure(page, engine, false, url);
      await page.addInitScript(() => {
        window.fixes = [];
        Object.defineProperty(navigator, "geolocation", {get() {
          if (window.denied) throw new Error("Disabled by browser");
          return { getCurrentPosition(ok, fail, options) {
            window.fixes.push(options);
            ok({coords:{latitude:12.34567,longitude:-23.45678,accuracy:0}});
          }};
        }});
      });
      await page.goto(url + "/atmosphere.html");
      await page.locator(".descent-location summary").click();
      assert.deepEqual(await page.evaluate(() => window.fixes), []);
      await page.evaluate(() => window.denied = true);
      await page.locator("#use-location").click();
      assert(await page.locator("#use-location").isEnabled());
      assert.match(await page.locator("#target-status").textContent(), /unavailable/);
      await page.evaluate(() => window.denied = false);
      await page.locator("#use-location").click();
      assert.equal(await page.evaluate(() => window.fixes[0].enableHighAccuracy), false);
      assert.equal(await page.inputValue("#target-lat"), "12.35");
      assert.equal(await page.inputValue("#target-lon"), "-23.46");
      assert.doesNotMatch(page.url() + await page.locator("body").innerText(), /12\.3|23\.4/);
      for (const [path,file] of [["local/phobos","small-bodies"],["system/kepler-90","measured-systems"],["local/capella","discoveries"]]) {
        await page.goto(url + "/#/" + path);
        await page.locator("#feedback").click();
        const href = await page.locator('[data-feedback="edit"]').getAttribute("href");
        assert(href.endsWith("/dist/" + file + ".js"), path + " " + href);
        await page.keyboard.press("Escape");
        await page.locator("#developer-feedback").waitFor({state:"hidden"});
      }
      assert.deepEqual(errors, []);
      console.log(engine, "synthetic geolocation, synchronous denial and contextual feedback passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
