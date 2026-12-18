// Exercise real pointer exits. Read the dock's rendered pixels and the chart
// pose handed to the destination transition. No replacement draw functions.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const baseline = process.env.BASELINE === "1";

async function test(page, engine, chart, reduced) {
  await page.mouse.move(5, 5);
  await page.goto(url + (chart ? "/cosmos.html#worlds" : "/"), { timeout: 60000 });
  const selector = chart ? '.map-pin[data-id="earth"] .pin-label' :
    '#planet-list [data-planet="earth"] canvas';
  const target = page.locator(selector);
  await target.waitFor();
  await page.evaluate(async ({ selector, chart }) => {
    const node = document.querySelector(selector);
    if (chart) {
      const { CosmicScene } = await import("./cosmic-scene.js");
      const paint = CosmicScene.prototype.drawTarget;
      CosmicScene.prototype.drawTarget = function (...args) {
        paint.apply(this, args);
        if (args[1].id === "earth") window.pose = this.points.get("earth").pose.yaw;
      };
    }
    window.read = chart ? () => window.pose : () => node.getContext("2d")
      .getImageData(0,0,node.width,node.height).data.reduce((h,c) => Math.imul(h^c,16777619),0);
    const control = chart ? node.closest(".map-pin") : node.closest("a");
    control.addEventListener(chart ? "mouseleave" : "pointerleave", () => {
      window.samples = [];
      const start = performance.now();
      const next = now => {
        window.samples.push(window.read());
        if (now - start < 650) requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
    }, { once:true });
  }, {selector, chart});
  await page.waitForTimeout(1300);
  const home = await page.evaluate(() => window.read());
  assert.ok(Number.isFinite(home));
  await target.hover();
  await page.waitForTimeout(950);
  const held = await page.evaluate(() => window.read());
  await page.mouse.move(5, 5);
  await page.waitForTimeout(810);
  const samples = await page.evaluate(() => window.samples);
  assert.ok(samples?.length);
  const distinct = new Set(samples).size;
  console.log(engine, chart ? "chart" : "dock", {reduced, home, held, distinct, final:samples.at(-1)});
  assert.equal(held === home, reduced);
  assert.equal(samples.at(-1), home);
  if (reduced) assert.equal(distinct, 1);
  else if (!baseline) assert.ok(distinct >= 3, "preview snapped home");
}
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome", "webkit", "firefox"]) {
    const browser = await launch(engine);
    try {
      for (const reduced of [false,true]) {
        const page = await browser.newPage({viewport:{width:1440,height:860},
          reducedMotion: reduced ? "reduce" : "no-preference"});
        const errors = await configure(page, engine, false, url);
        for (const chart of [false,true]) await test(page,engine,chart,reduced);
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally { await browser.close(); }
  }
} finally { close(); }
