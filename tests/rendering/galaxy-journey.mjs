// Prove the shipped hit targets and controls operate the volume. The separate
// galaxies fixture compares isolated model orientations to the survey images.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { galaxyIds, objects } from "../../dist/cosmic-objects.js";
import { volumeNote } from "../../dist/volumes.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} } : await serve();
const engines = process.argv.slice(2);
function distance(a,b) {
  let d = 0;
  for (let i=0; i<a.length; i++) if (i%4 !== 3) d += Math.abs(a[i]-b[i]);
  return d/(a.length*0.75);
}
try {
  for (const [engine,width,height] of [["chrome",390,844],["webkit",768,1024],["firefox",1366,850]]) {
    if (engines.length && !engines.includes(engine)) continue;
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, reducedMotion:"reduce" });
      const errors = await configure(page, engine, false, url);
      const focus = page.locator("#focus-object");
      await page.goto(url + "/cosmos.html#milky-way");
      await page.evaluate(async () => {
        const { Volumes } = await import("./volumes.js");
        const draw = Volumes.prototype.draw;
        // Observe the actual render. A fixed delay can expire between the
        // preview and a later frame that paints the completed detail job.
        Volumes.prototype.draw = function (...args) {
          const start = performance.now();
          const result = draw.apply(this, args);
          window.settledGalaxy = result && this.frame && start - this.moved >= 115 &&
            !this.detail && !this.compact ? this.id : null;
          return result;
        };
      });
      const settle = async id => {
        // Require a draw after this specific drag or reset, even when the
        // previous frame was a settled view of the very same object.
        await page.evaluate(() => { window.settledGalaxy = null; });
        await page.waitForFunction(id => window.settledGalaxy === id, id, {timeout:12000});
      };
      for (const id of galaxyIds) {
        const n = objects.get(id);
        await page.evaluate(id => { location.hash = id; }, id);
        await page.waitForFunction(name =>
          document.querySelector("#sky-title")?.textContent === name &&
          !document.querySelector("#sky-stage.flying,.model-notice:not([hidden])"), n.name);
        await settle(id);
        const box = await focus.boundingBox();
        const x = Math.round(box.x + box.width/2), y = Math.round(box.y + box.height/2);
        const r = Math.min(126, Math.floor(box.width * 0.32));
        assert.ok(r>55 && x>r && x+r<width && y>r && y+r<height,id);
        const clip = {x:x-r,y:y-r,width:2*r,height:2*r};
        const pixels = async () => PNG.sync.read(await page.screenshot({clip})).data;
        const home = await pixels();
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(x+Math.min(105, r), y+80, {steps:6});
        await page.mouse.up();
        await page.mouse.move(3,3);
        await settle(id);
        const delta = distance(home, await pixels());
        console.log(engine,id,"drag RGB",delta.toFixed(2));
        assert.ok(delta>1.5,id+" failed rotation");
        await page.locator("#center").tap();
        await settle(id);
        const restored = distance(home,await pixels());
        assert.ok(restored<delta*0.45,id+" reset RGB "+restored);
        if (["whirlpool","centaurus-a","cigar","triangulum","sculptor"].includes(id))
          await page.screenshot({path:resolve(out,engine+"-scene-"+id+".png")});
        await page.locator("#notes-open").tap();
        const dialog = page.locator("dialog[open]");
        await dialog.locator(".oi-tabs button").filter({hasText:"Sources"}).tap();
        assert.ok((await dialog.innerText()).includes(volumeNote(n)),id);
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
      }
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
