// Exercise real main-belt deep links, including fast transitions while a
// previous dialog is still visible. Vary viewport and WebGL between runs.
import { belt as catalog } from "../../dist/small-encounters.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const numbers = process.env.BELT_NUMBERS?.split(",").map(Number);
const belt = numbers ? catalog.filter(body => numbers.includes(body.number)) : catalog;
if (numbers) assert.equal(belt.length, numbers.length);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
// Optional read-only pass against the public deployment, once Pages is green.
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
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
    // Compare actual pixels after rotation, magnification and a reset.
    // Sample at a fixed resolution independent of device pixel ratio.
    // Sample the original buffer. Rescaling onto another canvas can
    // change the pixels on WebKit even when the source is unchanged.
    function pixels() {
      const { width, height } = canvas;
      const src = ctx.getImageData(0, 0, width, height).data;
      const result = new Uint8Array(80 * 80);
      for (let y = 0; y < 80; y++) {
        const row = Math.floor((y + .5) * height / 80) * width;
        for (let x = 0; x < 80; x++) {
          const col = Math.floor((x + .5) * width / 80);
          result[y * 80 + x] = src[(row + col) * 4 + 1];
        }
      }
      return result;
    }
    const differences = (a,b) => {
      let changed = 0;
      for (let i = 0; i < a.length; i++)
        if (Math.abs(a[i] - b[i]) > 6) changed++;
      return changed;
    };
    const press = async (...keys) => {
      for (const key of keys)
        canvas.dispatchEvent(new KeyboardEvent("keydown", {key, cancelable:true}));
      await frame();
      return pixels();
    };
    const opening = pixels();
    const turned = await press("ArrowRight", "ArrowRight", "ArrowDown");
    const zoomed = await press("+");
    const reset = await press("Home");
    const counts = [differences(opening,turned), differences(turned,zoomed), differences(opening,reset)];
    if (counts[0] < 20 || counts[1] < 40 || counts[2] > 5)
      throw Error("Rotation, zoom or reset mismatch for " + name + ": " + counts);
    const options = canvas.closest("figure").querySelector(".enc-options");
    const lamp = options.querySelector('input[aria-label="Sun angle"]');
    const plain = [...options.querySelectorAll("button")].find(b => b.textContent === "Geometry only");
    if (options.scrollWidth > options.clientWidth+2) throw Error("Controls clipped for " + name);
    lamp.value = 75;
    lamp.dispatchEvent(new Event("input"));
    await frame();
    const litRight = pixels();
    if (differences(opening,litRight)<60) throw Error("Lighting did not move for " + name);
    plain.click();
    await frame();
    if (differences(litRight,pixels())<20) throw Error("No change in surface mode for " + name);
    lamp.value = -57;
    lamp.dispatchEvent(new Event("input"));
    plain.click();
    await frame();
    if (differences(opening,pixels())>5) throw Error("Lighting reset failed for " + name);
    if ([288,294,358,379,422,457,465,469].includes(number)) {
      const inspector = canvas.closest("dialog");
      const diameter = [...inspector.querySelectorAll(".enc-options button")].find(b => b.textContent === "Diameter only");
      diameter.click();
      await frame();
      if (differences(opening,pixels()) < 15 || !inspector.textContent.includes("Diameter reference"))
        throw Error("Diameter comparison did not change for " + name);
      diameter.click();
      await frame();
      if (differences(opening,pixels()) > 5) throw Error("Study reset failed for " + name);
      const details = inspector.querySelector(".enc-science");
      details.open = true;
      while (!details.querySelector("output")) {
        if (performance.now() - start > 20000) throw Error("No observations for " + name);
        await frame();
      }
      const sliders = details.querySelectorAll("input");
      if (sliders.length !== 2) throw Error("Missing observation plot " + name);
      for (const slider of sliders) {
        const before = slider.getAttribute("aria-valuetext");
        slider.value = slider.max;
        slider.dispatchEvent(new Event("input"));
        if (before === slider.getAttribute("aria-valuetext")) throw Error("Observation cursor failed for "+name);
      }
      if (details.scrollWidth > details.clientWidth+2) throw Error("Plot overflow "+name);
    }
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
        resolve(out, engine + (live ? "-pages" : "") + (numbers ? "-selection" : "") + "-belt.json"),
        JSON.stringify(checked),
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
