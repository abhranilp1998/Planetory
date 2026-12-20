// A catalog entry alone cannot guarantee the disclosure reaches either UI.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { moonNote, moonRadii, moonSources } from "../../dist/moon-geometry.js";
import { objects } from "../../dist/cosmic-objects.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive:true });
const { url, close } = process.env.PAGES === "1"
  ? { url:"https://abhranilp1998.github.io/Planetory", close(){} } : await serve();
const engines = process.argv.slice(2);
try {
  for (const [engine,width,height] of [["chrome",360,740],["webkit",768,1024],["firefox",1366,850]]) {
    if (engines.length && !engines.includes(engine)) continue;
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});
      const errors = await configure(page, engine, false, url);
      const map = url + "/assets/models/";
      const interruptTitan = process.env.PAGES !== "1";
      if (interruptTitan) {
        // Exhaust the initial pair and the one bounded recovery. The
        // manual Retry button must still work on a persistent outage.
        for (const file of ["titan-small.webp", "titan.webp"])
          await page.route(map + file + "*", route => route.abort(), {times:2});
      }
      page.on("requestfailed", request => {
        if (request.url().startsWith(map))
          console.log("request failed", request.url().slice(map.length), request.failure()?.errorText);
      });
      page.on("response", response => {
        if (response.url().startsWith(map) && !response.ok())
          console.log("bad status", response.url().slice(map.length), response.status());
      });
      page.setDefaultTimeout(12000);
      page.setDefaultNavigationTimeout(60000);
      for (const deep of [false,true]) {
        const destination = deep ? "/cosmos.html#" : "/#/local/";
        for (const id of Object.keys(moonRadii)) {
          const body = objects.get(id);
          await page.goto(url + destination + id);
          // Separate the 15 s model timeout from the UI's ability to recover.
          // A retry is reported and never counted as a clean initial load.
          const unavailable = ".model-notice[data-state=unavailable]:not([hidden])";
          await page.waitForFunction(([title,name]) =>
            document.querySelector(title)?.textContent === name &&
            !document.querySelector(".model-notice[data-state=loading]:not([hidden]),#sky-stage.flying"),
            [deep ? "#sky-title" : "#hero-title",body.name], {timeout:20000}).catch(async error => {
              await page.screenshot({path:resolve(out,engine+"-"+id+"-sources-failure.png")});
              console.log(engine, destination, id, errors,
                await page.locator(".model-notice:not([hidden])").allTextContents());
              throw error;
            });
          const retry = page.locator(unavailable + " button").first();
          if (interruptTitan && !deep && id === "titan")
            await retry.waitFor({timeout:5000});
          if (await retry.isVisible()) {
            console.log("retry required", engine, destination, id);
            await page.screenshot({path:resolve(out,engine+"-"+id+"-retry.png")});
            await retry.tap();
          }
          await page.locator(".model-notice:not([hidden])").first().waitFor({state:"hidden",timeout:20000});
          if (interruptTitan && !deep && id === "titan")
            await page.locator('.hit[data-id="titan"]:not([hidden])').waitFor();
          await page.locator(deep ? "#notes-open" : "#hero-secondary").tap();
          const info = page.locator(".oi-dialog[open]");
          assert.equal(await info.locator("#oi-name").textContent(),body.name);
          await info.locator(".oi-evidence summary").tap();
          assert.ok((await info.locator(".oi-evidence").textContent()).includes(moonNote(id)),id);
          await info.getByRole("button",{name:"Compare",exact:true}).tap();
          assert.ok(await info.locator(".oi-source-type").count()===2);
          await info.getByRole("button",{name:"Sources",exact:true}).tap();
          const refs = await info.locator(".oi-ref").evaluateAll(nodes => nodes.map(n => n.href));
          for (const [,href] of moonSources(id)) assert.ok(refs.includes(href), id + " " + href);
          assert.ok((await info.locator(".oi-content").textContent()).includes(moonNote(id)),id);
          assert.ok(await info.locator(".oi-content").evaluate(el => el.scrollWidth <= el.clientWidth+2),id);
          if (deep && ["miranda","triton","titan","mimas"].includes(id))
            await page.screenshot({path:resolve(out,engine+"-"+id+"-sources.png")});
          await info.getByRole("button",{name:"Close info"}).tap();
          await info.waitFor({state:"hidden"});
        }
        console.log(engine, destination, Object.keys(moonRadii).length, "moon disclosures");
      }
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
