// Read the actual shipped WebPs in each browser. No synthesized maps.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);

async function capture(id) {
  const { shadeCap, polarSurface } = await import("./polar-surface.js");
  const { prepareMoon, drawMoon } = await import("./moon-model.js");
  const { homePose } = await import("./orientation.js");
  const maps = [];
  for (const suffix of ["-small", ""]) {
    const image = new Image();
    image.src = "./assets/models/" + id + suffix + ".webp";
    await image.decode();
    const canvas = document.createElement("canvas");
    const w = canvas.width = image.width, h = canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const raw = ctx.getImageData(0, 0, w, h).data;
    const shaded = raw.slice();
    const end = shadeCap(id, shaded, w, h);
    if (!end) throw Error("No mask in " + image.src);
    let altered = 0, gold = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (y < end[x]) {
          if (shaded[i] - shaded[i + 2] > 20) gold++;
        } else if (raw[i] !== shaded[i] || raw[i + 1] !== shaded[i + 1] ||
                   raw[i + 2] !== shaded[i + 2]) altered++;
      }
    const surface = polarSurface(id, image);
    const filtered = surface.getContext("2d").getImageData(0, 0, w, h).data;
    let seam = 0, original = 0;
    for (let y = Math.max(...end); y < h; y++) {
      const start = 4 * y * w + 1, finish = start + 4 * (w - 1);
      original += Math.abs(raw[start] - raw[finish]);
      seam += Math.abs(filtered[start] - filtered[finish]);
    }
    maps.push({ w, h, altered, gold, first: Math.min(...end), last: Math.max(...end),
      ratio: seam / original, reused: polarSurface(id, image) === surface });
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 300;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#070b13";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await prepareMoon(id, true);
  const poses = [homePose(id), { yaw: Math.PI, lat: 0.21, roll: 0 },
    { yaw: 0, lat: Math.PI / 2, roll: 0 }, { yaw: 0, lat: -Math.PI / 2, roll: 0 }];
  // WebKit can defer drawing a canvas until its next readback. Sample each
  // completed frame before the shared software projection is reused.
  const centers = poses.map((pose, i) => {
    const x = 150 + i * 300;
    if (!drawMoon(ctx, id, x, 150, 136, pose, true)) throw Error(id);
    return ctx.getImageData(x, 150, 1, 1).data[1];
  });
  // Count white clipping inside the disk, excluding the limb and atmosphere.
  const pole = ctx.getImageData(900, 0, 300, 300).data;
  let white = 0, samples = 0;
  for (let y = 22; y <= 278; y++) {
    for (let x = 22; x <= 278; x++) {
      if ((x - 150) ** 2 + (y - 150) ** 2 > 128 ** 2) continue;
      const i = 4 * (300 * y + x);
      if (pole[i] === 255 && pole[i + 1] === 255 && pole[i + 2] === 255) white++;
      samples++;
    }
  }
  return { maps, clipped: white / samples, north: centers[2], south: centers[3], png: canvas.toDataURL().split(",")[1] };
}
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage({
          viewport: { width: cpu ? 1280 : 390, height: 844 }, reducedMotion: "reduce",
        });
        if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
        const errors = await configure(page, engine, cpu, url);
        for (const id of ["miranda", "triton"]) {
          const name = [engine, id, cpu ? "cpu" : "gl"].join("-");
          await page.goto(url + "/#/local/" + id);
          await page.locator("#hero-copy").filter({ hasText: "Gold dashes" }).waitFor({ timeout: 8000 });
          const { maps, north, south, clipped, png } = await page.evaluate(capture, id);
          await writeFile(resolve(out, name + "-poles.png"), Buffer.from(png, "base64"));
          await page.waitForFunction(() => !document.querySelector(".model-notice:not([hidden])"));
          await page.waitForTimeout(400);
          await page.screenshot({ path: resolve(out, name + "-explorer.png") });
          console.log(name, JSON.stringify(maps), north, south, "clipped", clipped);
          assert.ok(clipped < 0.005, name + " polar highlights clipped " + clipped);
          assert.ok(north > 25 && south > north + 20, "gap and mapped pole must differ");
          for (const m of maps) {
            assert.ok(m.reused && m.gold > 10 && m.altered === 0);
            assert.ok(m.first / m.h > (id === "miranda" ? 0.4 : 0.15));
            assert.ok(m.last / m.h < (id === "miranda" ? 0.7 : 0.4));
            if (m.w > 256) assert.ok(m.ratio < 0.65, name + " longitude join");
          }
        }
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
