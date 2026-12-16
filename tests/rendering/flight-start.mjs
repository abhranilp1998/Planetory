import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const engines = process.argv.slice(2);
const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines.length ? engines : ["chrome", "webkit", "firefox"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, reducedMotion: "reduce",
      });
      page.setDefaultTimeout(15000);
      const errors = await configure(page, engine, false, url);
      let release;
      const blocked = new Promise((resolve) => { release = resolve; });
      await page.route("**/atmosphere.js?*", async (request) => {
        await blocked;
        await request.abort();
      }, { times: 1 });
      await page.goto(url + "/atmosphere.html", {waitUntil:"commit"});
      await page.locator("#descent-title").waitFor();
      const descend = page.locator("#descend");
      assert(await descend.isDisabled());
      assert(await page.locator("#ascend").isDisabled());
      await page.getByText("Preparing flight…").waitFor();
      release();
      await page.waitForLoadState("load");
      assert(await descend.isDisabled());
      await page.getByRole("link", {name:"Restart flight"}).click();
      await descend.click();
      await page.waitForURL("**/atmosphere.html?restart=1#thermosphere");
      await page.locator('[data-layer="thermosphere"][aria-current="step"]').waitFor();
      assert.deepEqual(errors, []);
      console.log(engine, "interrupted startup, restart and first step passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
