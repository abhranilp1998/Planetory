import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        for (const [width, height] of [[1280, 800], [390, 844]]) {
          const page = await browser.newPage({
            viewport: { width, height }, hasTouch: width < 500, reducedMotion: "reduce",
          });
          const errors = await configure(page, engine, cpu, url);
          await page.goto(url + "/cosmos.html#rigil-kentaurus");
          const link = page.locator('#sky-pins a[href="#toliman"]');
          await link.waitFor({ state: "attached" });
          await page.waitForFunction(() => !document.querySelector("#sky-stage.flying"));
          await page.evaluate(async () => {
            const { CosmicScene } = await import("./cosmic-scene.js");
            const draw = CosmicScene.prototype.drawOrbitScene;
            CosmicScene.prototype.drawOrbitScene = function (...args) {
              const ret = draw.apply(this, args);
              const p = this.points.get("toliman");
              if (p) window.pair = [
                [this.x, this.y, this.width / 2],
                [p.px, p.py, p.drawRadius],
              ];
              return ret;
            };
          });
          await page.waitForFunction(() => window.pair, null, { timeout: 3500 });
          const pair = await page.evaluate(() => window.pair);
          const name = [engine, cpu ? "cpu" : "gl", width, "alpha-centauri"].join("-");
          const png = PNG.sync.read(await page.screenshot({path: resolve(out, name + ".png")}));
          const meanColor = ([x, y, r]) => {
            let total = 0, n = 0;
            for (let j = -Math.floor(r / 2); j < r / 2; j++)
              for (let i = -Math.floor(r / 2); i < r / 2; i++) {
                const k = 4 * (Math.round(x + i) + width * Math.round(y + j));
                total += png.data[k] - png.data[k + 2];
                n++;
              }
            return total / n;
          };
          assert.ok(meanColor(pair[1]) > meanColor(pair[0]) + 10, "B should appear warmer than A");
          console.log(name, pair);
          assert.ok(Math.abs(pair[1][2] / pair[0][2] - 0.8632 / 1.2234) < 0.001);
          for (const [x, y, r] of pair) {
            assert.ok(x - r > 0 && x + r < width && y - r > 0 && y + r < height);
            const green = (i, j) => png.data[4 * (Math.round(i) + width * Math.round(j)) + 1];
            for (const sign of [-1, 1]) {
              assert.ok(green(x, y + sign * 0.6 * r) > 80, "disc invisible");
            }
          }
          if (width > 500) {
            const [x, y] = pair[0];
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + 150, y + 95, { steps: 8 });
            await page.mouse.up();
            await page.waitForFunction(([a, b]) => {
              const [first, second] = window.pair;
              return Math.abs((first[0] - second[0]) - (a[0] - b[0])) > 5;
            }, pair, { timeout: 3500 });
            await page.locator("#center").click();
            await page.waitForFunction((pair) => pair.every(([x, y], k) =>
              Math.hypot(x - window.pair[k][0], y - window.pair[k][1]) < 1,
            ), pair, { timeout: 3500 });
          }
          assert.ok(await link.isVisible());
          if (width < 500) await link.tap({ timeout: 4000 });
          else await link.click({ timeout: 4000 });
          await page.waitForURL("**/cosmos.html#toliman", { timeout: 4000 });
          assert.deepEqual(errors, []);
          await page.close();
        }
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
