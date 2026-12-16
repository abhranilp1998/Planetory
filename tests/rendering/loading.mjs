import { launch } from "./browsers.mjs";
import { serve } from "./server.mjs";
import assert from "node:assert/strict";
import { PNG } from "pngjs";

const pages = process.env.PAGES === "1";
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve({cache:true});
try {
  for (const cpu of [false, true]) {
    const browser = await launch("chrome", cpu);
    try {
      for (const saveData of [false, true]) {
        const page = await browser.newPage({
          viewport: {width:1280,height:720}, reducedMotion:"reduce",
        });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.addInitScript((saveData) => {
          Object.defineProperty(navigator, "connection", {value:{saveData}});
          window.layoutShift = 0;
          new PerformanceObserver((list) => {
            for (const shift of list.getEntries())
              if (!shift.hadRecentInput) window.layoutShift += shift.value;
          }).observe({ type: "layout-shift", buffered: true });
        }, saveData);
        const session = await page.context().newCDPSession(page);
        await session.send("Network.enable");
        if (!pages && !cpu) await session.send("Network.emulateNetworkConditions", {
          offline:false, latency:80, downloadThroughput:500000, uploadThroughput:150000
        });
        for (const cache of ["cold","warm"]) {
          await page.goto(url + "/", {waitUntil:"domcontentloaded"});
          await page.locator("#hero-action").waitFor();
          const buttonMs = await page.evaluate(() => Math.round(performance.now()));
          await page.locator("#hero-secondary").click();
          await page.locator("dialog[open]").first().waitFor({timeout:5000});
          const openedMs = await page.evaluate(() => Math.round(performance.now()));
          await page.keyboard.press("Escape");
          await page.waitForLoadState("networkidle");
          const stats = await page.evaluate(() => {
            const list = performance.getEntriesByType("resource");
            return {
              transfers:list.filter((e) => e.transferSize > 0).length,
              bytes:list.reduce((n,e) => n + e.transferSize,0),
              shift:window.layoutShift,
              overlays:list.filter((e) => /earth-(clouds|night)\.webp/.test(e.name)).length,
              earth:list.filter((e) => e.name.endsWith("/textures/earth.webp")).length,
              heapMiB:Math.round(performance.memory.usedJSHeapSize / 1048576),
            };
          });
          if (!pages && cache === "warm") assert.equal(stats.transfers, 0);
          assert.equal(stats.overlays, saveData ? 0 : 2);
          assert.equal(stats.earth, 1);
          const pic = PNG.sync.read(await page.screenshot({clip:{x:675,y:210,width:160,height:155}}));
          let lit = 0;
          for (let i=0; i<pic.data.length; i+=4)
            if (pic.data[i+2] > 60 && pic.data[i+1] > 35) lit++;
          assert(lit > 1200, "Earth is unexpectedly dark");
          console.log({cpu, saveData, cache, buttonMs, openedMs, ...stats, lit});
        }
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally { await browser.close(); }
  }
} finally { close(); }
