// Exercise the shipped router and CSS separately from the isolated pixel fixture.
import { launch, probe, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { objects } from "../../dist/cosmic-objects.js";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const set = [...objects.values()].map((n) => ({
  id: n.id,
  name: n.id === "universe" ? "The Universe" : n.name,
  focus: !!(n.body || n.starType || n.image || n.system),
}));
const sizes = [
  [1366, 850],
  [768, 1024],
  [390, 844],
  [360, 740],
  [844, 390],
];
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = await serve();

async function inspect(list) {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const box = (id) => document.getElementById(id).getBoundingClientRect();
  const report = [];
  for (const { id, name, focus } of list) {
    const start = performance.now();
    location.hash = id;
    while (
      document.querySelector("#sky-title").textContent !== name ||
      document.querySelector(".model-notice:not([hidden])") ||
      document.querySelector("#sky-stage.flying")
    ) {
      if (performance.now() - start > 20000)
        throw Error(
          "Route or texture failed " +
            id +
            " " +
            document.querySelector("#sky-title").innerText,
        );
      await frame();
    }
    // Wait for both the new projection and the control placement pass.
    await frame();
    await frame();
    const f = box("focus-object"),
      title = box("sky-title"),
      subject = box("subject");
    const cx = f.x + f.width / 2,
      cy = f.y + f.height / 2;
    const problems = [];
    if (
      focus &&
      !(f.width > 40 && cx > 0 && cy > 0 && cx < innerWidth && cy < innerHeight)
    )
      problems.push("missing");
    if (
      title.right > innerWidth + 1 ||
      title.left < 0 ||
      title.top < 0 ||
      title.bottom > innerHeight ||
      title.width < 1
    )
      problems.push("title");
    if (document.documentElement.scrollWidth > innerWidth + 1)
      problems.push("overflow");
    if (
      focus &&
      cx > subject.x &&
      cx < subject.right &&
      cy > subject.y &&
      cy < subject.bottom
    )
      problems.push("covered");
    for (const el of document.querySelectorAll(
      "#subject h1,#subject button:not([hidden]),#enter-object:not([hidden])",
    )) {
      const b = el.getBoundingClientRect();
      if (
        b.width &&
        (b.x < -2 ||
          b.right > innerWidth + 2 ||
          b.y < 0 ||
          b.bottom > innerHeight + 1 ||
          el.scrollWidth > el.clientWidth + 3)
      )
        problems.push(el.id + " clipped");
      if (b.width && el.matches("button, a")) {
        const hit = () => {
          const rect = el.getBoundingClientRect();
          return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        };
        // A new map can finish laying out after the first reduced-motion frame.
        if (!el.contains(hit())) {
          await frame();
          await frame();
          const target = hit();
          if (!el.contains(target))
            problems.push(el.id + " obstructed by " + (target?.id || target?.parentNode?.id || target?.tagName));
        }
      }
    }
    // Include composites such as the volume-rendered galaxies, clusters,
    // black holes, star charts and collections that use the base canvas.
    const scene = document.querySelector("#sky-canvas");
    const thumbnail = document.createElement("canvas");
    thumbnail.width = 96;
    thumbnail.height = 72;
    const sample = thumbnail.getContext("2d");
    sample.drawImage(scene, 0, 0, 96, 72);
    const pixels = sample.getImageData(0, 0, 96, 72).data;
    let lo = 255,
      hi = 0;
    for (let i = 2; i < pixels.length; i += 4) {
      lo = Math.min(lo, pixels[i]);
      hi = Math.max(hi, pixels[i]);
    }
    if (hi - lo < 8) problems.push("blank canvas");
    report.push({ id, problems, contrast: hi - lo });
  }
  return report;
}
try {
  for (const engine of engines)
    for (const cpu of [false, true]) {
      const tag = engine + (cpu ? "-cpu" : "-gl");
      const browser = await launch(engine, cpu);
      try {
        let page = await browser.newPage({
          reducedMotion: "reduce",
          viewport: { width: 1366, height: 850 },
        });
        const errors = await configure(page, engine, cpu, url);
        let latest = [];
        await page.goto(url + "/cosmos.html#miranda");
        const renderer = await probe(page);
        if ((renderer === "no WebGL") !== cpu)
          throw Error(tag + " wrong mode " + renderer);
        await page.waitForSelector("#focus-object", { timeout: 15000 });
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await page.evaluate(
            () =>
              new Promise((done) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => done()),
                ),
              ),
          );
          const run = tag + "-" + width;
          const results = [];
          const batch = process.env.SHORT
            ? set.filter(
                (n) =>
                  !n.focus ||
                  [
                    "miranda",
                    "sun",
                    "saturn",
                    "earth",
                    "triton",
                    "trappist-1-e",
                    "uranus",
                    "r136",
                    "milky-way",
                    "andromeda",
                    "sol",
                  ].includes(n.id),
              )
            : set;
          // WebKit rate-limits rapid history updates in a single page.
          for (let i = 0; i < batch.length; i += 32) {
            if (engine === "webkit" && i % 96 === 0) {
              await page.close();
              page = await browser.newPage({
                reducedMotion: "reduce",
                viewport: { width, height },
              });
              errors.push(...latest);
              latest = await configure(page, engine, cpu, url);
              await page.goto(url + "/cosmos.html#miranda");
              await page.waitForSelector("#focus-object");
              await page.evaluate(() => document.fonts.ready);
            }
            results.push(
              ...(await page.evaluate(inspect, batch.slice(i, i + 32))),
            );
          }
          for (const fail of results
            .filter((r) => r.problems.length)
            .slice(0, 2)) {
            await page.evaluate((id) => {
              location.hash = id;
            }, fail.id);
            await page.waitForFunction(
              (name) =>
                document.querySelector("#sky-title").textContent === name,
              set.find((n) => n.id === fail.id).name,
            );
            await page.screenshot({
              path: resolve(out, run + "-" + fail.id + ".png"),
            });
          }
          errors.push(...latest.splice(0));
          const failures = results.filter((r) => r.problems.length);
          console.log(
            run,
            results.length,
            "checked",
            failures.length,
            "issues",
            JSON.stringify(failures.slice(0, 3)),
          );
          await writeFile(
            resolve(out, run + ".json"),
            JSON.stringify({ renderer, errors, results }),
          );
          if (failures.length || errors.length) process.exitCode = 1;
        }
      } finally {
        await browser.close();
      }
    }
} finally {
  close();
}
