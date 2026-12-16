import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage({
          viewport: { width: 1300, height: 800 },
          reducedMotion: "reduce",
          hasTouch: cpu,
        });
        const errors = await configure(page, engine, cpu, url);
        await page.clock.setFixedTime(new Date("2026-12-16T01:00:00Z"));
        await page.goto(url + "/#/planet/jupiter");
        for (const id of ["europa", "callisto", "jupiter"])
          await page.locator(`.hit[data-id="${id}"]`).waitFor();
        const overlap = await page.evaluate(async () => {
          const { drawSmall, prepareSmall } = await import("./model-view.js");
          const { objects } = await import("./cosmic-objects.js");
          const { satelliteTracks } = await import("./orbit-camera.js");
          const { homePose } = await import("./orientation.js");
          const canvas = document.querySelector("#space");
          const view = canvas.getBoundingClientRect();
          const host = document.querySelector('.hit[data-id="jupiter"]').getBoundingClientRect();
          const geometry = {
            x: host.x + host.width / 2 - view.x, y: host.y + host.height / 2 - view.y,
            r: host.width / 2,
          };
          const tracks = satelliteTracks("jupiter", homePose("jupiter"), geometry);
          const moons = ["europa", "callisto"].map((id) => tracks.find((p) => p.id === id));
          const [a, b] = moons;
          await Promise.all(moons.map((p) => prepareSmall(objects.get(p.id))));
          // Allow one idle-cadence draw after both real textures have decoded.
          await new Promise((resolve) => setTimeout(resolve, 450));
          const x = Math.round(a.x * 0.3 + b.x * 0.7);
          const y = Math.round(a.y * 0.3 + b.y * 0.7);
          const sample = (ctx) => [...ctx.getImageData(x - 2, y - 2, 5, 5).data];
          const painted = sample(canvas.getContext("2d"));
          const difference = moons.map((p) => {
            const reference = document.createElement("canvas");
            reference.width = canvas.width;
            reference.height = canvas.height;
            const ctx = reference.getContext("2d");
            drawSmall(ctx, objects.get(p.id), p.x, p.y, p.radius, p.pose);
            const pixels = sample(ctx);
            return pixels.reduce((sum, v, i) => sum + Math.abs(v - painted[i]), 0) / pixels.length;
          });
          return { x: view.x + x, y: view.y + y, difference };
        });
        const [near, far] = overlap.difference;
        assert.ok(near < 8 && near + 5 < far, JSON.stringify(overlap));
        if (cpu) await page.touchscreen.tap(overlap.x, overlap.y);
        else await page.mouse.click(overlap.x, overlap.y);
        await page.waitForURL("**/cosmos.html#europa");
        assert.deepEqual(errors, []);
        console.log(engine, cpu ? "software tap" : "mouse", overlap, "Europa selected");
      } finally {
        await browser.close();
      }
    }
  }
} finally {
  close();
}
