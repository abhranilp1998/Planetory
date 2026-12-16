import assert from "node:assert/strict";
import { configure, launch, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

// Exercise the actual shader at a simulated WebGL 1 device limit. Inject
// one rejected upload separately, retaining the browser's native GL errors.
const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ reducedMotion: "reduce" });
      const errors = await configure(page, engine, false, url);
      await page.addInitScript(() => {
        const proto = WebGLRenderingContext.prototype;
        const { getParameter, texImage2D, deleteTexture } = proto;
        const atlases = new Set();
        window.testGL = { uploads: [], reject: false, released: 0 };
        proto.getParameter = function (key) {
          return key === this.MAX_TEXTURE_SIZE ? 2048 : getParameter.call(this, key);
        };
        proto.texImage2D = function (...args) {
          if (args.length === 9 && args[3] === 1804)
            atlases.add(this.getParameter(this.TEXTURE_BINDING_2D));
          if (args.length === 6) {
            const image = args[5];
            testGL.uploads.push([image.width, image.height]);
            if (testGL.reject || image.width > 2048) {
              testGL.reject = false;
              args[0] = this.INVALID_ENUM;
            }
          }
          return texImage2D.apply(this, args);
        };
        proto.deleteTexture = function (texture) {
          if (atlases.delete(texture)) testGL.released++;
          return deleteTexture.call(this, texture);
        };
      });
      await page.goto(url + (pages ? "/contents.html" : "/test.html"));
      const renderer = await probe(page);
      const result = await page.evaluate(async () => {
        const { Globes } = await import("./globes.js");
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const earth = { id: "earth", color: "#ffffff" };
        const render = async (reject) => {
          const overlay = document.createElement("canvas");
          const globe = new Globes(overlay);
          if (!globe.gl) throw Error("WebGL unavailable");
          globe.prepare(earth);
          await Promise.all(globe.detailAssets(earth).map((asset) => asset.ready));
          testGL.reject = reject;
          ctx.clearRect(0, 0, 256, 256);
          globe.start(256, 256, 1);
          globe.render(ctx, earth, 128, 128, 110, 0.35, 0.27);
          ctx.drawImage(overlay, 0, 0);
          const pixels = ctx.getImageData(0, 0, 256, 256).data;
          let bright = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (pixels[i + 2] > 50 && pixels[i + 3] > 240) bright++;
          return { bright, gpu: !!globe.maps.get("earth") };
        };
        return { native: await render(false), failed: await render(true), ...testGL };
      });
      assert.ok(result.uploads.every(([w, h]) => w === 2048 && h === 1024));
      assert.ok(result.native.gpu && result.native.bright > 5000);
      assert.ok(!result.failed.gpu && result.failed.bright > 5000);
      // Switch between two real texture sets. A rejected upload must paint
      // the new moon in software, then recover on the following GPU frame.
      const lunar = await page.evaluate(async () => {
        const { drawMoon, prepareMoon } = await import("./moon-model.js");
        const { homePose } = await import("./orientation.js");
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 320;
        const c = canvas.getContext("2d", { willReadFrequently: true });
        const path = [];
        c.drawImage = function (source, ...rest) {
          path.push(!!source.getContext("webgl"));
          CanvasRenderingContext2D.prototype.drawImage.call(this, source, ...rest);
        };
        async function frame(id, reject = false) {
          await prepareMoon(id, true);
          testGL.reject = reject;
          c.clearRect(0, 0, 320, 320);
          drawMoon(c, id, 160, 160, 150, homePose(id), true);
          return [...c.getImageData(160, 160, 1, 1).data];
        }
        const first = await frame("titan");
        const fallback = await frame("mimas", true);
        const next = await frame("mimas");
        return { path, first, fallback, next };
      });
      assert.deepEqual(lunar.path, [true, false, true]);
      for (const color of [lunar.first, lunar.fallback, lunar.next])
        assert.ok(color[3] > 240 && Math.max(...color.slice(0, 3)) > 20);
      assert.notDeepEqual(lunar.first, lunar.fallback);
      await page.goto(url + "/atmosphere.html");
      await page.waitForFunction(() => testGL.uploads.length >= 2);
      assert.ok(await page.evaluate(() => testGL.uploads.every(([w]) => w <= 2048)));
      await page.goto(url + "/cosmos.html#earth");
      const plus = page.locator("#closer");
      for (let i = 0; i < 7; i++) await plus.click();
      await page.waitForFunction(() => testGL.uploads.length >= 3);
      await page.waitForFunction(() => performance.getEntriesByType("resource")
        .filter((entry) => entry.name.includes("blue-marble/")).length > 3);
      await page.evaluate(() => { location.hash = "andromeda"; });
      await page.waitForFunction(() => testGL.released === 1);
      assert.deepEqual(errors, []);
      console.log(engine, renderer, result, "Earth atlas released");
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
