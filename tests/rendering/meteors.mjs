// Exercise real shower routes and the paused trail log before inspecting
// a deterministic camera change. Outputs stay outside the deployed site.
import { METEOR_SHOWERS } from "../../dist/astronomy.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines) {
    const cpu = engine === "firefox";
    const browser = await launch(engine, cpu);
    const prefix = resolve(out, engine + (live ? "-pages" : "") + "-meteors");
    const [width, height] = engine === "chrome" ? [1366, 850] :
      engine === "webkit" ? [320, 568] : [390, 844];
    const page = await browser.newPage({ viewport: { width, height },
      reducedMotion: "reduce", hasTouch: width < 500 });
    const results = [];
    try {
      if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
      const errors = await configure(page, engine, cpu, url);
      const failOnce = cpu && !live;
      let guides = 0;
      if (failOnce) await page.route("**/constellation-data.js*", route =>
        ++guides === 1 ? route.abort() : route.fallback());
      await page.goto(url + "/#/explorer");
      await page.locator("#time-toggle").click();
      await page.locator('[data-rate="0"]').click();
      await page.keyboard.press("Escape");
      for (const shower of METEOR_SHOWERS) {
        await page.evaluate(id => { location.hash = "/shower/" + id; }, shower.id);
        await page.waitForFunction(name => document.querySelector("#hero-title").textContent === name, shower.name);
        await page.evaluate(() => document.fonts.ready);
        const snap = prefix + "-" + shower.id;
        await page.locator("#hero-secondary").click();
        const dialog = page.locator("dialog[open].enc-dialog");
        await dialog.locator(".enc-row").first().click({timeout: 3000});
        assert.equal(await dialog.locator("h2").innerText(), shower.name);
        const caption = await dialog.locator("figcaption").innerText();
        assert.ok(caption.includes("illustrative"), caption);
        const detail = await dialog.innerText();
        assert.ok(detail.includes(shower.speedKmS + " km/s"));
        assert.ok(detail.includes(shower.parentBody));
        assert.ok(detail.includes(shower.zhr + " per hour"));
        const links = await dialog.locator("a").evaluateAll(as => as.map(a => a.href));
        assert.ok(links.includes(shower.nasaPage ?
          "https://science.nasa.gov/solar-system/meteors-meteorites/" + shower.nasaPage + "/" :
          "https://www.amsmeteors.org/calendar/"));
        assert.deepEqual(await dialog.evaluate(node => [...node.querySelectorAll("figure,figcaption,.enc-options,.enc-facts")]
          .filter(n => n.scrollWidth > n.clientWidth + 2).map(n => n.className)), []);
        const canvas = dialog.locator("canvas");
        await canvas.focus();
        await page.waitForFunction(() => {
          const c = document.querySelector("dialog[open] canvas");
          const pixel = c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1);
          return pixel.data[0] + pixel.data[1] + pixel.data[2] > 0;
        }, null, { timeout: 4000 });
        const before = await canvas.evaluate(c => c.toDataURL());
        await canvas.press("ArrowRight");
        await page.waitForFunction(data => document.querySelector("dialog[open] canvas")?.toDataURL() !== data, before, { timeout: 4000 });
        await canvas.press("Home");
        await page.waitForFunction(data => document.querySelector("dialog[open] canvas")?.toDataURL() === data, before, { timeout: 4000 });
        if (["sda", "leo", "gem"].includes(shower.id))
          await page.screenshot({ path: snap + "-model.png" });
        await dialog.getByRole("button", {name:"Close inspector"}).click();
        await dialog.waitFor({ state:"hidden" });
        if (shower.code === "QUA") {
          // The first paused example heads down-left from the reticle.
          // Select its middle with an actual pointer or touch.
          const rect = await page.locator("#space").boundingBox();
          const radius = Math.min(rect.width, rect.height);
          const px = rect.x + rect.width * (width < 500 ? .34 : .54) - .11 * radius;
          const py = rect.y + Math.max(68, rect.height * (width < 500 ? .18 : .29)) + .115 * radius;
          if (width < 500) await page.touchscreen.tap(px, py);
          else await page.mouse.click(px, py);
          await dialog.waitFor({ timeout: 2500 });
          assert.equal(await dialog.locator("h2").innerText(), shower.name);
          await page.keyboard.press("Escape");
          await dialog.waitFor({ state: "hidden" });
        }
        await page.screenshot({ path: snap + ".png" });
        results.push({ id: shower.id, caption });
      }
      if (failOnce) assert.equal(guides, 2, "Optional pattern download and successful retry");
      assert.deepEqual(errors, []);
      await writeFile(prefix + ".json", JSON.stringify({ width, height, failOnce, guides, results }));
      console.log(engine, width, height, results.length, "paused shower visits");
    } catch (error) {
      await page.screenshot({path: prefix + "-fail.png"});
      throw error;
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
