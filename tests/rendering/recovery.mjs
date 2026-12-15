// Failure injection is confined to this local Playwright browser context.
import { serve } from "./server.mjs";
import { launch, configure } from "./browsers.mjs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = await serve();
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
try {
  for (const engine of engines)
    for (const cpu of [false, true]) {
      const tag = engine + (cpu ? "-cpu" : "-gl");
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage({
          viewport: cpu
            ? { width: 390, height: 844 }
            : { width: 1130, height: 800 },
          deviceScaleFactor: cpu ? 2 : 1,
        });
        const errors = await configure(page, engine, cpu, url);
        for (const [asset, path, selector] of [
          ["/assets/rocks/damit-2.js", "/cosmos.html#sol?belt=2", ".enc-model"],
          ["/assets/models/miranda.webp", "/cosmos.html#miranda", "#sky-stage"],
          ["/assets/textures/earth.webp", "/", "#main"],
        ]) {
          const pattern = "**" + asset + "*";
          let requests = 0;
          await page.route(pattern, (request) =>
            ++requests === 1 ? request.abort() : request.continue(),
          );
          await page.goto(url + path);
          const notice = page
            .locator(selector + " .model-notice:not([hidden]) button:visible")
            .first();
          await notice.click({ timeout: 20000 });
          await page.waitForFunction(
            (group) =>
              !document.querySelector(group + " .model-notice:not([hidden])"),
            selector,
            { timeout: 20000 },
          );
          assert.ok(requests >= 2, asset + " retry did not fetch");
          if (asset.includes("damit")) {
            await page
              .locator('.enc-tools button[aria-label="Zoom in"]')
              .click();
            await page
              .locator('.enc-tools button[aria-label="Reset view"]')
              .click();
          }
          await page.unroute(pattern);
        }
        await page.goto(url + "/cosmos.html#uranus");
        await page.waitForSelector("#focus-object");
        await page.waitForFunction(
          () => !document.querySelector("#sky-stage.flying"),
        );
        await page.evaluate(() => (location.hash = "miranda"));
        await page.waitForSelector("#mapped-side");
        await page.waitForFunction(
          () =>
            !document.querySelector(
              "#sky-stage.flying,.model-notice:not([hidden])",
            ),
        );
        await page.screenshot({ path: resolve(out, tag + "-approach.png") });
        if (!cpu) {
          // Hold the detailed geometry until the real deadline. A new attempt
          // is unnecessary when the original download finishes by itself.
          const gate = Promise.withResolvers();
          let attempts = 0;
          await page.route("**/assets/remnants/tycho.js?*", async (route) => {
            attempts++;
            await gate.promise;
            await route.continue();
          });
          try {
            await page.goto(url + "/cosmos.html#tycho", {
              waitUntil: "domcontentloaded",
            });
            await page.getByText(/Loading Tycho.*HD model/).waitFor();
            await page
              .getByText(/Tycho.*HD model unavailable/)
              .waitFor({ timeout: 22000 });
            await page.screenshot({
              path: resolve(out, tag + "-tycho-preview.png"),
            });
          } finally {
            gate.resolve();
          }
          await page
            .locator("#sky-stage .model-notice:not([hidden])")
            .waitFor({ state: "hidden", timeout: 9000 });
          assert.equal(attempts, 1);
          await page.screenshot({
            path: resolve(out, tag + "-tycho-ready.png"),
          });
          console.log(
            tag,
            "Tycho preview and automatic recovery after timeout passed",
          );
        }
        assert.deepEqual(errors, []);
        console.log(
          tag,
          "Pallas, Miranda and Earth retry, animated Miranda approach passed",
        );
      } catch (e) {
        console.error(tag, String(e).slice(0, 360));
        process.exitCode = 1;
      } finally {
        await browser.close();
      }
    }
} finally {
  close();
}
