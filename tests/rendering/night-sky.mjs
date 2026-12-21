// Local, fixed sky. The browser's clock zone deliberately differs from Kolkata.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { cities, skyClock } from "../../dist/night-guide.js";
import { nightEvents } from "../../dist/observer.js";

const start = new Date("2026-12-21T19:16Z");
const {url, close} = await serve();
const engines = process.argv.slice(2);
async function clocks(page) {
  const time = page.locator("#night-time");
  const place = page.locator("#night-place");
  const events = page.locator(".atlas-events");
  const esc = () => page.keyboard.press("Escape");
  for (const [name,lat,lon,zone] of cities) {
    await place.tap();
    await page.locator(".city-choices").getByRole("button",{name,exact:true}).tap();
    const stamp = skyClock(zone);
    await time.locator("span").filter({hasText:stamp(start).local}).waitFor();
    assert.equal(await place.locator("span").textContent(),name);
    assert.equal(await time.locator("small").innerText(),stamp(start).utc);
    await page.locator("#night-list").tap();
    await events.locator("summary").tap();
    await events.locator("time").first().waitFor();
    const rows = await events.locator("time").evaluateAll(nodes => nodes.map(n =>
      [n.dateTime,n.firstChild.textContent,n.lastChild.textContent]));
    const expected = nightEvents(start,lat,lon);
    assert.equal(rows.length,expected.length);
    for(const [i,[iso,local,utc]] of rows.entries()) {
      const date = new Date(iso);
      assert.ok(Math.abs(date - expected[i].date)<1000);
      assert.deepEqual({local,utc},stamp(date));
    }
    await esc();
  }
  await place.tap();
  await page.getByRole("button",{name:"Apply coordinates"}).tap();
  await time.locator("small").waitFor({state:"detached"});
  assert.match(await time.innerText(),/UTC/);
  await page.reload();
  await page.locator("#night-time small").waitFor();
  assert.match(await place.innerText(),/Kolkata/);
}

try {
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({viewport:{width:390,height:844},
        timezoneId:"Pacific/Honolulu", hasTouch:true, reducedMotion:"reduce"});
      page.setDefaultTimeout(5500);
      const errors = await configure(page,engine,false,url);
      await page.clock.setFixedTime(start);
      await page.goto(url+"/cosmos.html#night-sky");
      await page.locator("#night-time small").waitFor();
      await clocks(page);
      console.log(engine,"six city clocks, event dates, custom UTC and reload passed");
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
