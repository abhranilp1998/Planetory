// Chrome mobile emulation. The fixed epoch puts Kepler-32 d beside Pole view.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();

// Sample the lowest vertex of the outer orbit from actual strokes. The
// planet sits on the far side, so an accidental hit on its disk cannot pass.
async function outerOrbit(page) {
  return page.evaluate(async () => {
    const context = document.querySelector("#space, #sky-canvas").getContext("2d");
    const { beginPath, lineTo, stroke } = context;
    let line, lowest;
    context.beginPath = function (...args) {
      line = [];
      return beginPath.apply(this, args);
    };
    context.lineTo = function (x, y) {
      line?.push({ x, y });
      return lineTo.call(this, x, y);
    };
    context.stroke = function (...args) {
      if (line?.length > 32 && this.lineWidth < 1)
        for (const point of line) if (!lowest || point.y > lowest.y) lowest = point;
      return stroke.apply(this, args);
    };
    try {
      for (let i = 0; !lowest && i < 30; i++) await new Promise(requestAnimationFrame);
      if (!lowest) throw Error("No projected orbit found");
      const box = context.canvas.getBoundingClientRect();
      return [Math.round(lowest.x + box.left), Math.round(lowest.y + box.top)];
    } finally {
      Object.assign(context, { beginPath, lineTo, stroke });
    }
  });
}

async function checkLabel(page) {
  const label = await page.locator('.map-tag[data-planet="kepler-32-d"]').boundingBox();
  assert.ok(label, "Missing outer planet label");
  for (const selector of ["#angle", "#camera-value", ".view-tools"]) {
    const box = await page.locator(selector).boundingBox();
    if (!box && selector === "#camera-value") continue;
    assert.ok(box, "Missing " + selector);
    const dx = Math.min(box.x + box.width, label.x + label.width) - Math.max(box.x, label.x);
    const dy = Math.min(box.y + box.height, label.y + label.height) - Math.max(box.y, label.y);
    assert.ok(dx <= 0 || dy <= 0, selector + " overlaps Kepler-32 d by " + dx + " × " + dy);
  }
}

async function exercise(browser, deep) {
  const view = deep ? "deep" : "explorer";
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(live ? 60000 : 16000);
  const errors = await configure(page, "chrome", false, url);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points = []) => cdp.send("Input.dispatchTouchEvent", {
    type, touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y })),
  });
  const wait = ms => page.waitForTimeout(ms);
  const shot = name => page.screenshot({
    path: resolve(out, "kepler-32-" + view + "-" + name + ".png"), scale: "css",
  });
  const route = url + (deep ? "/cosmos.html#kepler-32" : "/#/system/kepler-32");
  const arrival = url + (deep ? "/cosmos.html#kepler-32-c" : "/#/local/kepler-32-c");
  const planet = page.locator((deep ? ".map-pin" : ".hit") + '[data-id="kepler-32-c"]');
  const card = page.locator("#preview.shown");
  const zoom = () => deep
    ? page.locator("#focus-object").evaluate(e => parseFloat(e.style.width))
    : page.locator("#camera-value").evaluate(e => parseFloat(e.textContent));
  const point = async () => {
    const b = await planet.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2].map(Math.round);
  };
  async function hold(at, name, path) {
    await touch("touchStart", [at]);
    await wait(600);
    await touch("touchEnd");
    await wait(120);
    assert.equal(await card.locator("strong").innerText(), name);
    assert.equal(await card.locator(".peek-type").isVisible(),path);
    assert.equal(await card.locator(".peek-data").isVisible(),path);
    assert.equal(/orbital path/i.test(await card.innerText()), path);
    if (path) assert.match(await card.innerText(), /Modeled semimajor axis\s+≈0\.131 AU/);
    const box = await card.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
    assert.equal(page.url(), route);
  }
  async function inspect(name) {
    const before = await zoom();
    await card.getByRole("button", { name: "View details" }).tap();
    const dialog = page.locator("dialog[open]");
    assert.equal(await dialog.locator("#oi-name").textContent(), name);
    await dialog.getByRole("button", { name: "Close info" }).tap();
    await dialog.waitFor({ state: "hidden" });
    await wait(380);
    assert.equal(await card.count(), 0);
    assert.equal(page.url(), route);
    assert.equal(await zoom(), before);
  }
  try {
    await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
    await page.goto(route);
    await planet.waitFor();
    await wait(1800);
    const baseline = await zoom();
    await shot("start");
    if (!deep) await checkLabel(page);
    const [x, y] = await outerOrbit(page);
    await hold([x, y], "Kepler-32 d", true);
    await inspect("Kepler-32 d");
    for (let i = 0; i <= 10; i++) {
      const radius = 16 + i * 4.7;
      await touch(i ? "touchMove" : "touchStart", [[x - radius, y], [x + radius, y]]);
      await wait(23);
    }
    await touch("touchEnd");
    await wait(550);
    const ratio = await zoom() / baseline;
    assert.ok(ratio > 3.5 && ratio < 4.3, "Pinch ratio " + ratio);
    assert.equal(await card.count(), 0);
    await hold([x, y], "Kepler-32 d", true);
    await shot("path");
    await card.locator(".peek-close").tap();
    await page.locator(deep ? "#center" : "#recenter").tap();
    await wait(700);
    assert.equal(await zoom(), baseline);
    await hold(await point(), "Kepler-32 c", false);
    await shot("planet");
    await card.locator(".peek-close").tap();
    await wait(260);
    assert.equal(await card.count(), 0);
    await hold(await point(), "Kepler-32 c", false);
    await inspect("Kepler-32 c");
    await page.mouse.move(...await point());
    await page.mouse.wheel(0, -120);
    await wait(610);
    assert.ok(await zoom() > baseline);
    assert.equal(page.url(), route);
    assert.equal(await card.locator("strong").innerText(), "Kepler-32 c");
    await shot("wheel");
    if (!deep) await checkLabel(page);
    for (let i = 0; i < 17; i++) await page.mouse.wheel(0, -120);
    await page.waitForURL(arrival);
    await wait(1800);
    assert.equal(page.url(), arrival);
    assert.equal(await card.count(), 0);
    assert.deepEqual(errors, []);
    await shot("arrival");
    console.log(view, ratio.toFixed(2) + "× pinch on d, previews dismissed, wheel flight to c");
  } catch (error) {
    await shot("error");
    throw error;
  } finally {
    await page.close();
  }
}
// The readout sits outside the toolbar. Check its real bounds on engines
// without Chrome's touch protocol, too.
async function wheelLayout(browser, engine) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true,
  });
  const errors = await configure(page, engine, false, url);
  try {
    await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
    await page.goto(url + "/#/system/kepler-32", { timeout: live ? 60000 : 16000 });
    const target = page.locator('.hit[data-id="kepler-32-c"]');
    await target.waitFor();
    await page.waitForTimeout(1800);
    await checkLabel(page);
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -60);
    await page.locator("#camera-value").waitFor();
    await page.waitForTimeout(610);
    await page.screenshot({path: resolve(out,engine+"-kepler-label.png"),scale:"css"});
    await checkLabel(page);
    assert.deepEqual(errors, []);
    console.log(engine, await page.locator("#camera-value").innerText(), "control clearance passed");
  } finally { await page.close(); }
}
try {
  const engines = process.argv.slice(2);
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    try {
      if (engine === "chrome") {
        for (const deep of [false,true]) await exercise(browser, deep);
      } else await wheelLayout(browser,engine);
    } finally { await browser.close(); }
  }
} finally { close(); }
