// Keep an older Contents document alive while a new map is served.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { configure, launch } from "./browsers.mjs";
import { serve } from "./server.mjs";

const { url, close } = await serve({cache:true});
const html = await readFile(new URL("../../dist/contents.html",import.meta.url),"utf8");
const old = html.replace(/belt-data\.js\?v=[a-f0-9]{10}/g,"belt-data.js?v=atlas-32");
const hash = createHash("sha256").update(old.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).digest("base64");
const previous = old.replace(/'sha256-[^']+'/, "'sha256-"+hash+"'");
const engines = process.argv.slice(2);
try {
  for(const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    try {
      const context = await browser.newContext({reducedMotion:"reduce"});
      for (const legacy of [true,false]) {
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        const errors = await configure(page,engine,false,url);
        const requests = [];
        page.on("request", r => { if(r.url().includes("/belt-data.js")) requests.push(r.url()); });
        if (legacy) await page.route(url+"/contents.html",route=>route.fulfill({body:previous,contentType:"text/html"}),{times:1});
        await page.goto(url+"/contents.html");
        await page.locator(".atlas-chapter").first().waitFor();
        await page.keyboard.press("/");
        await page.locator("dialog[open] .atlas-search").fill("Apollonia");
        const result = page.locator('.atlas-quick a[href$="belt=358"]').first();
        await result.waitFor();
        assert.match(requests[0], legacy ? /atlas-32$/ : /v=[a-f0-9]{10}$/);
        await result.click();
        await page.locator("dialog[open] .enc-model canvas[aria-busy=false]").first().waitFor();
        assert.match(await page.locator("dialog[open]").innerText(),/Apollonia/);
        assert.match(requests.at(-1),/v=[a-f0-9]{10}$/);
        assert.deepEqual(errors,[]);
        console.log(engine,legacy?"older":"fresh","Contents → Apollonia",requests);
      }
    } finally {await browser.close();}
  }
} finally {close();}
