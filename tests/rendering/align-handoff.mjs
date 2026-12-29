// Exercise Night Sky independently of the planner and its event search.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const start = new Date("2026-12-21T19:16:00Z");
const eclipse = new Date("2024-04-08T18:41:36.700Z");
const site = ["Custom", 32.725, -97.321];
const {url, close} = await serve({prefix:"/Planetory"});
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({viewport:{width:320,height:568},
        timezoneId:"Pacific/Honolulu", hasTouch:true, reducedMotion:"reduce"});
      page.setDefaultTimeout(6000);
      const errors = await configure(page, engine, false, url);
      await page.clock.setFixedTime(start);
      await page.route(url + "/aligns.html", route =>
        route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><title>Transfer test</title>"}));
      await page.goto(url + "/aligns.html");
      const open = async () => {
        await page.evaluate(async ({site, time}) => {
          const {openNightSky} = await import("./align-handoff.js");
          openNightSky(site, time, "moon", ["moon","sun"]);
        }, {site, time:+eclipse});
        await page.waitForURL(url + "/cosmos.html#night-sky");
        await page.locator(".map-pin.located[data-id=moon]").waitFor();
      };
      await open();
      const clock = page.locator("#night-time");
      assert.equal(await clock.getAttribute("datetime"), eclipse.toISOString());
      assert.match(await clock.innerText(), /Preview · 8 Apr 2024, 18:41:36 UTC/);
      assert.equal(await page.locator("#night-place span").textContent(),"Custom");
      await page.locator(".map-pin.night-companion[data-id=sun]").waitFor();
      await page.locator("#night-list").tap();
      await page.locator(".night-alignment [data-locate=sun]").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("#night-next").tap();
      await clock.filter({hasText:"19:41:36 UTC"}).waitFor();
      await page.clock.setFixedTime(new Date(+start + 60000));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.locator("#night-prev").tap();
      await clock.filter({hasText:"18:41:36 UTC"}).waitFor();
      assert.equal(await clock.getAttribute("datetime"), eclipse.toISOString());
      await page.locator("#night-aligns").tap();
      await page.waitForURL(url + "/aligns.html");
      const data = await page.evaluate(async () => {
        const {takeAlignment} = await import("./align-handoff.js");
        return [takeAlignment(), takeAlignment()];
      });
      assert.deepEqual(data,[{place: site, time:+eclipse, target:"moon"}, null]);
      await open();
      await page.locator("#night-now").tap();
      await clock.filter({hasText:"19:17 UTC"}).waitFor();
      assert.doesNotMatch(await clock.innerText(), /Preview/);
      assert.equal(await page.locator(".night-companion").count(),0);
      await page.reload();
      await clock.locator("small").waitFor();
      assert.equal(await page.locator("#night-place span").textContent(),"Kolkata");
      assert.deepEqual(errors, []);
      console.log(engine,"alignment preview, frozen clock, focus, return, Now and reload passed");
    } finally { await browser.close(); }
  }
} finally { close(); }
