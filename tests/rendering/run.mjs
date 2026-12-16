import { launch, probe, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { sample } from "./sample.mjs";
import { objects } from "../../dist/cosmic-objects.js";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// Pages checks the stellar module through the shipped Deep Sky document.
// Preserve the local full-catalog compositor fixture as the default.
const pages = process.env.PAGES === "1";
const starsOnly = pages || process.env.STARS_ONLY === "1";
const all = [...objects.values()]
  .filter((n) => starsOnly ? n.starType : n.body || n.satellite || n.starType)
  .map((n) => n.id);
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = pages
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
try {
  for (const engine of engines)
    for (const cpu of [false, true]) {
      const name = engine + "-" + (cpu ? "cpu" : "gl");
      const browser = await launch(engine, cpu);
      try {
        const page = await browser.newPage({
          viewport: { width: 1024, height: 710 },
          deviceScaleFactor: 1,
          reducedMotion: "reduce",
        });
        const errors = await configure(page, engine, cpu, url);
        await page.goto(url + (starsOnly ? "/cosmos.html#vega" : "/test.html"));
        if (starsOnly)
          await page.waitForFunction(() => document.querySelector("#sky-title")?.textContent === "Vega");
        const renderer = await probe(page);
        console.log(name, browser.version(), renderer);
        const frames = await page.evaluate(sample, {
          ids: all,
          size: 108,
          software: cpu,
          starsOnly,
        });
        await page.screenshot({
          path: resolve(out, name + ".png"),
          clip: starsOnly ? undefined : { x: 0, y: 0, width: 320, height: 320 },
        });
        if (errors.length) throw Error(errors.join("\n"));
        await writeFile(
          resolve(out, name + ".json"),
          JSON.stringify({ renderer, version: browser.version(), pages, starsOnly, frames }),
        );
        console.log(name, frames.length, "objects sampled");
      } finally {
        await browser.close();
      }
    }
} finally {
  close();
}
