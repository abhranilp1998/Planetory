import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const engines = process.argv.slice(2);
try {
  for (const [engine, cpu, width, height] of [
    ["chrome", false, 1040, 880],
    ["chrome", false, 390, 844],
    ["chrome", true, 320, 640],
    ["webkit", false, 390, 844],
    ["firefox", true, 844, 390],
    ["firefox", false, 1366, 768],
    ["webkit", true, 375, 812],
    ...(engines.includes("swiftshader")
      ? [["swiftshader", false, 1040, 880]]
      : []),
  ]) {
    if (engines.length && !engines.includes(engine)) continue;
    const label = (live ? "pages-" : "local-") + engine + "-" + width;
    const browser = await launch(engine, cpu);
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: width < 500 ? 2 : 1,
      reducedMotion: "reduce",
      hasTouch: width < 500,
    });
    try {
      page.setDefaultTimeout(12000);
      if (live) page.setDefaultNavigationTimeout(45000);
      const errors = await configure(page, engine, cpu, url);
      const tiles = new Set();
      const shot = (part) =>
        page.screenshot({
          path: resolve(out, label + "-" + part + ".png"),
          scale: "css",
        });
      const choice = page.locator(".zoom-choice");
      const open = choice.locator("button").first();
      const target = page.locator(".zoom-site");
      const zoom = async (locator, count = 9) => {
        for (let i = 0; i < count; i++) {
          if (await locator.isDisabled()) break;
          await locator.click();
        }
      };
      let intercepted = false;
      const isTile = (r) => r.ok() && r.url().includes("/blue-marble/");
      page.on("response", (r) => {
        if (isTile(r)) tiles.add(r.url());
      });
      if (!live && width === 1040 && engine === "chrome")
        await page.route("**/blue-marble/*.webp", async (route) => {
          if (intercepted) return route.fallback();
          intercepted = true;
          return route.abort();
        });
      await page.goto(url + "/cosmos.html#earth");
      const plus = page.locator("#closer");
      await plus.waitFor();
      const renderer = await probe(page);
      assert.equal(tiles.size, 0, "the overview must not load close-up tiles");
      if (width === 390 && engine === "chrome") {
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, d) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: d
              ? [
                  { id: 1, x: 195 - d, y: 300 },
                  { id: 2, x: 195 + d, y: 300 },
                ]
              : [],
          });
        await touch("touchStart", 20);
        for (const d of [34, 48, 65, 85, 108, 138, 163])
          await touch("touchMove", d);
        await touch("touchEnd", 0);
        await choice.waitFor();
        await page.locator("#center").click();
        await choice.waitFor({ state: "hidden" });
      }
      await zoom(plus, 8);
      await choice.getByText(/12\.0×/).waitFor();
      await target.waitFor();
      if (intercepted) {
        const retry = page.getByRole("button", { name: "Retry HD" });
        await retry.click();
        await retry.waitFor({ state: "hidden" });
      }
      // The overview can be idle before zoom starts. Wait for the new
      // image response even if the page already reached networkidle.
      if (!tiles.size) await page.waitForResponse(isTile, { timeout: 18000 });
      await page.waitForLoadState("networkidle");
      assert.ok(
        tiles.size > 0 && tiles.size < 65,
        "tile fetch count " + tiles.size,
      );
      await shot("earth");
      // A drag changes the projected flight target. A close-up alone never navigates.
      const start = await choice.innerText(),
        marker = await target.boundingBox();
      await page.mouse.move(marker.x + 6, marker.y + 6);
      await page.mouse.down();
      await page.mouse.move(marker.x + 30, marker.y - 10, { steps: 4 });
      await page.mouse.up();
      await page.waitForFunction(
        (s) => document.querySelector(".zoom-choice").innerText !== s,
        start,
      );
      assert.ok(page.url().endsWith("#earth"));
      const match = (await choice.innerText()).match(
        /([\d.]+)°([NS])\s+([\d.]+)°([EW])/,
      );
      assert.ok(match, "coordinates shown");
      await open.click();
      await page
        .locator("#target-name")
        .filter({ hasText: /Globe/ })
        .waitFor({ state: "attached" });
      const read = async (id) =>
        Number(await page.locator("#target-" + id).inputValue());
      assert.ok(
        Math.abs(
          (await read("lat")) - Number(match[1]) * (match[2] === "S" ? -1 : 1),
        ) < 0.051,
      );
      assert.ok(
        Math.abs(
          (await read("lon")) - Number(match[3]) * (match[4] === "W" ? -1 : 1),
        ) < 0.051,
      );
      assert.equal(
        await page.evaluate(() => sessionStorage.getItem("atlas-globe-point")),
        null,
      );
      assert.ok(page.url().endsWith("atmosphere.html#exosphere"));
      await page.locator('[data-layer="thermosphere"]').click();
      await page.waitForURL("**#thermosphere");
      await page.goto(url + "/cosmos.html#sun");
      await zoom(plus, 9);
      await choice.getByText(/16\.0×/).waitFor();
      const visible = await open.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.x >= 0 &&
          rect.right <= innerWidth &&
          [...document.querySelectorAll("#siblings button,#ancestry a")].every(
            (other) => {
              const b = other.getBoundingClientRect();
              return (
                b.bottom <= rect.y ||
                b.right <= rect.x ||
                b.x >= rect.right ||
                b.y >= rect.bottom
              );
            },
          )
        );
      });
      assert.ok(visible, "navigation covered by suggestion");
      const sun = PNG.sync.read(await shot("sun"));
      // Bright granules once obscured the text even with perfect hit boxes.
      // Sample the rendered background and glyphs together. This checks
      // washout and is not a substitute for a full contrast audit.
      for (const selector of ["#sky-scale summary", "#sky-desc", "#related-count"]) {
        const rect = await page.locator(selector).boundingBox();
        if (!rect && selector === "#related-count") continue;
        assert.ok(rect, selector);
        const light = [];
        for (let y = Math.ceil(rect.y); y < Math.min(sun.height, rect.y + rect.height); y++)
          for (let x = Math.ceil(rect.x); x < Math.min(sun.width, rect.x + rect.width); x++) {
            const i = (y * sun.width + x) * 4;
            light.push(0.213 * sun.data[i] + 0.715 * sun.data[i+1] + 0.072 * sun.data[i+2]);
          }
        light.sort((a,b) => a-b);
        const median = light[Math.floor(light.length / 2)];
        console.log(label, selector, "median luma", Math.round(median));
        assert.ok(median < 110, selector + " washed out by the surface");
      }
      await open.click();
      const guide = page.locator("dialog.air-guide");
      for (const layer of [
        "Chromosphere",
        "Transition region",
        "Corona",
        "Photosphere",
      ]) {
        await guide.getByRole("button", { name: layer, exact: true }).click();
        assert.equal(await guide.locator("h3").innerText(), layer);
      }
      assert.equal(
        await guide.locator(".solar-levels [aria-pressed=true]").textContent(),
        "Photosphere",
      );
      await shot("layers");
      await guide.getByRole("button", { name: "Close" }).click();
      await choice
        .getByRole("button", { name: "Dismiss atmosphere suggestion" })
        .click();
      await choice.waitFor({ state: "hidden" });
      await plus.click();
      const digital = page.locator(".lens-readout");
      await digital.waitFor();
      assert.ok(parseFloat(await digital.textContent()) > 16);
      assert.match(await digital.textContent(),/digital/);
      await page.locator("#wider").click();
      assert.equal(await choice.isVisible(), false);
      await page.locator("#center").click();
      await page.locator("#sky-stage.stellar-close").waitFor({state:"detached"});
      await page.goto(url + "/");
      const explorer = page.locator("#zoom-in");
      await zoom(explorer, 7);
      await choice.getByText(/12\.0×/).waitFor();
      await page.waitForLoadState("networkidle");
      await shot("explorer");
      const overlaps = await choice.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [
          ...document.querySelectorAll(
            "#angle,.view-tools button,#camera-value",
          ),
        ]
          .filter((other) => {
            const b = other.getBoundingClientRect();
            return (
              b.width &&
              b.height &&
              b.bottom > r.y &&
              b.x < r.right &&
              b.right > r.x &&
              b.y < r.bottom
            );
          })
          .map((other) => other.id);
      });
      assert.deepEqual(overlaps, [], "controls must all stay reachable");
      await explorer.click();
      const readout = choice.locator("span").filter({ hasText: "digital" });
      await readout.waitFor();
      assert.ok(parseFloat(await readout.textContent()) > 12);
      await page.locator("#recenter").click();
      await choice.waitFor({ state: "hidden" });
      assert.deepEqual(errors, []);
      console.log(label, "passed", renderer, tiles.size, "tiles");
    } catch (e) {
      await page
        .screenshot({ path: resolve(out, label + "-error.png") })
        .catch(() => {});
      throw e;
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
