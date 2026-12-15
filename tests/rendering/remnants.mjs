import { objects } from "../../dist/cosmic-objects.js";
import { hasVolume } from "../../dist/volumes.js";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
// Compare the actual canvas region on screen with the original orientation.
// Ignore tiny differences in the background and text rendering.
function changedPixels(before, after) {
  const a = PNG.sync.read(before),
    b = PNG.sync.read(after);
  assert.equal(a.data.length, b.data.length);
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (
      Math.abs(a.data[i] - b.data[i]) +
        Math.abs(a.data[i + 1] - b.data[i + 1]) +
        Math.abs(a.data[i + 2] - b.data[i + 2]) >
      100
    )
      changed++;
  }
  return changed / (a.width * a.height);
}
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const settings = [
  ["chrome", false, 1040, 880],
  ["chrome", true, 320, 640],
  ["webkit", false, 390, 844],
  ["firefox", true, 844, 390],
];
const all = [
  "sn-1987a",
  "crab-nebula",
  "tycho",
  "cassiopeia-a",
  "veil",
  "sgr-a",
  "m87-star",
];
try {
  for (const [engine, cpu, width, height] of settings) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(engine))
      continue;
    const browser = await launch(engine, cpu);
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: width === 390 ? 2 : 1,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(live ? 24000 : 7200);
    page.setDefaultNavigationTimeout(live ? 50000 : 9000);
    const name = (live ? "live" : "local") + "-" + engine + "-" + width;
    const shot = (key) =>
      page.screenshot({
        path: resolve(out, name + "-event-" + key + ".png"),
        scale: "css",
      });
    const errors = await configure(page, engine, cpu, url);
    const assets = [];
    page.on("response", (r) => {
      if (r.ok() && r.url().includes("assets/remnants/")) assets.push(r.url());
    });
    const click = (id) => page.locator("#" + id).click();
    const loaded = () =>
      page.waitForFunction(
        () =>
          !document.querySelector(
            ".model-notice:not([hidden]),#sky-stage.flying",
          ),
      );
    async function compareArchive(holes) {
      for (let j = 0; j < (holes ? 4 : 5); j++) await click("closer");
      const suggestion = page.locator(".zoom-choice");
      await suggestion
        .getByRole("button", {
          name: holes ? /View EHT image/ : /View reference image/,
        })
        .click();
      await page.locator("#restore").waitFor();
      await loaded();
      await click("restore");
      await suggestion
        .getByRole("button", { name: "Dismiss image suggestion" })
        .click();
      await suggestion.waitFor({ state: "hidden" });
      await click("center");
    }
    try {
      let failed = false;
      if (!live && engine === "chrome" && !cpu)
        await page.route("**/remnants/sn-1987a.js?*", (r) => {
          if (failed) return r.fallback();
          failed = true;
          return r.abort();
        });
      await page.goto(url + "/cosmos.html#supernovae");
      await page
        .getByRole("heading", { name: "Supernovae", exact: true })
        .waitFor();
      await page.waitForFunction(
        () => document.querySelectorAll("#sky-pins .map-pin").length === 5,
      );
      await page.waitForLoadState("networkidle");
      assert.ok(
        assets.length && assets.every((a) => a.includes("-preview.")),
        JSON.stringify(assets),
      );
      await shot("collection");
      for (const [i, id] of all.entries()) {
        if (!i) await page.locator('#sky-pins a[href="#sn-1987a"]').click();
        else await page.goto(url + "/cosmos.html#" + id);
        await page.waitForURL("**#" + id);
        const holes = i >= 5;
        await page
          .locator("#event-view")
          .filter({ hasText: holes ? "Disk angle" : "Explosion" })
          .waitFor();
        if (!i && !live && engine === "chrome" && !cpu) {
          const retry = page
            .locator(".model-notice:not([hidden]) button")
            .filter({ hasText: "Retry" });
          await page.getByText(/HD model unavailable/).waitFor();
          await shot("preview-retry");
          await retry.click();
        }
        await loaded();
        await page.waitForFunction(() =>
          document.title.startsWith(
            document.querySelector("#sky-title").innerText.trim(),
          ),
        );
        await page.waitForLoadState("networkidle");
        const startFrame = await shot(id);
        await click("event-view");
        if (!holes) {
          await page.locator("#blast-panel").waitFor();
          await page.waitForFunction(() =>
            document.querySelector("#blast-stage").innerText.includes("1 / 5"),
          );
          const slider = page.locator("#blast-time");
          if (width >= 960) {
            const panel = await page.locator("#blast-panel").boundingBox();
            const text = await page.locator("#subject").boundingBox();
            assert.ok(
              panel.x + panel.width <= text.x + text.width + 1,
              "replay extends over the model",
            );
            assert.ok(
              panel.y + panel.height < text.y,
              "replay covers the title",
            );
          }
          for (const value of [255, 511, 697, 1000]) {
            await slider.evaluate((el, t) => {
              el.value = t;
              el.dispatchEvent(new Event("input", { bubbles: true }));
            }, value);
            await page.evaluate(
              () =>
                new Promise((r) =>
                  requestAnimationFrame(() => requestAnimationFrame(r)),
                ),
            );
            if (value === 511 && i === 0) await shot("shock");
          }
          await page
            .locator("#blast-stage")
            .filter({ hasText: "5 / 5" })
            .waitFor();
          if (!i) {
            await click("blast-play");
            await page.waitForFunction(
              () => Number(document.querySelector("#blast-time").value) > 8,
            );
            await click("blast-play");
          }
          await click("blast-close");
          assert.equal(await page.locator("#blast-panel").isVisible(), false);
        } else {
          const edgeFrame = await shot(id + "-edge");
          const changed = changedPixels(startFrame, edgeFrame);
          assert.ok(changed > 0.01, id + " disk did not turn: " + changed);
          await click("event-view");
        }
        await compareArchive(holes);
        await click("closer");
        const focus = await page.locator("#focus-object").boundingBox();
        const x = Math.min(width - 40, focus.x + focus.width / 2),
          y = Math.min(height - 140, focus.y + focus.height / 2);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 20, y - 35, { steps: 4 });
        await page.mouse.up();
        await click("center");
        await click("inspect");
        await page.locator("#restore").waitFor();
        await page.waitForLoadState("networkidle");
        await loaded();
        await click("restore");
        await click("notes-open");
        await page.locator("dialog[open]").first().waitFor();
        await page.keyboard.press("Escape");
        await page.locator("dialog[open]").first().waitFor({ state: "hidden" });
        assert.deepEqual(errors, []);
        console.log(name, id, "passed");
      }
      if (engine === "chrome" && !cpu) {
        if (!live) assert.ok(failed, "missing failure probe");
        for (const n of objects.values()) {
          if (!hasVolume(n) || all.includes(n.id)) continue;
          await page.goto(url + "/cosmos.html#" + n.id);
          await page
            .locator("#sky-title")
            .filter({ hasText: n.name })
            .waitFor();
          await loaded();
          await compareArchive(false);
          assert.deepEqual(errors, []);
          console.log(name, n.id, "archive passed");
        }
      }
    } catch (error) {
      console.log(errors.slice(0, 3));
      await shot("error");
      throw error;
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
