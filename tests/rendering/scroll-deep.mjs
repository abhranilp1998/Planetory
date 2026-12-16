import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
const cpu = process.env.SOFTWARE === "1";

async function exercise(browser, engine, reducedMotion) {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 850 }, reducedMotion, hasTouch: true,
  });
  const label = engine + " " + reducedMotion;
  page.setDefaultTimeout(10000);
  if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
  const errors = await configure(page, engine, cpu, url);
  // Hold orbital phase fixed while leaving animation timestamps untouched.
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
  async function ready(id) {
    await page.waitForURL("**#" + id);
    await page.waitForFunction(() => !document.querySelector(
      "#sky-stage.flying, .model-notice:not([hidden])",
    ));
    await page.waitForTimeout(170);
  }
  async function visit(id) {
    await page.goto(url + "/cosmos.html#" + id, { waitUntil: "domcontentloaded" });
    await page.locator("#sky-title").waitFor({ state: "attached" });
    await ready(id);
  }
  const subject = page.locator("#focus-object");
  const width = async () => (await subject.boundingBox()).width;
  async function motion(delta) {
    // Measure the rendered target, including its translation, every frame.
    // This does not read the requested zoom or any private scene state.
    await subject.evaluate((el) => {
      window.samples = [];
      document.addEventListener("wheel", (e) => {
        window.anchor = { x: e.clientX, y: e.clientY };
      }, { capture: true, once: true });
      function record(t) {
        const {x, y, width, height} = el.getBoundingClientRect();
        const rows = window.samples;
        if (!rows.length || Math.abs(width - rows.at(-1).width) > 0.5)
          rows.push({ t, width, x: x + width / 2, y: y + height / 2 });
        window.frame = requestAnimationFrame(record);
      }
      record(performance.now());
    });
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(470);
    return page.evaluate(() => {
      cancelAnimationFrame(window.frame);
      return window.samples;
    });
  }
  async function traverse(from, to, direction, pin, marker = false) {
    const selector = pin ? '.map-pin[data-id="' + pin + '"]' + (marker ? "" : " .pin-label") : null;
    if (selector) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(box, label + " missing " + pin);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    } else await page.mouse.move(828, 373);
    let count = 0;
    while (page.url().endsWith("#" + from) && count++ < 7) {
      await page.mouse.wheel(0, direction * 235);
      await page.waitForTimeout(195);
    }
    console.log(label, from, "→", page.url().split("#").at(-1), count);
    assert.ok(page.url().endsWith("#" + to), label + " missed " + to);
    await ready(to);
  }
  try {
    await visit("venus");
    const box = await subject.boundingBox();
    const x = Math.round(box.x + box.width * 0.68);
    const y = Math.round(box.y + box.height * 0.37);
    await page.mouse.move(x, y);
    const steps = await motion(-180);
    const start = steps[0], end = steps.at(-1);
    const anchor = await page.evaluate(() => window.anchor);
    const errorsPx = steps.map((s) => Math.hypot(
      s.x - anchor.x - (start.x - anchor.x) * s.width / start.width,
      s.y - anchor.y - (start.y - anchor.y) * s.width / start.width,
    ));
    const maxStep = Math.max(...steps.slice(1).map((s, i) =>
      (s.width - steps[i].width) / (end.width - start.width)));
    console.log(label, "visible steps", steps.length - 1,
      "motion ms", Math.round(end.t - start.t), "max fraction", maxStep.toFixed(3),
      "anchor drift px", Math.max(...errorsPx).toFixed(2));
    assert.ok(Math.abs(end.width / start.width - Math.exp(180 * 0.0022)) < 0.008);
    if (Math.max(...errorsPx) >= 2) console.error(JSON.stringify({anchor,steps,errorsPx}));
    assert.ok(Math.max(...errorsPx) < 2);
    assert.ok(steps.slice(1).every((s, i) => s.width > steps[i].width));
    if (reducedMotion === "reduce") assert.equal(steps.length, 2);
    else assert.ok(steps.length >= 4 && maxStep < 0.7);
    const back = await motion(180);
    assert.ok(back.slice(1).every((s, i) => s.width < back[i].width));
    assert.ok(Math.abs(back.at(-1).width - box.width) < 1);
    assert.ok(Math.hypot(back.at(-1).x - start.x, back.at(-1).y - start.y) < 1);
    assert.ok(page.url().endsWith("#venus"));

    // Browser zoom and horizontal gestures remain available to the platform.
    const ignored = await subject.evaluate((el) =>
      [{ deltaY: -200, ctrlKey: true }, { deltaY: 100, metaKey: true },
        { deltaX: 130 }].every((options) => el.dispatchEvent(
          new WheelEvent("wheel", { ...options, bubbles: true, cancelable: true }),
        )));
    assert.ok(ignored);
    // A short reversal must stop the inward tail. The last part of a
    // zoom-out that starts above 1× must not leave the planet.
    await page.mouse.wheel(0, -240);
    await page.waitForFunction((w) =>
      document.querySelector("#focus-object").getBoundingClientRect().width > w + 3, box.width);
    await page.mouse.wheel(0, 235);
    await page.waitForTimeout(350);
    assert.ok(page.url().endsWith("#venus"));
    assert.ok(await width() < box.width * 1.025);
    await page.locator("#center").click();
    await page.waitForTimeout(250);
    assert.ok(Math.abs(await width() - box.width) < 1);

    if (reducedMotion === "no-preference") {
      // Same-task synthetic events make takeover deterministic. The first
      // finger cancels inertia, and a wheel during touch must be ignored.
      await subject.evaluate((el) => {
        const touch = { pointerType: "touch", pointerId: 17, bubbles: true };
        const wheel = () => el.dispatchEvent(new WheelEvent("wheel", {
          deltaY: -200, bubbles: true, cancelable: true,
        }));
        wheel();
        el.dispatchEvent(new PointerEvent("pointerdown", touch));
        wheel();
        el.dispatchEvent(new PointerEvent("pointerup", touch));
      });
      await page.waitForTimeout(260);
      assert.ok(Math.abs(await width() - box.width) < 1, "Touch inherited the wheel tail");
      await subject.evaluate((el) => {
        el.dispatchEvent(new WheelEvent("wheel", { deltaY: -200, bubbles: true, cancelable: true }));
        el.dispatchEvent(new KeyboardEvent("keydown", { key: "=", bubbles: true }));
      });
      await page.waitForTimeout(600);
      assert.ok(Math.abs(await width() / box.width - 1.38) < 0.012);
      await page.locator("#center").click();
      await page.mouse.wheel(0, -220);
      await visit("galaxies");
      await traverse("galaxies", "whirlpool", -1, "whirlpool");
      await traverse("whirlpool", "galaxies", 1);
    } else {
      await visit("m87");
      await traverse("m87", "m87-star", -1, "m87-star", true);
      await traverse("m87-star", "m87", 1);
      await visit("sol");
      await traverse("sol", "earth", -1, "earth");
      await traverse("earth", "moon", -1, "moon");
      await traverse("moon", "earth", 1);
      await traverse("earth", "sol", 1);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

try {
  for (const engine of engines.length ? engines : ["chrome", "firefox", "webkit"]) {
    const browser = await launch(engine, cpu);
    try {
      for (const motion of ["no-preference", "reduce"])
        await exercise(browser, engine, motion);
    } finally { await browser.close(); }
  }
} finally { close(); }
