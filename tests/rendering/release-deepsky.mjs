// Run from tests/rendering. Set PAGES=1 for the published site and
// SOFTWARE=1 to force no WebGL. Expected values come from release-deepsky.md.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { configure, launch } from "./browsers.mjs";
import { serve } from "./server.mjs";

const pages = process.env.PAGES === "1";
const cpu = process.env.SOFTWARE === "1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();

async function checkPair(page, name) {
  await page.goto(url + "/cosmos.html#rigil-kentaurus");
  const panel = page.locator("dialog[open]");
  const tab = text => panel.locator(".oi-tabs button").filter({ hasText: text }).tap();
  const stars = [
    ["rigil-kentaurus", "Rigil Kentaurus", 71683, 14.66012, -60.8341],
    ["toliman", "Toliman", 71681, 14.65976, -60.8370],
  ];
  for (const [index, [id, title, hip, ra, dec]] of stars.entries()) {
    await page.waitForFunction(title =>
      document.querySelector("#sky-title")?.textContent === title &&
      !document.querySelector("#sky-stage.flying, .model-notice:not([hidden])"), title);
    await page.locator("#notes-open").tap();
    const fact = label => panel.locator(".oi-data > div")
      .filter({ hasText: label }).locator("dd");
    assert.equal(await fact("Hipparcos ID").innerText(), "HIP " + hip);
    assert.equal(await fact("Right ascension (J2000)").innerText(), ra + " h");
    assert.equal(await fact("Declination (J2000)").innerText(), dec + "°");
    await fact("Declination (J2000)").scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(out, name + "-" + id + ".png") });

    await tab("Sources");
    assert.match(await panel.innerText(), /approximate J2000 positions.*Akeson/);
    assert.equal(await panel.locator('a.oi-ref[href$="hipId=' + hip + '"]').count(), 1);
    const paper = panel.locator('a.oi-ref[href="https://arxiv.org/pdf/2104.10086#page=15"]');
    await paper.scrollIntoViewIfNeeded();
    for (const element of [paper, panel.locator(".oi-content"), panel])
      assert.ok(await element.evaluate(el => el.scrollWidth <= el.clientWidth + 1), id + " overflow");
    await page.screenshot({ path: resolve(out, name + "-" + id + "-sources.png") });

    // Traverse both directions through the visible profile links.
    const [next, nextTitle] = stars[1 - index];
    await tab("Related");
    await panel.getByRole("button", { name: "Info about " + nextTitle, exact: true }).tap();
    await panel.locator('a.oi-go[href="#' + next + '"]').tap();
    await page.waitForURL("**#" + next);
    await panel.waitFor({ state: "hidden" });
  }
}

// The two central flares sit above the controls in the 1280 × 820 reset
// view. Measure their bright cores in the screenshot, excluding the label.
function separation(bytes) {
  const { width, data } = PNG.sync.read(bytes);
  function center(left, right) {
    let x = 0, y = 0, n = 0;
    for (let j = 305; j < 344; j++) for (let i = left; i < right; i++) {
      const k = 4 * (j * width + i);
      if (data[k] > 249 && data[k+1] > 230 && data[k+2] > 170) {
        x += i;
        y += j;
        n++;
      }
    }
    return n >= 8 ? [x/n, y/n] : [NaN, NaN];
  }
  const [ax, ay] = center(660, 760), [bx, by] = center(770, 875);
  return Math.hypot(bx - ax, by - ay);
}

async function checkCurve(page, name) {
  // The DOM updates on input. Reduced motion can leave the old drawing
  // visible until the next render, so synchronize to the canvas label.
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (typeof text === "string" && text.endsWith("× spacing")) window.lastSpacing = text;
      return fill.call(this, text, ...args);
    };
  });
  await page.goto(url + "/cosmos.html#radiation-only");
  const slider = page.locator("#epoch");
  await slider.waitFor();
  assert.match(await page.locator("#sky-desc").innerText(), /four times as old.*0\.25 to 1\.00/);
  async function measure(age, factor, expected) {
    assert.equal(Number(await slider.inputValue()), age);
    assert.equal(await page.locator("#factor").innerText(), factor);
    await page.waitForFunction(label => window.lastSpacing === label, Number(factor).toFixed(2) + " × spacing");
    const path = resolve(out, name + "-radiation-" + age + ".png");
    const distance = separation(await page.screenshot({ path }));
    assert.ok(Math.abs(distance - expected) < 6, name + " spacing at " + age + ": " + distance);
    return distance;
  }
  await slider.press("Home");
  for (let i = 0; i < 5; i++) await slider.press("ArrowRight");
  const first = await measure(0.25, "0.500", 81);
  for (let i = 0; i < 75; i++) await slider.press("ArrowRight");
  const last = await measure(1, "1.000", 163);
  assert.ok(Math.abs(last / first - 2) < 0.06, name + " marker separation should double");
  for (const id of ["matter-only", "vacuum-only", "lambda-cdm", "radiation-only"]) {
    const link = '#model-picks a[href="#' + id + '"]';
    await page.locator(link).click();
    await page.locator(link + '[aria-current="page"]').waitFor();
    assert.equal(Number(await slider.inputValue()), 1);
    assert.equal(await page.locator("#factor").innerText(), "1.000");
  }
  console.log(name, "radiation separation (px)", first.toFixed(2), last.toFixed(2));
}

const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine, cpu);
    const name = engine + (cpu ? "-cpu" : "");
    try {
      for (const [check, width, height] of [[checkPair, 320, 640], [checkCurve, 1280, 820]]) {
        const page = await browser.newPage({
          viewport: { width, height }, hasTouch: width === 320, reducedMotion: "reduce",
        });
        page.setDefaultTimeout(pages ? 45000 : 20000);
        page.setDefaultNavigationTimeout(pages ? 90000 : 30000);
        const errors = await configure(page, engine, cpu, url);
        await check(page, name);
        assert.deepEqual(errors, []);
        await page.close();
      }
      console.log(name, url, "Alpha Centauri A ↔ B and four expansion models passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
