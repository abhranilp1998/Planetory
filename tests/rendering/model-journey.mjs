// Exercise the shipped controls, including the trip to a separate source
// image and back. Reduced motion makes the returned frame comparable.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { objects } from "../../dist/cosmic-objects.js";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} } : await serve();
const engines = process.argv.slice(2);
const selected = process.env.OBJECTS?.split(",") || ["sgr-a", "m87-star", "miranda", "triton"];
function difference(a, b) {
  let sum = 0;
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; ++i)
    if (i % 4 !== 3) sum += Math.abs(a[i] - b[i]);
  return sum / (a.length * 0.75);
}

async function visit(page, prefix, id) {
  const body = objects.get(id);
  const hole = body.category === "black-holes";
  const snap = name => page.screenshot({ path: prefix + "-" + id + "-" + name + ".png" });
  const route = url + "/cosmos.html#" + id;
  if (page.url() !== route) await page.goto(route);
  await page.waitForFunction(name => document.querySelector("#sky-title")?.textContent === name &&
    !document.querySelector(".model-notice:not([hidden]), #sky-stage.flying"), body.name);
  if (!hole) {
    // A visible preview is already usable. A full map arriving during Full
    // image must not masquerade as a pose change. Wait for the viewer to
    // request the large asset before joining its existing decode promise.
    await page.waitForFunction(path => performance.getEntriesByType("resource")
      .some(entry => entry.name.endsWith(path) && entry.responseEnd > 0),
      "/assets/models/" + id + ".webp", {timeout:20000});
    const state = await page.evaluate(async key => {
      const {prepareMoon, moonDetailStatus} = await import("./moon-model.js");
      await prepareMoon(key, true);
      return moonDetailStatus(key);
    }, id);
    assert.equal(state, "ready", id + " detailed texture");
  }
  await page.evaluate(() => document.fonts.ready);
  const focus = page.locator("#focus-object");
  const settle = async () => {
    // Allow the 115 ms interaction preview to expire and two idle frames to draw.
    await page.waitForTimeout(360);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  };
  await settle();
  const box = await focus.boundingBox();
  const x = Math.round(box.x + box.width/2), y = Math.round(box.y + box.height/2);
  const r = Math.floor(Math.min(box.width, box.height)*0.41);
  const clip = {x:x-r, y:y-r, width:2*r, height:2*r};
  const frame = async () => PNG.sync.read(await page.screenshot({clip})).data;
  const start = await frame();
  await snap("home");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, Math.max(y - 230, 104), {steps:11});
  await page.mouse.up();
  await page.mouse.move(8, 4);
  await settle();
  const drag = difference(start, await frame());
  assert.ok(drag > 2, id + " drag had little effect " + drag);
  await snap("drag");
  await page.locator("#closer").tap();
  await settle();
  const magnified = await frame();
  await page.locator(hole ? "#center" : "#mapped-side").tap();
  await settle();
  const reset = difference(start, await frame());
  assert.ok(difference(magnified, start) > 3 && reset < drag*0.4, id + " reset " + reset);
  if (hole) {
    await page.locator("#event-view").tap();
    await settle();
    assert.ok(difference(start, await frame()) > 5, id + " disk angle");
    await snap("edge");
  }
  const pose = await frame();
  await page.locator("#inspect").tap();
  await page.locator("#restore").waitFor();
  await page.waitForFunction(src => performance.getEntriesByType("resource")
    .some(entry => entry.name.includes(src)), body.image.slice(1));
  await settle();
  const photo = difference(pose, await frame());
  assert.ok(photo > 5, id + " full image " + photo);
  await snap("photo");
  await page.locator("#photo-larger").tap();
  await page.locator("#photo-fit").tap();
  await page.keyboard.press("Escape");
  await page.locator("#restore").waitFor({state:"hidden"});
  await settle();
  const restored = difference(pose, await frame());
  assert.ok(restored < 2, id + " lost pose on exiting image " + restored);
  await page.locator("#notes-open").tap();
  const info = page.locator(".oi-dialog[open]");
  await info.getByRole("button", {name:"Sources",exact:true}).tap();
  assert.ok(await info.locator('a[href="' + body.imageSource + '"]').count(), id + " image credit");
  assert.match(await info.innerText(), hole ? /Schwarzschild|non.spinning/i : /Voyager/i);
  await page.keyboard.press("Escape");
  await info.waitFor({state:"hidden"});
  await page.locator("#credits button").first().tap();
  await page.locator("#close-sheet").waitFor();
  assert.match(await page.locator("dialog[open]").innerText(), hole ? /EHT/i : /Voyager/i);
  await page.locator("#close-sheet").tap();
  console.log(id, "RGB drag, reset, photo, return", [drag, reset, photo, restored].map(v=>v.toFixed(2)));
}
try {
  for (const [engine,width,height] of [["chrome",390,844],["webkit",768,1024],["firefox",1366,850],["swiftshader",320,640]]) {
    if (engines.length && !engines.includes(engine)) continue;
    for (const cpu of [false, true]) {
      const browser = await launch(engine, cpu);
      const prefix = resolve(out, engine + (cpu ? "-cpu" : "-gl"));
      try {
        const page = await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});
        page.setDefaultTimeout(12000);
        if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
        const errors = await configure(page, engine, cpu, url);
        await page.goto(url + "/cosmos.html#" + selected[0]);
        console.log(engine, cpu, width, height, await probe(page));
        try {
          for (const id of selected) await visit(page, prefix, id);
          assert.deepEqual(errors, []);
        } catch (error) {
          console.log(errors);
          await page.screenshot({path:prefix+"-failure.png"});
          throw error;
        }
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
