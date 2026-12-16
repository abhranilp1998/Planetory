import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { flight } from "../../dist/atmosphere-data.js";
import { kolkata } from "../../dist/kolkata.js";
import { filters } from "../../dist/atlas-search.js";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import assert from "node:assert/strict";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = await serve();
async function capture(page, selector, id) {
  const shot = await page
    .locator(selector)
    .screenshot({ path: resolve(out, id + ".png"), timeout: 15000 });
  const { data } = PNG.sync.read(shot);
  let sum = 0,
    square = 0;
  for (let k = 0; k < data.length; k += 4) {
    const c = (data[k] + data[k + 1] + data[k + 2]) / 3;
    sum += c;
    square += c * c;
  }
  const size = data.length / 4,
    mean = sum / size;
  const sd = Math.sqrt(square / size - mean * mean);
  assert.ok(
    sd > 3 && mean > 3 && mean < 248,
    id + " blank " + mean + " ± " + sd,
  );
  return { id, mean, sd };
}
async function contents(page) {
  await page.goto(url + "/contents.html");
  await page.waitForSelector(".atlas-chapter summary");
  for (const fold of await page.locator(".atlas-chapter details").all()) {
    if (!(await fold.evaluate((d) => d.open))) await fold.locator("summary").click();
    await fold.locator("a").first().waitFor();
  }
  await page.locator("#atlas-scale summary").click();
  await page.locator('a[href="#collections"]').click();
  await page.waitForSelector(".atlas-gallery");
  // Scroll every lazy-loaded cover into view before requesting decode.
  for (const image of await page.locator(".atlas-gallery img").all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((e) => e.decode());
  }
  await page.locator('[data-atlas-open="search"]').first().click();
  await page.waitForFunction(
    () => document.querySelectorAll(".atlas-search-field option").length > 1,
  );
  for (const filter of filters) {
    await page.selectOption(".atlas-search-field select", filter);
    await page.waitForSelector("dialog[open] a");
  }
  await page.selectOption(".atlas-search-field select", "All");
  await page.fill(".atlas-search", "Miranda");
  await page.waitForSelector('dialog[open] a[href$="#miranda"]');
  await page.keyboard.press("Escape");
}
async function sky(page, tag) {
  const results = [];
  for (const id of ["miranda", "triton"]) {
    await page.goto(url + "/cosmos.html#" + id);
    await page.waitForSelector("#mapped-side");
    await page.waitForFunction(
      () =>
        !document.querySelector(
          ".model-notice:not([hidden]),#sky-stage.flying",
        ),
    );
    const r = await page.locator("#focus-object").boundingBox();
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y - 70, { steps: 5 });
    await page.mouse.up();
    await page.locator("#mapped-side").click();
    assert.match(await page.textContent("#sky-status"), /mapped side/);
    results.push(await capture(page, "#sky-stage", tag + "-" + id));
  }
  return results;
}
async function descent(page, tag) {
  const results = [];
  await page.goto(url + "/atmosphere.html");
  await page.waitForSelector("[data-layer]");
  await page.waitForSelector("#descent-render-status", { state: "hidden" });
  for (const { id } of flight) {
    await page.locator('[data-layer="' + id + '"]').click();
    await page.waitForSelector(
      '[data-layer="' + id + '"][aria-current="step"]',
    );
    const local = ["rooftops", "surface"].includes(id);
    if (local)
      await page.waitForSelector("#street-canvas:not([hidden])", {
        timeout: 25000,
      });
    await page.waitForFunction(
      () =>
        document.getElementById("map-notice").hidden ||
        !document.getElementById("map-retry").hidden,
    );
    results.push(
      await capture(
        page,
        local ? "#street-canvas" : "#descent-canvas",
        tag + "-" + id,
      ),
    );
  }
  for (const [i, stop] of kolkata.entries()) {
    if (!i) continue;
    await page.evaluate((value) => {
      const select = document.getElementById("kolkata-stop");
      select.value = value;
      select.dispatchEvent(new Event("change"));
    }, String(i));
    await page.waitForFunction(
      (name) => document.getElementById("layer-title").textContent === name,
      stop.name,
      { timeout: 25000 },
    );
    results.push(await capture(page, "#street-canvas", tag + "-" + stop.model));
  }
  await page.locator("#shells").click();
  await page.locator("#ionosphere").click();
  results.push(await capture(page, "#descent-canvas", tag + "-layers"));
  return results;
}
try {
  for (const engine of engines)
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        for (const [width, height] of [
          [1366, 850],
          [390, 844],
          [844, 390],
        ]) {
          const tag = engine + "-" + (cpu ? "cpu" : "gl") + "-" + width;
          const page = await browser.newPage({
            viewport: { width, height },
            reducedMotion: "reduce",
          });
          page.setDefaultTimeout(12000);
          const errors = await configure(page, engine, cpu, url);
          try {
            await contents(page);
            const shots = [
              ...(await sky(page, tag)),
              ...(await descent(page, tag)),
            ];
            for (const path of ["systems", "phenomena"]) {
              await page.goto(url + "/#/" + path);
              await page.waitForSelector("#library a");
            }
            assert.deepEqual(errors, []);
            console.log(
              tag,
              "Contents, Quick jump, polar moons, Earth descent, Kolkata and libraries passed",
              shots.length,
            );
            await writeFile(
              resolve(out, tag + "-sections.json"),
              JSON.stringify(shots),
            );
          } catch (e) {
            console.error(
              tag,
              page.url(),
              errors.slice(0, 3),
              String(e).slice(0, 320),
            );
            await page.screenshot({ path: resolve(out, tag + "-fail.png") });
            process.exitCode = 1;
          } finally {
            await page.close();
          }
        }
      } finally {
        await browser.close();
      }
    }
} finally {
  close();
}
