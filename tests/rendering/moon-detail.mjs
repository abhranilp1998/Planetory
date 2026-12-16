import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const frames = new Map();
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage();
        const errors = await configure(page, engine, cpu, url);
        await page.goto(url + (live ? "/" : "/test.html"));
        const results = await page.evaluate(async () => {
          const { drawMoon, prepareMoon, moonDetailStatus } = await import("./moon-model.js");
          const { homePose } = await import("./orientation.js");
          const { moonRadii } = await import("./moon-geometry.js");
          const canvas = document.createElement("canvas");
          canvas.width = 768;
          canvas.height = 432;
          const ctx = canvas.getContext("2d");
          const images = [];
          let buffer;
          ctx.drawImage = function (source, ...rest) {
            buffer = [source.width, source.height, !!source.getContext("webgl")];
            CanvasRenderingContext2D.prototype.drawImage.call(this, source, ...rest);
          };
          for (const id of Object.keys(moonRadii)) {
            // A preview can still produce nonblank, matching GPU and CPU
            // crops when both renderers have lost the detailed map.
            const status = await prepareMoon(id, true);
            if (status !== "ready" || moonDetailStatus(id) !== "ready")
              throw Error(id + " detailed map unavailable");
            ctx.clearRect(0, 0, 768, 432);
            // A bright asymmetric crop of the home pose, with the full
            // projected disk exceeding 3000 pixels in both dimensions.
            if (!drawMoon(ctx, id, 853, 580, 1620, homePose(id), true))
              throw Error(id);
            images.push({ id, buffer, data: canvas.toDataURL().split(",")[1] });
          }
          return images;
        });
        assert.deepEqual(errors, []);
        for (const { id, buffer, data } of results) {
          const bytes = Buffer.from(data, "base64");
          const file = [engine, id, cpu ? "cpu" : "gl", "close"].join("-");
          await writeFile(resolve(out, file + ".png"), bytes);
          const image = PNG.sync.read(bytes);
          assert.equal(buffer[2], !cpu, file);
          assert.deepEqual(buffer.slice(0, 2), [image.width, image.height], file);
          if (!cpu) frames.set(id, image.data);
          let gradient = 0, opacity = 0, error = 0;
          for (let i = 0; i < image.data.length; i += 4) {
            const value = image.data[i + 1];
            if (i % (image.width * 4)) gradient += Math.abs(value - image.data[i - 3]);
            if (image.data[i + 3] > 240) opacity++;
            error += Math.abs(value - frames.get(id)[i + 1]);
          }
          const size = image.width * image.height;
          console.log(file, buffer.slice(0, 2), "gradient", (gradient / size).toFixed(2),
            "GPU difference", (error / size).toFixed(2));
          assert.ok(opacity / size > 0.99 && gradient > 0, file);
          assert.ok(error / size < (id === "mimas" || id === "titan" ? .2 : 3), file + " software crop diverged from GPU");
        }
      } finally {
        await browser.close();
      }
    }
  }
} finally {
  close();
}
