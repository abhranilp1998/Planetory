// Exercise real main-belt deep links, including fast transitions while a
// previous dialog is still visible. Vary viewport and WebGL between runs.
import { belt } from "../../dist/small-encounters.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = await serve();
async function visit(list) {
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  const checked = [];
  for (const [number, name] of list) {
    const start = performance.now();
    location.hash = "sol?belt=" + number;
    let canvas;
    do {
      await frame();
      canvas = document.querySelector(
        'dialog[open] .enc-model canvas[aria-busy="false"][tabindex="0"]',
      );
      if (performance.now() - start > 18000)
        throw Error(
          "Failed to display " +
            number +
            " " +
            name +
            " " +
            document.querySelector("#enc-heading")?.textContent,
        );
    } while (
      !canvas ||
      document.querySelector("#enc-heading").textContent !== name
    );
    await frame();
    const ctx = canvas.getContext("2d");
    const r = canvas.getBoundingClientRect();
    // A binary has empty sky between its components. Require lit pixels
    // on both sides in its opening pose and retain the central check elsewhere.
    const lit = (x) => {
      const data = ctx.getImageData(x - 10, canvas.height / 2 - 10, 20, 20).data;
      return data.some((c, i) => i % 4 === 1 && c > 22 && data[i+2] > 100);
    };
    const center = canvas.width / 2;
    const visible = number === 90
      ? lit(center - canvas.height * .26) && lit(center + canvas.height * .26)
      : lit(center);
    if (
      r.width < 60 ||
      r.height < 50 ||
      r.left < -2 ||
      r.right > innerWidth + 2 ||
      !visible
    )
      throw Error("Empty or clipped model " + name);
    checked.push(number);
  }
  return checked;
}
try {
  for (const engine of engines) {
    const cpu = engine === "firefox";
    const browser = await launch(engine, cpu);
    try {
      const checked = [];
      for (let i = 0; i < belt.length; i += 80) {
        const [width, height] = engine === "chrome" ? [1366, 850] : [390, 844];
        const page = await browser.newPage({
          viewport: { width, height },
          reducedMotion: "reduce",
        });
        const errors = await configure(page, engine, cpu, url);
        await page.goto(url + "/cosmos.html#sol");
        await page.waitForSelector("#focus-object");
        try {
          checked.push(
            ...(await page.evaluate(
              visit,
              belt.slice(i, i + 80).map((n) => [n.number, n.name]),
            )),
          );
        } catch (e) {
          await page.screenshot({
            path: resolve(out, engine + "-belt-fail.png"),
          });
          throw e;
        }
        assert.deepEqual(errors, []);
        await page.close();
        console.log(engine, checked.length, "asteroid inspectors passed");
      }
      assert.equal(new Set(checked).size, belt.length);
      await writeFile(
        resolve(out, engine + "-belt.json"),
        JSON.stringify(checked),
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
