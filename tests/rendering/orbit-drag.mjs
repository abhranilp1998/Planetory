import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { objects } from "../../dist/cosmic-objects.js";

const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const hosts = ["earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage({
          viewport: { width: 1280, height: 800 }, reducedMotion: "reduce",
        });
        const errors = await configure(page, engine, cpu, url);
        await page.clock.setFixedTime(new Date("2026-12-16T04:00:00Z"));
        for (const id of hosts) {
          const moons = objects.get(id).children.filter((key) => objects.get(key).satellite);
          await page.goto(url + "/cosmos.html#" + id);
          await page.waitForSelector('#sky-pins a[href="#' + moons[0] + '"]', {state:"attached"});
          await page.waitForFunction(() => !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"));
          const capture = async (pose) => {
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(260);
            const pins = await page.evaluate(() => Object.fromEntries(
              [...document.querySelectorAll("#sky-pins .map-pin")].map((el) => {
                const r = el.getBoundingClientRect();
                return [el.dataset.id, [r.x + r.width / 2, r.y + r.height / 2]];
              }),
            ));
            const name = engine + (cpu ? "-cpu-" : "-gl-") + id + "-" + pose;
            const shot = await page.screenshot({
              path: resolve(out, name + ".png"),
              clip: { x: 560, y: 130, width: 700, height: 500 },
            });
            return { pins, pixels: PNG.sync.read(shot).data };
          };
          const home = await capture("home");
          await page.mouse.move(850, 395);
          await page.mouse.down();
          await page.mouse.move(980, 515, {steps:10});
          await page.mouse.up();
          const turn = await capture("tilted");
          await page.locator("#center").click();
          const reset = await capture("center");
          let changed = 0;
          for (let i=0; i<home.pixels.length; i+=4)
            if (Math.abs(home.pixels[i+1] - turn.pixels[i+1]) > 35) changed++;
          assert.ok(changed > 500, id + " pixels " + changed);
          for (const moon of moons) {
            const distance = (view) => Math.hypot(
              ...view.pins[moon].map((value,index) => value - home.pins[moon][index]),
            );
            assert.ok(distance(turn) > 1, moon + " did not move");
            assert.ok(distance(reset) < 2, moon + " off by " + distance(reset));
          }
          console.log(engine, cpu ? "fallback" : "GL", id, moons.length, changed);
        }
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
