import assert from "node:assert/strict";

// The fixed Kolkata Moon–Spica fixture starts at the geocentric minimum.
export async function checkView(page, engine) {
  const plot = page.locator("#plot"), moment = page.locator("#moment");
  const control = name => page.locator("#plot-" + name);
  const expectZoom = z => page.waitForFunction(
    z => parseFloat(document.querySelector("#plot-zoom").textContent) === z, z);
  const expectPan = x => page.waitForFunction(
    x => Number(document.querySelector("#plot").dataset.panX) === x, x);
  const start = await moment.textContent();
  const size = await plot.boundingBox();

  // Target the Moon's disc, independently of any accessible text alternatives.
  await plot.tap({position:{x:size.width * .52, y:size.height * .77}});
  await page.locator("#inspect").filter({hasText:"Moon"}).waitFor();
  assert.equal(await control("targets").getByRole("button",{name:"Moon"}).getAttribute("aria-pressed"), "true");
  await control("reset").tap();
  await control("in").press("Enter");
  await expectZoom(1.5);

  const {x,y,width,height} = await plot.boundingBox();
  await page.mouse.move(x + .3 * width, y + .5 * height);
  await page.mouse.down();
  await page.mouse.move(x + .4 * width, y + .5 * height, {steps:5});
  await page.mouse.up();
  await page.waitForFunction(() => Number(document.querySelector("#plot").dataset.panX) > 10);
  await control("out").tap();
  await expectZoom(1);
  await plot.press("Home");
  await expectPan(0);
  assert.equal(await moment.textContent(), start, engine + " camera gestures changed the event time");

  await control("expand").tap();
  await page.waitForFunction(h => document.querySelector("#plot").clientHeight > h, size.height);
  await control("expand").tap();
  await page.waitForFunction(h => Math.abs(document.querySelector("#plot").clientHeight - h) < 2, size.height);

  const play = control("play");
  await play.tap();
  await page.waitForFunction(t => document.querySelector("#moment").textContent !== t, start);
  assert.match(await play.getAttribute("aria-label"), /pause/i);
  await play.tap();
  const paused = await moment.textContent();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await moment.textContent(), paused, "Simulation continued after pause");
  await page.locator("#times button").nth(1).tap();
  assert.equal(await moment.textContent(), start);
}
