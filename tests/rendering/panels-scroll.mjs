// Run with BASELINE=1 for measurements on older builds, PAGES=1 for Pages.
// WebKit and Firefox use emulated phone dimensions, not physical devices.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const baseline = process.env.BASELINE === "1", live = process.env.PAGES === "1";
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();

async function check(engine) {
  const cpu = engine === "firefox";
  const browser = await launch(engine, cpu);
  const prefix = resolve(out, engine + (live ? "-pages" : "") + (baseline ? "-before" : "") + "-scroll");
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  if (live) page.setDefaultNavigationTimeout(60000);
  const errors = await configure(page, engine, cpu, url);
  const data = {};
  const pause = ms => page.waitForTimeout(ms);
  const set = async (width, height) => {
    await page.setViewportSize({ width, height });
    await pause(180);
  };
  async function open(path, ready) {
    await page.goto(url + path);
    await page.waitForSelector(ready, {state:"attached"});
    await page.evaluate(() => document.fonts.ready);
    await pause(480);
  }
  async function wheel(key, selector, dy, horizontal = false, pointer) {
    const region = page.locator(selector).first();
    if (!await region.isVisible()) {
      data[key] = { hidden: true };
      if (!baseline) assert.fail(key + " compressed to zero height");
      return;
    }
    if (pointer) await page.mouse.move(...pointer);
    else await region.hover();
    await region.evaluate((el, horizontal) => {
      const values = [], start = performance.now();
      const read = () => horizontal ? el.scrollLeft : el.scrollTop;
      window.scrollProbe = { from: read(), values, extent: horizontal ? [el.scrollWidth,el.clientWidth] : [el.scrollHeight,el.clientHeight] };
      window.addEventListener("wheel", event => {
        window.scrollProbe.canceled = event.defaultPrevented;
        window.scrollProbe.target = event.target.id || event.target.parentElement.id || event.target.tagName;
        window.scrollProbe.lag = Math.round(performance.now() - start);
        window.scrollProbe.delta = [event.deltaX, event.deltaY, event.deltaMode];
      }, { once: true, passive: true });
      function sample() {
        const x = read();
        if (x !== values.at(-1)) values.push(x);
        if (performance.now() - start < 420) requestAnimationFrame(sample);
      }
      sample();
    }, horizontal);
    await page.mouse.wheel(0, dy);
    await pause(490);
    data[key] = await page.evaluate(() => window.scrollProbe);
    const { from, values } = data[key];
    console.log(engine, key, JSON.stringify(data[key]));
    if (key === "scales" && !baseline) {
      const clipped = await region.evaluate(el => [...el.children]
        .filter(link => link.scrollWidth > link.clientWidth + 1)
        .map(link => link.textContent));
      assert.deepEqual(clipped, [], "overlapping scale labels");
      await page.screenshot({path: prefix + "-scales.png"});
    }
    if (!baseline) {
      assert.ok((values.at(-1) - from) * dy > 0, key);
      if (["planets","jump","systems","contents","atmosphere","scales"].includes(key))
        assert.ok(values.length >= 3, "missing intermediate frames for " + key);
    }
  }
  async function focusRail(selector) {
    const first = page.locator(selector + " a").first();
    await first.focus();
    await page.keyboard.press("End");
    if (!baseline) await page.waitForFunction(selector => {
      const rail = document.querySelector(selector);
      return [...rail.querySelectorAll("a")].at(-1).getBoundingClientRect().right <=
        rail.getBoundingClientRect().right + 2;
    }, selector, {timeout: 2500});
    data[selector] = await page.locator(selector).evaluate(el => {
      const last = [...el.querySelectorAll("a")].at(-1);
      return {
        last: document.activeElement === last,
        visible: last.getBoundingClientRect().right <= el.getBoundingClientRect().right + 2,
      };
    });
    if (!baseline) assert.deepEqual(data[selector], { last: true, visible: true });
  }
  try {
    await open("/", "#planet-list a");
    await wheel("planets", "#planet-list", 110, true);
    await page.screenshot({ path: prefix + "-planets.png" });
    await focusRail("#planet-list");
    if (!baseline) {
      await page.keyboard.press("ArrowLeft");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.planet), "uranus");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
      await pause(100);
      await page.keyboard.press("Home");
      await page.waitForFunction(() => document.activeElement.dataset.planet === "mercury" &&
        document.querySelector("#planet-list").scrollLeft <= 2, null, { timeout: 2000 });
      await wheel("reduced", "#planet-list", 90, true);
      assert.equal(data.reduced.values.filter(x => x > data.reduced.from + 1).length, 1);
      // Some engines round every scrollLeft assignment to a whole pixel.
      // A series of small trackpad deltas must still move the rail.
      data.fractional = await page.locator("#planet-list").evaluate(rail => {
        const from = rail.scrollLeft;
        for (let i = 0; i < 40; i++)
          rail.dispatchEvent(new WheelEvent("wheel", {
            deltaY: 0.25, bubbles: true, cancelable: true,
          }));
        return rail.scrollLeft - from;
      });
      assert.ok(Math.abs(data.fractional - 10) < 1, "fractional travel " + data.fractional);
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    if (engine === "chrome" && !baseline) {
      const cdp = await page.context().newCDPSession(page);
      const rail = page.locator("#planet-list");
      const {y, height} = await rail.boundingBox();
      const left = await rail.evaluate(node => node.scrollLeft);
      async function swipe(type, x) {
        await cdp.send("Input.dispatchTouchEvent", {
          type, touchPoints: x ? [{id: 1, x, y: y + height / 2}] : [],
        });
      }
      await swipe("touchStart", 310);
      for (const x of [290, 250, 190, 115, 75]) await swipe("touchMove", x);
      await swipe("touchEnd");
      await pause(500);
      data.swipe = [left, await rail.evaluate(el => el.scrollLeft)];
      assert.ok(data.swipe[1] > left + 80);
    }
    await page.locator('[data-atlas-open="contents"]:visible').first().click();
    await pause(350);
    await wheel("drawer", ".atlas-drawer", 120);
    await page.keyboard.press("Escape");
    await page.locator(".atlas-drawer").waitFor({ state: "detached" });
    await page.keyboard.press("/");
    await page.waitForSelector(".atlas-quick .atlas-links a");
    await pause(300);
    await wheel("jump", ".atlas-quick", 150);
    if (!baseline) {
      const first = page.locator(".atlas-quick .atlas-links a").first();
      await first.focus();
      await pause(650);
      const head = await page.locator(".atlas-quick header").boundingBox();
      const result = await first.boundingBox();
      data.focusClearance = result.y - head.y - head.height;
      assert.ok(data.focusClearance >= -1, "result hidden by sticky header");
    }
    await page.keyboard.press("Escape");
    await page.locator(".atlas-quick").waitFor({ state: "detached" });
    await open("/#/systems", ".library a");
    await wheel("systems", "#library", 120);
    await set(667, 375);
    await open("/#/planet/neptune", "#hero-copy");
    await wheel("hero", "#hero-copy", 90);
    if (!baseline) {
      assert.equal(await page.locator("#hero-copy").getAttribute("tabindex"), "0");
      await page.screenshot({ path: prefix + "-landscape.png" });
      await set(1280, 580);
      await wheel("shortDesktop", ".hero-frame", 110);
      assert.ok(data.shortDesktop.values.length >= 3);
      assert.equal(await page.locator("#camera-value").isHidden(), true);
      await page.screenshot({ path: prefix + "-desktop.png" });
      await open("/#/planet/jupiter", "#hero-copy");
      assert.equal(await page.locator(".hero-frame").evaluate(el=>el.scrollTop),0);
      await page.getByRole("button",{name:"Planet info",exact:true}).click();
      await page.locator(".oi-dialog[open] .oi-content").waitFor();
      await pause(410);
      await wheel("info", ".oi-content", 110);
      assert.ok(await page.locator("#camera-value").isHidden());
      await page.mouse.move(770,228);
      await page.mouse.wheel(0,-110);
      await page.locator("#camera-value").waitFor({timeout:3000});
      assert.ok(await page.locator(".oi-dialog[open]").isVisible());
      await page.keyboard.press("Escape");
      await page.locator("#recenter").click();
      await page.locator("#about").click();
      await pause(280);
      await wheel("credits", "#credits", 100);
      await page.keyboard.press("Escape");
      await set(667, 375);
    }
    await open("/cosmos.html#universe", "#scale-path a");
    await wheel("scales", "#scale-path", 95, true);
    await focusRail("#scale-path");
    await open("/cosmos.html#earth", "#sky-desc");
    await wheel("sky", "#sky-desc", 95);
    if (!baseline) {
      await open("/cosmos.html#neptune", "#sky-desc");
      assert.equal(await page.locator("#sky-desc").evaluate(el=>el.scrollTop),0);
    }
    await set(320, 568);
    await open("/contents.html", ".atlas-chapter summary");
    await wheel("contents", "html", 110, false, [92, 365]);
    if (!baseline) {
      await wheel("fine", "html", -9, false, [92, 365]);
      assert.equal(data.fine.canceled, false);
      const result = await page.evaluate(async () => {
        const s = document.scrollingElement;
        const dispatch = (delta, modifiers = {}) => document.body.dispatchEvent(
          new WheelEvent("wheel", { bubbles:true, cancelable:true, deltaY:delta, ...modifiers }));
        const modifiers = [{ctrlKey:true}, {metaKey:true}, {shiftKey:true}, {deltaX:75}];
        const native = modifiers.every(opts => dispatch(120, opts));
        const before = s.scrollTop;
        dispatch(-100);
        document.querySelector("[data-atlas-open=search]").click();
        await new Promise(r => setTimeout(r, 260));
        return { native, before, behind: s.scrollTop };
      });
      data.background = result;
      assert.ok(result.native);
      assert.equal(result.before, result.behind, "wheel tail moved page behind dialog");
      await page.keyboard.press("Escape");
    }
    await open("/atmosphere.html", "#descent-facts");
    await wheel("atmosphere", "html", 120, false, [118, 443]);
    assert.deepEqual(errors, []);
  } catch (error) {
    await page.screenshot({path: prefix + "-failed.png"});
    throw error;
  } finally {
    await writeFile(prefix + ".json", JSON.stringify(data));
    await browser.close();
  }
}
try {
  for (const engine of engines) await check(engine);
} finally {
  close();
}
