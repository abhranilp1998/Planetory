// Force the no-WebGL renderer, navigate the actual presets and sample the
// unobscured canvas behind the controls. No GPS or external tile requests.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const out = resolve(process.env.RESULTS || "test-results");
const engines = process.argv.slice(2);
await mkdir(out, { recursive: true });

function sample(canvas) {
  const w = canvas.width, h = canvas.height;
  const p = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const green = (i, j) => p[4 * (i + j * w) + 1];
  // Interior of the sign at the default Street camera. Keep the frame
  // outside this region so an empty rectangle cannot pass.
  const tall = w < h;
  let contrast = 0, edges = 0;
  for (let j = Math.round(h * (tall ? 0.452 : 0.342)); j < h * (tall ? 0.461 : 0.378); j++) {
    let dark = 255, light = 0, changes = 0;
    for (let i = Math.round(w * 0.403); i < w * 0.598; i++) {
      const g = green(i, j);
      dark = Math.min(dark, g);
      light = Math.max(light, g);
      changes += Math.abs(g - green(i-1, j)) > 28;
    }
    contrast = Math.max(contrast, light - dark);
    edges = Math.max(edges, changes);
  }
  // Left edge of the memorial path. A uniformly blurred or absent road
  // fails the lower bound, stair steps fail the upper bound.
  let rows = 0, peak = 0, total = 0;
  for (let j = Math.round(h * 0.7); j < h * 0.92; j++) {
    let gradient = 0;
    for (let i = Math.round(w * 0.15); i < w * 0.48; i++)
      gradient = Math.max(gradient, Math.abs(green(i,j) - green(i-1,j)));
    peak = Math.max(peak, gradient);
    total += gradient;
    rows++;
  }
  const center = 4 * (Math.round(w/2) + w * Math.round(h * (tall ? .456 : .36)));
  const violet = p[center] - p[center+1] > 30 && p[center+2] - p[center+1] > 50;
  return { w, h, contrast, edges, peak, mean: total/rows, violet };
}

async function check(browser, engine, width, height) {
  const touch = width < 500;
  const page = await browser.newPage({
    viewport: {width, height}, hasTouch: touch, reducedMotion: "reduce",
  });
  page.setDefaultTimeout(pages ? 30000 : 11000);
  const errors = await configure(page, engine, true, url);
  const name = engine + "-cpu-" + width;
  const canvas = page.locator("#street-canvas");
  const click = s => touch ? page.locator(s).tap() : page.locator(s).click();
  async function capture(suffix) {
    await page.waitForFunction(() => {
      const c = document.getElementById("street-canvas");
      return c.width * c.height > 600000 && document.body.classList.contains("surface-open");
    });
    await page.screenshot({path: resolve(out, name + "-" + suffix + ".png")});
    const pixels = await canvas.evaluate(sample);
    assert.ok(pixels.w * pixels.h < 642000, "settled frame budget");
    return pixels;
  }
  if (!touch)
    await page.route("**/assets/kolkata/*.pbf", r => r.abort(), {times: 1});
  await page.goto(url + "/atmosphere.html?kolkata=planetarium#surface");
  assert.equal(await probe(page), "no WebGL");
  if (!touch) {
    await page.locator("#map-retry").waitFor();
    assert.match(await page.locator("#map-state").innerText(), /Local 3D unavailable/);
    assert.ok(await page.locator("#open-surface").isHidden());
    await click("#map-retry");
  }
  await click("#open-surface");
  const sign = await capture("sign");
  assert.ok(sign.contrast > 100 && sign.edges > 20, name + " blank sign");
  await click("#leave-surface");
  await click("#scene-label");
  await click("#height-sources");
  await click("#open-surface");
  const overlay = await capture("sources");
  // The beveled edge can be shaded ten levels darker. Check the landmark
  // category color and absence of letter strokes independently of shading.
  assert.ok(overlay.violet && overlay.edges === 0, name + " labeling obscures source overlay");
  await click("#leave-surface");
  await click("#height-sources");
  await click("#scene-label");
  for (const [index, title, suffix] of [
    [1, "Victoria Memorial", "paving"],
    [2, "St Paul’s Cathedral", "cathedral"],
    [0, "Bowbazar", "bowbazar"],
  ]) {
    await page.locator("#kolkata-stop").selectOption(String(index));
    await page.waitForFunction(t => document.getElementById("layer-title").textContent === t, title);
    await click("#open-surface");
    const result = await capture(suffix);
    if (index === 1) {
      console.log(name, { sign, paving: result });
      assert.ok(result.mean > 1 && result.peak < 65, name + " road filtering");
      await click('[data-walk="0"]');
      await page.locator("#walk-status").filter({hasText:"m from landing"}).waitFor();
      await click("#walk-reset");
      await click("#roof-stop");
      await page.locator('[data-layer="rooftops"][aria-current="step"]').waitFor({state:"attached"});
      await capture("rooftops");
      await click("#ground-stop");
      await page.locator('[data-layer="surface"][aria-current="step"]').waitFor({state:"attached"});
      const reset = await capture("reset");
      assert.ok(Math.abs(reset.mean - result.mean) < 0.5, name + " camera drift");
    }
    await click("#leave-surface");
  }
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine, true);
    try {
      await check(browser, engine, 390, 844);
      await check(browser, engine, 1280, 800);
    } finally { await browser.close(); }
  }
} finally { close(); }
