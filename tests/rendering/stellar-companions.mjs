import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { objects } from "../../dist/cosmic-objects.js";
import { projectDisks } from "../../dist/stellar-companions.js";
import { volumeCamera } from "../../dist/volume-raster.js";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const {url, close} = process.env.PAGES === "1"
  ? {url: "https://abhranilp1998.github.io/Planetory", close() {}} : await serve();
const engines = process.argv.slice(2);
const pairs = [...objects.values()].filter(n => n.skyPair);
assert.equal(pairs.length, 16);

async function visit(page, n) {
  await page.evaluate(id => { location.hash = id; }, n.id);
  await page.waitForFunction(name =>
    document.querySelector("#sky-title")?.textContent === name &&
    !document.querySelector("#sky-stage.flying,.model-notice:not([hidden])"), n.name);
  await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
}

async function checkDiagrams(page, engine) {
  const summary = page.locator("#subject .stellar-pair");
  const detail = page.locator("dialog[open] .stellar-pair");
  for (const n of [...pairs, objects.get("arcturus")]) {
    await visit(page, n);
    if (!n.skyPair) {
      assert.equal(await summary.count(), 0, "rejected fit removed");
      continue;
    }
    const p = n.skyPair;
    assert.ok((await summary.innerText()).includes(p.separation.toFixed(3) + "″"));
    assert.equal(await summary.count(), 1, n.id);
    const [model, header] = await Promise.all(["#focus-object","#subject"].map(s => page.locator(s).boundingBox()));
    if (!n.radiusPair)
      assert.ok(model.y + model.height < header.y, n.id + " model overlaps title");
    await page.locator("#notes-open").tap();
    await detail.waitFor({ state: "visible" });
    const label = await detail.innerText();
    assert.ok(label.includes("Grade " + p.quality));
    assert.ok(label.includes("± " + p.error.toFixed(3)));
    const size = await detail.locator("svg").boundingBox();
    assert.ok(size.width > 95 && size.height > 100, "SVG clipped to icon dimensions");
    const toggle = detail.locator("button");
    for (const common of [false, true, false]) {
      if ((await toggle.getAttribute("aria-pressed")) !== String(common)) await toggle.tap();
      const [x,y,overflow] = await detail.evaluate(el => {
        const [a,b] = [...el.querySelectorAll("circle")].slice(1).map(c => [c.cx.baseVal.value, c.cy.baseVal.value]);
        return [b[0]-a[0], b[1]-a[1], el.scrollWidth - el.clientWidth];
      });
      assert.ok(overflow <= 1, n.name + " diagram scrolls horizontally");
      const length = common ? p.separation * 100 / 16 : 80;
      assert.ok(Math.hypot(x - p.dx * length, y - p.dy * length) < 0.01);
      if (["mizar","dschubba","castor"].includes(n.id))
        await page.screenshot({path:resolve(out,[engine,n.id,common ? "common" : "fit"].join("-")+".png")});
    }
    await page.keyboard.press("Escape");
    await detail.waitFor({state:"hidden"});
  }
}

async function checkDisks(page, engine, cpu, width) {
  for (const id of ["capella","castor","menkalinan"]) {
    const n = objects.get(id);
    await visit(page, n);
    const box = await page.locator("#focus-object").boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const pair = projectDisks(n, volumeCamera(id), box.width / 2);
    const name = [engine, cpu ? "cpu" : "gl", width, id].join("-");
    const capture = async suffix =>
      PNG.sync.read(await page.screenshot({path:resolve(out, name + suffix + ".png")}));
    const green = (png, i, j) => png.data[4 * (Math.round(x+i) + width * Math.round(y+j)) + 1];
    function check(png) {
      for (const p of pair)
        for (const angle of [0,1.57,3.14,4.71])
          assert.ok(green(png,p.x+0.65*p.r*Math.cos(angle),p.y+0.65*p.r*Math.sin(angle)) > 75,
            name + " missing disk " + p.star.label);
      assert.ok(green(png,0,0) < 120, name + " missing gap");
    }
    check(await capture(""));
    if (width > 500 && id === "capella") {
      await page.mouse.move(x + pair[0].x, y + pair[0].y);
      await page.mouse.down();
      await page.mouse.move(x + pair[0].x + 180, y + pair[0].y + 25, {steps:10});
      await page.mouse.up();
      await page.waitForTimeout(250);
      const rotated = await capture("-turned");
      assert.ok(green(rotated,0,0) > 100, "two projected disks should approach on drag");
      await page.locator("#center").click();
      await page.waitForTimeout(400);
      check(await capture("-reset"));
    }
  }
}

try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    for (const cpu of [false, true]) {
      const browser = await launch(engine,cpu);
      try {
        for (const [width,height] of [[320,640],[1280,800]]) {
          const page = await browser.newPage({viewport:{width,height},hasTouch:width<500,reducedMotion:"reduce"});
          page.setDefaultTimeout(7000);
          const errors = await configure(page,engine,cpu,url);
          await page.goto(url + "/cosmos.html#capella");
          console.log(engine,cpu,width,await probe(page));
          if (!cpu && width === 320) await checkDiagrams(page,engine);
          await checkDisks(page,engine,cpu,width);
          assert.deepEqual(errors,[]);
          await page.close();
        }
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
