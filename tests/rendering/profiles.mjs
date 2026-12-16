import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { objects } from "../../dist/cosmic-objects.js";

const engines = process.argv.slice(2);
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: { width: 360, height: 740 }, reducedMotion: "reduce",
      });
      page.setDefaultTimeout(15000);
      const errors = await configure(page, engine, false, url);
      for (const [id, overview, source] of [
        ["mizar", /all four stars/, /Mamajek/],
        ["castor", /Castor Aa/, /Torres/],
        ["algol", /Algol A/, /Baron/],
        ["arcturus", /no evidence/, /Lacour/],
        ["capella", /104 days/, /Torres/],
        ["dubhe", /Big Dipper/, /HR 4301/],
        ["almach", /Gamma¹/, /HR 603/],
        ["izar", /cooler giant/, /HR 5506/],
        ["naos", /stellar wind/, /Ramiaramanantsoa/],
        ...["kepler-32-c", "kepler-90", "kepler-186"].map((id) =>
          [id, /different masses/, /Combining measurements/]),
      ]) {
        await page.goto(url + "/cosmos.html#" + id);
        await page.waitForFunction((name) =>
          document.getElementById("sky-title")?.textContent === name, objects.get(id).name);
        if (id === "kepler-32-c")
          assert.match(await page.textContent("#sky-desc"), /Estimated starlight.*illustrative/);
        await page.locator("#notes-open").click();
        const dialog = page.locator("dialog[open]");
        assert.match(await dialog.innerText(), overview);
        await dialog.locator(".oi-tabs button").filter({hasText:"Sources"}).click();
        const ref = dialog.locator("a.oi-ref").filter({hasText:source}).first();
        assert.match(await ref.getAttribute("href"), /^https:\/\//);
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
        console.log(engine, id, "profile and reference");
      }
      await page.goto(url + "/#/planet/kepler-32-c");
      await page.locator("#hero-copy").filter({hasText:/Estimated starlight.*illustrative/}).waitFor();
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }
} finally { close(); }
