// Navigate the actual viewer and read all displayed uncertainty and source rows.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { EXOPLANET_SYSTEMS } from "../../dist/astronomy.js";
import { exoplanetView } from "../../dist/materials.js";
import { measurements, hosts, papers } from "../../dist/planet-studies.js";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} } : await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: { width: 360, height: 740 }, hasTouch: true, reducedMotion: "reduce",
      });
      page.setDefaultTimeout(20000);
      const errors = await configure(page, engine, false, url);
      await page.goto(url + "/cosmos.html#trappist-1-b");
      const dialog = page.locator("dialog[open]");
      let count = 0;
      for (const system of EXOPLANET_SYSTEMS) for (const body of system.planets) {
        const { id, name } = body;
        await page.evaluate(id => { location.hash = id; }, id);
        await page.waitForFunction(name =>
          document.getElementById("sky-title")?.textContent === name &&
          !document.querySelector("#sky-stage.flying, .model-notice:not([hidden])"), name);
        const view = exoplanetView(body);
        assert.ok((await page.textContent("#sky-desc")).includes(view.summary), id);
        if (["trappist-1-b", "kepler-32-c", "kepler-90-h", "kepler-186-f"].includes(id))
          await page.screenshot({ path: resolve(out, engine + "-" + id + ".png") });
        await page.locator("#notes-open").tap();
        const overview = await dialog.innerText();
        const row = measurements[id];
        assert.ok(overview.includes(String(row[8])) && overview.includes(String(-row[9])), id);
        if (id === "kepler-32-c") assert.match(overview, /0\.0693 AU.*0\.09 AU/);
        await dialog.locator(".oi-tabs button").filter({hasText:"Sources"}).tap();
        const refs = await dialog.locator("a.oi-ref").evaluateAll(nodes =>
          nodes.map(a => [a.textContent, decodeURIComponent(a.href)]));
        for (const index of [...row.slice(4,8), ...hosts[system.id].slice(3)]) {
          const [label, code] = papers[index];
          assert.ok(refs.some(([text, link]) => text.includes(label) && link.includes("/" + code + "/")), id);
        }
        assert.ok((await dialog.innerText()).includes(view.note), id);
        assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
          [...el.querySelectorAll("a.oi-ref")].every(a => a.scrollWidth <= a.clientWidth + 1)), id);
        if (id === "kepler-90-i") {
          await dialog.locator('a.oi-ref[href*="adsabs"]').first().scrollIntoViewIfNeeded();
          await page.screenshot({ path: resolve(out, engine + "-" + id + "-refs.png") });
        }
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
        count++;
      }
      assert.deepEqual(errors, []);
      assert.equal(count, 74);
      console.log(engine, count, "globe summaries, radius errors, source links and phone layout");
    } finally { await browser.close(); }
  }
} finally { close(); }
