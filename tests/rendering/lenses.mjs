import assert from "node:assert/strict";
import { serve } from "./server.mjs";
import { launch } from "./browsers.mjs";
const { url, close } = await serve();
try {
  for (const engine of process.argv.slice(2)) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: { width: 1024, height: 760 },
        reducedMotion: "reduce",
      });
      await page.goto(url + "/test.html");
      const shots = await page.evaluate(async () => {
        const { gpuLens } = await import("./lens-gl.js");
        const { lensPixels } = await import("./volume-lensing.js");
        const { volumeCamera } = await import("./volume-raster.js");
        const renderer = gpuLens();
        if (!renderer) return [];
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d", { willReadFrequently: true });
        const results = [];
        const n = (canvas.width = canvas.height = 448);
        for (const id of ["m87-star", "sgr-a"])
          for (const pose of [undefined, { yaw: 0.5, lat: 0.73, roll: 0.22 }]) {
            const m = volumeCamera(id, pose);
            const cpu = lensPixels(
              id,
              m,
              n,
              new Uint8ClampedArray(n * n * 4),
              3.6,
            );
            ctx.clearRect(0, 0, n, n);
            renderer.draw(ctx, id, m, n / 2, n / 2, n, 3.6);
            const gpu = ctx.getImageData(0, 0, n, n).data;
            let diff = 0,
              lit = 0;
            for (let i = 0; i < cpu.length; i += 4) {
              for (let c = 0; c < 3; c++)
                diff += Math.abs(
                  (cpu[i + c] * cpu[i + 3]) / 255 -
                    (gpu[i + c] * gpu[i + 3]) / 255,
                );
              if (gpu[i] > 140 && gpu[i + 3] > 140) lit++;
            }
            results.push([
              id,
              diff / (n * n * 3),
              lit,
              gpu[4 * ((n * n) / 2 + n / 2) + 3],
            ]);
          }
        return results;
      });
      console.log(engine, JSON.stringify(shots));
      if (!shots.length)
        console.log("Float lens shader unavailable. Using software path.");
      for (const [id, diff, lit, alpha] of shots) {
        assert.ok(diff < 2 && lit > 3500 && alpha === 255, id);
      }
      for (const id of ["sgr-a", "m87-star"]) {
        await page.goto(url + "/cosmos.html#" + id);
        await page
          .getByRole("heading", {
            name: id === "sgr-a" ? "Sagittarius A*" : "M87*",
            exact: true,
          })
          .waitFor({ timeout: 6000 });
        await page.waitForLoadState("networkidle");
        await page.screenshot({
          path: "test-results/lens-" + engine + "-" + id + ".png",
        });
        for (let i = 0; i < 5; i++) await page.locator("#closer").click();
        await page.mouse.move(664, 330);
        await page.mouse.down();
        await page.mouse.move(570, 445, { steps: 12 });
        await page.mouse.up();
        await page.mouse.move(738, 14);
        await page.screenshot({
          path: "test-results/lens-" + engine + "-" + id + "-zoom.png",
        });
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
