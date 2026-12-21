// Local only. Each case starts with fresh storage, module maps and routes.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { surface, skip, returns, blockedStorage } from "./p1-navigation.mjs";
import { startup, redshifts, dependency, privateTarget, optionalGuard } from "./p1-recovery.mjs";
import { rapidTouch } from "./rapid-touch.mjs";
import { touch } from "./p1-touch.mjs";

const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const out = resolve(process.env.RESULTS || "test-results", "p1");
await mkdir(out, { recursive: true });
const { url, close } = await serve();
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
try {
  for (const engine of engines) {
    const browser = await launch(engine);
    async function check(name, run, options = {}) {
      const tag = engine + "-" + name;
      const page = await browser.newPage({
        viewport: { width: 1280, height: 780 }, reducedMotion: "reduce", ...options,
      });
      page.setDefaultTimeout(15000);
      const errors = await configure(page, engine, false, url);
      const shot = (label) => page.screenshot({ path: resolve(out, tag + "-" + label + ".png") });
      try {
        await run(page, url, shot);
        assert.deepEqual(errors, []);
        console.log(tag, "passed");
      } catch (error) {
        process.exitCode = 1;
        console.error(tag, page.url(), error, errors);
        await shot("failure").catch(() => {});
      } finally {
        await page.close();
      }
    }
    try {
      await check("surface", surface, phone);
      await check("skip", skip);
      await check("returns", returns);
      await check("blocked-storage", blockedStorage);
      if (engine === "chrome") {
        await check("motion-returns", returns, { reducedMotion: "no-preference" });
        await check("motion-surface", surface, { ...phone, reducedMotion: "no-preference" });
        for (const reducedMotion of ["reduce", "no-preference"]) {
          const options = { ...phone, isMobile: true, reducedMotion };
          await check("touch-" + reducedMotion, touch, options);
          await check("rapid-" + reducedMotion, rapidTouch, options);
        }
      }
      for (const deep of [false, true]) {
        const scope = deep ? "sky" : "explorer";
        await check(scope + "-failed", startup(deep, false));
        await check(scope + "-stalled", startup(deep, true), phone);
      }
      await check("fields", redshifts);
      await check("navigation-module", startup(false, false, "navigation.js"));
      await check("guard-module", optionalGuard);
      await check("private-target", privateTarget, phone);
      for (const asset of ["atlas-search.js", "cosmic-objects.js"])
        await check(asset, dependency(asset, true), phone);
      for (const asset of ["street-data.js", "street-render.js", "street-codecs.js", "street-software.js"])
        await check(asset, dependency(asset, false), phone);
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
