import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { flight } from "../../dist/atmosphere-data.js";
import { objects } from "../../dist/cosmic-objects.js";

const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const [engine, width, height] of [["chrome", 1920, 1080], ["webkit", 768, 1024], ["firefox", 390, 844]]) {
    if (engines.length && !engines.includes(engine)) continue;
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ viewport: {width,height}, reducedMotion: "reduce" });
      page.setDefaultTimeout(15000);
      const errors = await configure(page, engine, false, url);
      const check = async (id) => {
        await page.waitForURL(url + "/cosmos.html#" + id);
        await page.waitForFunction((title) =>
          document.getElementById("sky-title")?.textContent === title &&
          !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"),
          id === "universe" ? "The Universe" : objects.get(id).name);
        console.log(engine, id);
      };
      const enter = async (id) => {
        const selector = 'a[href="#' + id + '"]:visible';
        const marker = page.locator("#sky-pins " + selector);
        const link = (await marker.count() ? marker : page.locator(selector)).first();
        await link.click();
        await check(id);
      };
      await page.goto(url + "/cosmos.html#universe");
      await check("universe");
      const collection = width <= 600 ? "galaxies" : "local-group";
      for (const id of [collection, "milky-way", "solar-neighborhood", "sol", "sun"]) await enter(id);
      await page.locator("#wider").click();
      await check("sol");
      await enter("earth");
      await page.locator("#neighbors").click();
      await check("moon");
      await page.locator("#enter-object").click();
      await check("earth");
      for (const id of ["sol", "solar-neighborhood", "milky-way", collection, "universe"]) {
        await page.locator("#wider").click();
        await check(id);
      }
      await page.goto(url + "/");
      await page.locator("#earth-atmosphere").click();
      await page.waitForSelector("#descent-title");
      for (const step of [1, -1]) {
        const stops = step === 1 ? flight : [...flight].reverse();
        for (const {id, name} of stops.slice(1)) {
          await page.locator(step === 1 ? "#descend" : "#ascend").click();
          await page.waitForURL("**/atmosphere.html#" + id);
          await page.waitForFunction(({ id, name }) =>
            document.querySelector('[aria-current="step"]')?.dataset.layer === id &&
            (document.getElementById("layer-title").textContent === name ||
             document.getElementById("layer-tag").textContent === "Kolkata · " + name), { id, name });
          if (id === "surface") await page.locator("#street-canvas").waitFor();
        }
      }
      await page.getByText("← Earth", {exact:true}).click();
      await page.waitForSelector("#hero-action");
      assert.equal(await page.textContent("#hero-title"), "Earth");
      assert.deepEqual(errors, []);
      console.log(engine, "round trip and all flight stops passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
