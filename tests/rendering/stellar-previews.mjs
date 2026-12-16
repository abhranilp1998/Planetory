// Exercise the same tightly framed canvases used by profiles, lists and Compare.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

async function inspect() {
  const { objects, starIds } = await import("./cosmic-objects.js");
  const { bindPreview } = await import("./model-preview.js");
  const previews = starIds.flatMap((id) => [32, 66, 128].map((size) => {
    const c = document.createElement("canvas");
    c.style.width = c.style.height = size + "px";
    document.body.append(c);
    bindPreview(c, objects.get(id));
    return { id, size, c };
  }));
  // ResizeObserver queues the first paint for the following animation frame.
  for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  let peak = 0;
  const bad = [];
  for (const { id, size, c } of previews) {
    const w = c.width, h = c.height;
    const pixels = c.getContext("2d").getImageData(0, 0, w, h).data;
    const alpha = (x, y) => pixels[4 * (x + y * w) + 3];
    let edge = 0;
    for (let x = 0; x < w; x++) edge += alpha(x, 0) + alpha(x, h - 1);
    for (let y = 0; y < h; y++) edge += alpha(0, y) + alpha(w - 1, y);
    edge /= 2 * (w + h);
    peak = Math.max(peak, edge);
    const center = alpha(w >> 1, h >> 1);
    if (w !== h || w !== size * devicePixelRatio || center < 240 || edge > 2)
      bad.push({ id, size, edge, center });
    c.remove();
  }
  return { total: previews.length, peak, bad };
}

const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    // All star thumbnails use Canvas even when the main scene has WebGL.
    const browser = await launch(engine, true);
    try {
      for (const deviceScaleFactor of [1, 2]) {
        const page = await browser.newPage({ deviceScaleFactor, reducedMotion: "reduce" });
        const errors = await configure(page, engine, true, url);
        await page.goto(url + "/cosmos.html#capella");
        const { total, peak, bad } = await page.evaluate(inspect);
        console.log(engine, deviceScaleFactor, { total, peak, failures: bad.length });
        assert.ok(total > 0);
        assert.deepEqual(bad.slice(0, 2), []);
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
