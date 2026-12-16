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
      page.setDefaultTimeout(12000);
      page.setDefaultNavigationTimeout(60000);
      for (const deep of [false,true]) {
        const destination = deep ? "/cosmos.html#" : "/#/local/";
        for (const id of Object.keys(moonRadii)) {
          const body = objects.get(id);
          await page.goto(url + destination + id);
          await page.waitForFunction(([title,name]) =>
            document.querySelector(title)?.textContent === name &&
            !document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"),
            [deep ? "#sky-title" : "#hero-title",body.name]);
          await page.locator(deep ? "#notes-open" : "#hero-secondary").tap();
          const info = page.locator(".oi-dialog[open]");
          assert.equal(await info.locator("#oi-name").textContent(),body.name);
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
