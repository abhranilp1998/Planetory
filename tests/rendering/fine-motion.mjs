// Mix browser wheel events with deterministic fine pixel bursts. Observe the
// projected hit region after each refresh, independent of camera internals.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const baseline = process.env.BASELINE === "1", cpu = process.env.CPU === "1";
const {url, close} = process.env.PAGES === "1"
  ? {url:"https://abhranilp1998.github.io/Planetory",close(){}}
  : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, {recursive:true});
const results = [];
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome", "webkit", "firefox"]) {
    const browser = await launch(engine, cpu);
    try {
      const page = await browser.newPage({ viewport:{width:1280,height:760} });
      const errors = await configure(page, engine, cpu, url);
      for (const [route, selector, multiplier] of [
        ["/",'.hit[data-id="earth"]', .0018 * 1.06],
        ["/cosmos.html#venus","#focus-object", .0022],
      ]) {
        await page.goto(url + route, { timeout:60000 });
        const disk = page.locator(selector);
        await disk.waitFor();
        await page.waitForTimeout(1450);
        const rect = await disk.boundingBox();
        const at = {x:Math.round(rect.x+rect.width*.58),y:Math.round(rect.y+rect.height*.47)};
        await page.mouse.move(at.x,at.y);
        await page.mouse.wheel(0,-10);
        await page.waitForTimeout(330);
        assert.ok((await disk.boundingBox()).width > rect.width+1, engine+" wheel missed");
        await page.mouse.wheel(0,10);
        await page.waitForTimeout(320);
        const data = await disk.evaluate(async (disk,{at,multiplier}) => {
          const frame = () => new Promise(requestAnimationFrame);
          const width = () => disk.getBoundingClientRect().width;
          await frame();
          const base = width(), deltas = [...Array(20).fill(-5.5),...Array(8).fill(5.5)];
          const positions = [];
          let applied = 0, consumed = 0;
          for (const dy of deltas) {
            for (const scale of [.25,.75]) {
              const event = new WheelEvent("wheel", {deltaY:dy*scale, deltaMode:0,
                clientX:at.x,clientY:at.y, bubbles:true, cancelable:true});
              if (!document.elementFromPoint(at.x,at.y).dispatchEvent(event)) consumed++;
            }
            applied -= dy;
            await frame();
            positions.push([width(),base*Math.exp(applied*multiplier)]);
          }
          const last = width();
          await new Promise(done => setTimeout(done,300));
          return {consumed, n:deltas.length*2,
            first:positions.findIndex(([w])=>w>base+.2)+1,
            lag:Math.max(...positions.map(([w,expected])=>Math.abs(w-expected))),
            tail:Math.abs(width()-last), reversal:positions[20][0]<positions[19][0],
            error:Math.abs(width()-positions.at(-1)[1])};
        },{at,multiplier});
        console.log(engine,route,JSON.stringify(data));
        results.push({engine,route,...data});
        assert.equal(data.consumed,data.n);
        if (!baseline) {
          assert.equal(data.first,1);
          assert.ok(data.reversal && data.lag<.55 && data.tail<.1 && data.error<.55);
        }
      }
      assert.deepEqual(errors,[]);
    } finally {await browser.close()}
  }
} finally {
  close();
  await writeFile(resolve(out,"fine-motion.json"),JSON.stringify(results,null,2));
}
