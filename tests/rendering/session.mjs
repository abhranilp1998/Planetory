// Keep this benchmark separate from parallel regression runs and collect
// draw gaps without setting a universal pass rate for different machines.
import { serve } from "./server.mjs";
import { launch, configure, probe } from "./browsers.mjs";
import assert from "node:assert/strict";
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const cpu of [false, true]) {
    const browser = await launch("chrome", cpu);
    try {
      const page = await browser.newPage({viewport: {width:1280, height:720}});
      const errors = await configure(page, "chrome", cpu, url);
      await page.goto(url + "/");
      await page.waitForLoadState("networkidle");
      console.log(await probe(page));
      await page.locator("#about").click();
      await page.locator(".check-start").click();
      await page.mouse.move(840,340);
      await page.mouse.down();
      const start = Date.now();
      let i = 0;
      while (Date.now() - start < 8300) {
        await page.mouse.move(840 + 130 * Math.sin(i / 17), 340 + 98 * Math.sin(i / 24));
        i++;
      }
      await page.mouse.up();
      const report = page.locator(".frame-notice").filter({hasText:/draws\/s/});
      await report.waitFor({timeout:5000});
      console.log(await report.innerText());
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.goto(url + "/cosmos.html#earth");
      const session = await page.context().newCDPSession(page);
      const cycles = Number(process.env.CYCLES || 12);
      const elapsed = Date.now();
      for (let round = 0; round < cycles; round++) {
        for (const id of ["jupiter", "saturn", "moon", "earth"]) {
          await page.goto(url + "/cosmos.html#" + id);
          await page.waitForFunction((id) =>
            document.querySelector("#sky-title")?.textContent.toLowerCase() ===
              id &&
            !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"), id);
          await page.mouse.move(820, 335);
          await page.mouse.down();
          await page.mouse.move(940, 450, {steps:6});
          await page.mouse.up();
          for (const delta of [-160, -120, 110]) await page.mouse.wheel(0, delta);
          await page.locator("#center").click();
        }
        if (!round || (round + 1) % 4 === 0 || round + 1 === cycles) {
          await session.send("HeapProfiler.collectGarbage");
          const {usedSize} = await session.send("Runtime.getHeapUsage");
          const {nodes, jsEventListeners} = await session.send("Memory.getDOMCounters");
          console.log({round:round+1, ms:Date.now()-elapsed, heapMiB: +(usedSize/1048576).toFixed(2), nodes, jsEventListeners});
        }
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }
} finally { close(); }
