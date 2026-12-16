// Check real button interactions and rendered pixels above the old 6× stop.
// The independent polar projection and the archive inspector have their own lens.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const {url,close} = live ? {url:"https://abhranilp1998.github.io/Planetory", close(){}} : await serve();
const engines = process.argv.slice(2);
function difference(a,b) {
  let sum = 0;
  for (let i=0; i<a.length; i++) sum += Math.abs(a[i]-b[i]);
  return sum / a.length;
}
async function check(engine) {
  const browser = await launch(engine);
  const page = await browser.newPage({viewport:{width:1120,height:780}, reducedMotion:"reduce"});
  const errors = await configure(page,engine,false,url);
  page.setDefaultTimeout(9500);
  page.setDefaultNavigationTimeout(live ? 60000 : 18000);
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
  const readout = page.locator(".zoom-choice:not([hidden]) span,.lens-readout:not([hidden])");
  const capture = async () => PNG.sync.read(await page.screenshot({
    clip:{x:512,y:202,width:488,height:362},
  })).data;
  const wait = ms => page.waitForTimeout(ms);
  try {
    for (const id of ["titan","vesta","andromeda","tarantula","pleiades","hudf","sn-1987a","moon"]) {
      const route = url + "/cosmos.html#" + id;
      await page.goto(route);
      await page.locator("#closer").waitFor();
      await page.waitForFunction(() => document.querySelector("#sky-title")?.textContent &&
        !document.querySelector(".model-notice:not([hidden]), #sky-stage.flying"));
      await wait(440);
      const home = await capture();
      for (let i=0; i<9; i++) await page.locator("#closer").click();
      await readout.filter({hasText:/digital/}).waitFor();
      await wait(430);
      assert.equal(page.url(),route);
      const scale = parseFloat(await readout.innerText());
      assert.ok(scale>10,id+" reached only "+scale);
      const close = await capture();
      await page.screenshot({path:resolve(out,engine+"-digital-"+id+".png")});
      await page.locator("#center").click();
      await readout.waitFor({state:"hidden"});
      await wait(450);
      const reset = await capture();
      const changed = difference(home,close), restored = difference(home,reset);
      console.log(engine,id,scale,"× · changed",changed.toFixed(2),"return",restored.toFixed(2));
      assert.ok(changed > 0.5 && restored < Math.max(2,changed*0.4),id);
      assert.equal(page.url(),route);
    }
    assert.deepEqual(errors,[]);
  } catch (e) {
    console.log(page.url(),errors);
    await page.screenshot({path:resolve(out,engine+"-error.png")});
    throw e;
  } finally { await browser.close(); }
}
try {
  for (const name of engines.length ? engines : ["chrome","webkit","firefox"]) await check(name);
} finally { close(); }
