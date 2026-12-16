// Exercise the complete Explorer catalog plus the independent encounter renderers.
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { objects } from "../../dist/cosmic-objects.js";
import { METEOR_SHOWERS } from "../../dist/astronomy.js";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const all = [...objects.values()];
const paths = [
  ...all
    .filter((n) => n.body || n.starType || n.satellite)
    .map((n) => ["local/" + n.id, n.name]),
  ...all
    .filter((n) => n.body && !n.satellite)
    .map((n) => ["planet/" + n.id, n.name]),
  ...all
    .filter((n) => n.system)
    .map((n) => [
      "system/" + n.id,
      n.id === "sol" ? "Solar system" : n.system.name,
    ]),
  ...METEOR_SHOWERS.map((n) => ["shower/" + n.id, n.name]),
];

async function encounters() {
  const { belt } = await import("./small-encounters.js");
  const { Rocks } = await import("./rocks.js");
  const { METEOR_SHOWERS } = await import("./astronomy.js");
  const { createMeteorRenderer } = await import("./meteor-model.js");
  const rocks = new Rocks(),
    stats = [];
  const a = { yaw: 0, lat: -0.1, roll: 0.1 },
    b = { yaw: 1, lat: 0.8, roll: 0.3 };
  const size = 80;
  function test(name, x, y) {
    let lit = 0,
      moved = 0;
    for (let i = 0; i < x.length; i += 4) {
      if (x[i + 3] > 128 && x[i] + x[i + 1] + x[i + 2] > 45) lit++;
      if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 3] - y[i + 3]) > 3) moved++;
    }
    if (lit < 80 || moved < 35)
      throw Error(name + " dim or frozen " + lit + " " + moved);
    stats.push({ name, lit, moved });
  }
  for (const body of belt) {
    if ((await rocks.prepare(body)) !== "ready")
      throw Error("Missing mesh " + body.name);
    const x = rocks.render(body, a, 0, size).pixels.slice();
    test(
      body.number + " " + body.name,
      x,
      rocks.render(body, b, 0, size).pixels,
    );
  }
  for (const [number, shower] of METEOR_SHOWERS.entries()) {
    const render = createMeteorRenderer({
      number: number + 1,
      epoch: 1721000000,
      shower,
    });
    const x = new Uint8ClampedArray(4 * size * size),
      y = x.slice();
    render(x, size, size, 0.5, a);
    render(y, size, size, 0.5, b);
    test(shower.id, x, y);
  }
  if (
    belt.length !== 480 ||
    stats.length !== belt.length + METEOR_SHOWERS.length
  )
    throw Error("Incomplete encounters");
  return stats;
}

async function explorer(batch) {
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  const results = [];
  for (const [path, name] of batch) {
    const start = performance.now();
    location.hash = "/" + path;
    await frame();
    while (
      document.querySelector("#hero-title").textContent !== name ||
      document.querySelector(".model-notice:not([hidden])") ||
      document.querySelector("#main").classList.contains("profile-mode") !==
        path.startsWith("planet/")
    ) {
      if (performance.now() - start > 15000)
        throw Error(
          path +
            " " +
            name +
            " actual " +
            document.querySelector("#hero-title").textContent +
            " " +
            document.querySelector(".model-notice:not([hidden])")?.textContent,
        );
      await frame();
    }
    await frame();
    const problems = [];
    if (path.startsWith("local/") &&
        !document.querySelector('.hit[data-id="' + path.split("/")[1] + '"]:not([hidden])'))
      problems.push("stale or missing model target");
    for (const el of document.querySelectorAll(
      "#hero-title,.hero-actions .action:not([hidden])",
    )) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      if (
        b.x < -2 ||
        b.right > innerWidth + 2 ||
        el.scrollWidth > el.clientWidth + 3
      )
        problems.push(el.id + " width");
      if (b.top < -2 || b.bottom > innerHeight + 2)
        problems.push(el.id + " height");
      if (el.matches("button, a")) {
        const hit = () => {
          const rect = el.getBoundingClientRect();
          return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        };
        if (!el.contains(hit())) {
          await frame();
          await frame();
          const target = hit();
          if (!el.contains(target))
            problems.push(el.id + " obstructed by " + (target?.id || target?.parentNode?.id || target?.tagName));
        }
      }
    }
    if (document.documentElement.scrollWidth > innerWidth + 2)
      problems.push("overflow");
    results.push({ path, problems });
  }
  return results;
}
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const { url, close } = await serve();
try {
  for (const engine of engines)
    for (const cpu of [false, true]) {
      const tag = engine + (cpu ? "-cpu" : "-gl");
      const browser = await launch(engine, cpu);
      try {
        const fixture = await browser.newPage();
        const errors = await configure(fixture, engine, cpu, url);
        await fixture.goto(url + "/test.html");
        const renderer = await probe(fixture);
        if ((renderer === "no WebGL") !== cpu)
          throw Error(tag + " unexpected backend " + renderer);
        const stats = await fixture.evaluate(encounters);
        await writeFile(
          resolve(out, tag + "-encounters.json"),
          JSON.stringify(stats),
        );
        console.log(tag, stats.length, "encounters passed");
        await fixture.close();
        for (const [width, height] of [
          [1366, 850],
          [768, 1024],
          [390, 844],
          [360, 740],
          [844, 390],
        ]) {
          const results = [];
          const subset = process.env.SHORT
            ? paths.filter(([id]) =>
                /earth|saturn|miranda|neptune|sun|k2-138|trappist-1-b|triton|crab-pulsar|sol|leonids|kepler-444/.test(
                  id,
                ),
              )
            : paths;
          for (let i = 0; i < subset.length; i += 96) {
            const page = await browser.newPage({
              reducedMotion: "reduce",
              viewport: { width, height },
            });
            const caught = await configure(page, engine, cpu, url);
            await page.goto(url + "/");
            await page.waitForSelector("#hero-action");
            await page.evaluate(() => document.fonts.ready);
            const batch = subset.slice(i, i + 96);
            for (let j = 0; j < batch.length; j += 24)
              results.push(
                ...(await page.evaluate(explorer, batch.slice(j, j + 24))),
              );
            for (const r of results
              .filter(
                (r) => r.problems.length && batch.some(([id]) => id === r.path),
              )
              .slice(0, 1)) {
              await page.evaluate((id) => (location.hash = "/" + id), r.path);
              await page.waitForFunction(
                (name) =>
                  document.querySelector("#hero-title").textContent === name,
                paths.find(([p]) => p === r.path)[1],
              );
              await page.screenshot({
                path: resolve(
                  out,
                  tag + "-" + width + "-" + r.path.replace("/", "-") + ".png",
                ),
              });
            }
            errors.push(...caught);
            await page.close();
          }
          const bad = results.filter((r) => r.problems.length);
          console.log(
            tag,
            width,
            results.length,
            "Explorer routes",
            bad.length,
            "issues",
            JSON.stringify(bad.slice(0, 2)),
            errors.slice(0, 2),
          );
          await writeFile(
            resolve(out, tag + "-explorer-" + width + ".json"),
            JSON.stringify({ renderer, errors, results }),
          );
          if (bad.length || errors.length) process.exitCode = 1;
        }
      } finally {
        await browser.close();
      }
    }
} finally {
  close();
}
