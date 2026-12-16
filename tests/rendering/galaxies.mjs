import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
      const errors = await configure(page, engine, false, url);
      await page.goto(url + "/cosmos.html#andromeda");
      for (let start = 0; start < 15; start += 5) {
        const { stats, image } = await page.evaluate(async (start) => {
          const { objects, galaxyIds } = await import("./cosmic-objects.js");
          const { Volumes, volumeNote } = await import("./volumes.js");
          const { turn, homePose } = await import("./orientation.js");
          const notes = new Set(galaxyIds.map((id) => volumeNote(objects.get(id))));
          if (notes.size !== galaxyIds.length) throw Error("Galaxy model notes are missing");
          const model = new Volumes();
          const canvas = document.createElement("canvas");
          canvas.width = 1080;
          canvas.height = 1350;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.fillStyle = "#070b13";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const result = [];
          for (const [row, id] of galaxyIds.slice(start, start + 5).entries()) {
            const node = objects.get(id);
            const img = new Image();
            img.src = node.image;
            await img.decode();
            const y = 270 * row;
            const scale = Math.min(270 / img.height, 270 / img.width);
            const w = img.width * scale, h = img.height * scale;
            ctx.drawImage(img, 135 - w / 2, y + 135 - h / 2, w, h);
            ctx.fillStyle = "white";
            ctx.font = "13px sans-serif";
            ctx.fillText(node.name, 6, y + 18);
            const home = homePose(id);
            const poses = [home, turn(home, 0.89, -0.55), turn(home, -0.62, 1.2)];
            let original;
            const diffs = [];
            for (const [index, pose] of poses.entries()) {
              const x = (index + 1) * 270;
              model.draw(ctx, node, x + 135, y + 135, 270, pose);
              const pixels = ctx.getImageData(x, y, 270, 270).data;
              if (!original) original = pixels;
              else diffs.push(pixels.reduce((v, p, i) => v + Math.abs(p - original[i]), 0) / pixels.length);
            }
            result.push({ id, diffs, points: model.model.data.length / 7 });
          }
          return { stats: result, image: canvas.toDataURL().split(",")[1] };
        }, start);
        await writeFile(resolve(out, engine + "-galaxies-" + start + ".png"), Buffer.from(image, "base64"));
        assert.equal(stats.length, 5);
        for (const { id, diffs, points } of stats) {
          assert.ok(diffs.every((v) => v > 0.8), id);
          console.log(engine, id, points, diffs.map((v) => v.toFixed(1)));
        }
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
