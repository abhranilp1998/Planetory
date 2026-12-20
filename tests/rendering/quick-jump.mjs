// Test actual search, including a first request which never reaches the catalog.
import assert from "node:assert/strict";
import { configure, launch } from "./browsers.mjs";
import { serve } from "./server.mjs";
const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome", "firefox", "webkit"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: { width: 360, height: 740 }, reducedMotion: "reduce", hasTouch: true,
      });
      const errors = await configure(page, engine, false, url);
      page.setDefaultTimeout(15000);
      await page.goto(url + "/contents.html");
      const folds = page.locator(".atlas-chapter summary");
      await folds.first().waitFor();
      assert.equal(await folds.count(), 4);
      assert((await folds.last().boundingBox()).y < 740);
      await folds.last().tap();
      await page.locator('.atlas-chapter a[href$="#night-sky"]').waitFor();
      if (!pages) {
        let abort;
        const blocked = new Promise((ok) => { abort = ok; });
        await page.route("**/atlas-search.js*", async (route) => {
          await blocked;
          await route.abort();
        }, { times: 1 });
        await page.keyboard.press("/");
        const input = page.locator("dialog[open] .atlas-search");
        await input.fill("HIP 32349");
        await input.press("Enter");
        assert.equal(page.url(), url + "/contents.html");
        assert(await input.isVisible());
        abort();
        await page.getByText("Retry catalog").tap();
        await page.locator('.atlas-quick a[href$="#sirius"]').waitFor();
        await input.press("Escape");
        await input.waitFor({state:"hidden"});
      }
      async function jump(term, suffix) {
        await page.keyboard.press("/");
        const input = page.locator("dialog[open] .atlas-search");
        await input.fill(term);
        const first = page.locator(".atlas-quick a:visible").first();
        await page.locator('.atlas-result-state').filter({hasText:/match/}).waitFor();
        assert((await first.getAttribute("href")).endsWith(suffix), term);
        await input.press("Enter");
        await page.waitForURL("**/" + suffix, { waitUntil: "domcontentloaded" });
      }
      for (const [term,id] of [["TRAPPIST-1 system","trappist-1"],["HIP 32349","sirius"],["M87","m87"],["M87*","m87-star"]]) {
        await jump(term, "cosmos.html#" + id);
        await page.waitForFunction((id) => document.title.includes(id), ({"trappist-1":"TRAPPIST-1",sirius:"Sirius",m87:"Messier 87","m87-star":"M87*"})[id]);
      }
      await jump("corona", "cosmos.html#sun?layer=3");
      await page.locator(".air-guide h3").filter({ hasText: "Corona" }).waitFor();
      await page.keyboard.press("Escape");
      await page.locator(".air-guide").waitFor({state:"hidden"});
      await jump("solar wind", "cosmos.html#sun?wind");
      await page.locator("#sky-dialog[open]").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("#sky-dialog").waitFor({state:"hidden"});
      await jump("mesosphere", "atmosphere.html#mesosphere");
      await page.getByRole("heading", { name:"Mesosphere" }).first().waitFor();
      await page.locator('[data-layer="mesosphere"][aria-current="step"]').waitFor();
      assert(await page.locator("#descend").isEnabled());
      assert.deepEqual(errors, []);
      console.log(engine, pages ? "Pages" : "local", "index, search and layers passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
