// Fixed UTC dates exercise both season states independently of today's date.
// Simulate an interrupted optional figure download only against local files.
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive:true });
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url:"https://abhranilp1998.github.io/Planetory", close(){} } : await serve();
const engines = process.argv.slice(2);
try {
  for (const [engine,width,height] of [["chrome",390,844],["webkit",320,568],["firefox",1366,850]]) {
    if (engines.length && !engines.includes(engine)) continue;
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ viewport:{width,height}, reducedMotion:"reduce", hasTouch:true });
      page.setDefaultTimeout(11000);
      if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
      const errors = await configure(page, engine, false, url);
      const shot = id => page.screenshot({path:resolve(out,engine+"-shower-"+id+".png")});
      let attempts = 0;
      if (!live) await page.route("**/constellation-data.js*", route =>
        ++attempts === 1 ? route.abort() : route.continue());
      await page.clock.setFixedTime(new Date("2026-12-14T00:00:00Z"));
      await page.goto(url + "/");
      const tap = name => page.locator(name).tap();
      const pause = async () => {
        await tap("#time-toggle");
        await tap('[data-rate="0"]');
        await page.keyboard.press("Escape");
        assert.equal(await page.innerText("#time-badge"), "PAUSED");
      };
      const enter = async id => {
        await tap('#library a[href="#/shower/' + id + '"]');
        await page.waitForURL("**/#/shower/" + id);
        await page.waitForTimeout(440);
        assert.equal(await page.locator("#orbits").isVisible(), false);
        const overlap = await page.evaluate(() => {
          const tag = document.querySelector(".body-tag.major:not([hidden])");
          if (!tag) return false;
          const a = tag.getBoundingClientRect();
          const b = document.querySelector("#hero").getBoundingClientRect();
          return a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top;
        });
        assert.ok(!overlap, "Earth label crossed into shower copy");
      };
      try {
        await tap('[data-nav="phenomena"]');
        await page.locator(".shower-card").first().waitFor();
        assert.equal(await page.locator(".shower-card").count(), 9);
        await enter("gem");
        assert.equal(await page.innerText("#time-badge"), "SIM");
        assert.match(await page.innerText("#hero-kicker"), /simulation.+in season/i);
        await page.keyboard.press("i");
        const log = page.locator(".enc-dialog[open]");
        await log.locator(".enc-row").first().tap();
        assert.match(await log.innerText(), /3200 Phaethon/);
        await page.keyboard.press("Escape");
        await log.waitFor({state:"hidden"});
        await pause();
        await tap("#hero-action");
        await enter("per");
        assert.match(await page.innerText("#hero-kicker"), /simulation.+off season/i);
        assert.equal(await page.innerText("#time-badge"), "PAUSED");
        if (!live) assert.equal(attempts, 2);
        await shot("per");
        await tap("#labels");
        assert.equal(await page.getAttribute("#labels","aria-pressed"),"false");
        await tap("#labels");
        await tap("#zoom-in");
        await page.locator("#camera-value").waitFor();
        await tap("#recenter");
        await page.locator("#camera-value").waitFor({state:"hidden"});
        await tap("#zoom-out");
        await page.waitForURL("**/#/explorer");
        await page.getByRole("heading", {name:"Earth", exact:true}).waitFor();
        assert.ok(await page.locator("#orbits").isVisible());
        await tap("#time-toggle");
        await tap("#return-now");
        assert.equal(await page.innerText("#time-badge"), "LIVE");
        if (!live) {
          await page.clock.setFixedTime(new Date("2027-04-23T05:00:00Z"));
          await page.goto(url + "/#/phenomena");
          await page.getByText("IMO 2027 calendar").waitFor();
          await enter("lyr");
          assert.match(await page.innerText("#hero-facts"),/Apr 23/);
          assert.match(await page.innerText("#hero-kicker"),/in season/i);
          await shot("2027-lyr");
          for (const [date,peak,state] of [
            ["2026-12-26","2027 peak",/off season/i],
            ["2026-12-28","2027 peak",/in season/i],
            ["2027-12-26","Typical peak",/in season/i],
            ["2028-01-03","Typical peak",/in season/i],
          ]) {
            await page.clock.setFixedTime(new Date(date+"T12:00:00Z"));
            await page.goto(url+"/#/phenomena");
            await enter("qua");
            await page.waitForFunction(peak=>document.querySelector("#hero-facts").textContent
              .toLowerCase().includes(peak.toLowerCase()),peak);
            assert.match(await page.innerText("#hero-kicker"),state);
          }
        }
        assert.deepEqual(errors, []);
        console.log(engine,"calendar, simulated season states, keyboard log, clock, zoom and return", {attempts});
      } catch (err) {
        console.log(errors);
        await shot("failure");
        throw err;
      }
    } finally { await browser.close(); }
  }
} finally { close(); }
