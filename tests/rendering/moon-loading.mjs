// Local-only failure injection. PAGES=1 just visits the two real Titan
// routes, observes map requests and exercises the rendered object.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1", baseline = process.env.BASELINE === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve({ cache: true });
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const path = "/assets/models/";
const map = /\/assets\/models\/titan(-small)?\.webp(\?|$)/;
const names = ["titan-small.webp", "titan.webp"];
const basename = request => new URL(request.url()).pathname.split("/").at(-1);
const retry = ".model-notice[data-state=unavailable]:not([hidden]) .model-retry";
const hero = '.hit[data-id="titan"]:not([hidden])';

async function checkHaze(page, model, filename) {
  // The asset promise may settle before the next reduced-motion render.
  let amber = 0;
  const deadline = Date.now() + 3200;
  do {
    const bounds = await model.boundingBox();
    const { data, width, height } = PNG.sync.read(await page.screenshot({ path: filename }));
    amber = 0;
    const x = Math.floor(bounds.x + bounds.width / 2), y = Math.floor(bounds.y + bounds.height / 2);
    for (let r = Math.max(0, y - 16); r < Math.min(height, y + 16); r++)
      for (let c = Math.max(0, x - 16); c < Math.min(width, x + 16); c++) {
        const i = (r * width + c) * 4;
        if (data[i] > 90 && data[i + 1] > 65 && data[i] > data[i + 2] * 1.4) amber++;
      }
  } while (amber <= 500 && Date.now() < deadline);
  assert.ok(amber > 500, "missing Titan haze at the selectable target " + amber);
  return amber;
}

async function run(browser, engine, mode, deep) {
  const file = resolve(out, [engine, live ? "pages" : baseline ? "before" : "local",
    mode, deep ? "deep" : "explorer"].join("-"));
  const cpu = engine === "firefox";
  const page = await browser.newPage({ viewport: { width: 360, height: 740 },
    hasTouch: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(12000);
  const errors = await configure(page, engine, cpu, url);
  const trace = [], requests = new Map();
  const hold = Promise.withResolvers();
  let manual = false;
  for (const type of ["request", "requestfinished", "requestfailed", "response"]) {
    page.on(type, value => {
      if (!map.test(value.url())) return;
      const name = basename(value);
      trace.push([type, name, new URL(value.url()).searchParams.has("retry"),
        value.status?.() ?? value.failure?.()?.errorText ?? ""]);
      if (type === "request") requests.set(name, 1 + (requests.get(name) || 0));
    });
  }
  if (!live) await page.route(map, async route => {
    const req = route.request();
    const preview = basename(req) === names[0];
    if (mode === "rapid" && !preview) await hold.promise;
    if (!manual && (mode === "persistent" ||
        (mode === "preview" && preview) ||
        (mode === "transient" && !new URL(req.url()).searchParams.has("retry")))) {
      if (preview) return route.abort("connectionreset");
      // The transfer completes successfully but the truncated file cannot decode.
      return route.fulfill({ status: 200, contentType: "image/webp", body: "RIFF" });
    }
    return route.fallback();
  });
  const title = deep ? "#sky-title" : "#hero-title";
  const model = page.locator(deep ? "#focus-object" : hero);
  const route = id => (deep ? "/cosmos.html#" : "/#/local/") + id;
  const log = { engine, mode, deep, trace };
  try {
    await page.goto(url + route("titan"), { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForFunction(selector => document.querySelector(selector)?.textContent === "Titan", title);
    if (mode === "rapid") {
      await model.waitFor({ state: "visible" });
      if (!baseline) {
        await page.locator('.model-texture-notice[data-state="loading"]:not([hidden])').waitFor();
        assert.equal(await model.isVisible(),true);
      }
      log.previewAmber = await checkHaze(page, model, file + "-preview.png");
      for (const id of ["io", "europa", "ganymede", "callisto", "enceladus", "rhea", "dione"]) {
        const started = page.waitForRequest(url + path + id + ".webp");
        await page.evaluate(id => location.hash = "/local/" + id, id);
        await started;
      }
      await page.evaluate(() => location.hash = "/local/titan");
      await model.waitFor({ state: "visible" });
      hold.resolve();
    }
    if (mode === "persistent" || (baseline && mode === "transient")) {
      await page.locator(retry).first().waitFor({ state: "visible" });
      const previous = trace.length;
      await page.waitForTimeout(450);
      assert.equal(trace.length, previous, "automatic requests did not settle");
      await page.screenshot({ path: file + "-unavailable.png" });
      manual = true;
      await page.locator(retry).first().press("Enter");
    }
    await model.waitFor({ state: "visible" });
    await page.waitForFunction(() => !document.querySelector(
      ".model-notice:not([hidden]),#sky-stage.flying"), null, { timeout: 20500 });
    log.amber = await checkHaze(page, model, file + ".png");
    // An explicit prepare can start a transfer. Require the *site* to have
    // requested all the expected maps before consulting the module cache.
    log.requests = names.map(name => requests.get(name));
    log.manual = manual;
    const count = mode === "persistent" ? (baseline ? 2 : 3) : mode === "transient" ? 2 : 1;
    assert.deepEqual(log.requests, [count, count], mode + " request count");
    for (const name of names) {
      const urls = trace.filter(([type, file]) => type === "request" && file === name);
      assert.ok(urls.every((request, i) => request[2] === (i > 0)), name + " retry URL");
    }
    // Verify both the screen and the thumbnail path after a partial failure.
    log.marker = await page.evaluate(async () => {
      const { moonStatus, drawMoon, prepareMoon, moonDetailStatus } = await import("./moon-model.js");
      const { homePose } = await import("./orientation.js");
      if (await prepareMoon("titan", true) !== "ready" || moonDetailStatus("titan") !== "ready")
        throw Error("Titan HD failed to decode");
      const c = document.createElement("canvas").getContext("2d");
      drawMoon(c, "titan", 30, 30, 25, homePose("titan"));
      return [moonStatus("titan"), c.getImageData(30, 30, 1, 1).data[3]];
    });
    await page.locator(deep ? "#notes-open" : "#hero-secondary").tap();
    const info = page.locator(".oi-dialog[open]");
    assert.equal(await info.locator("#oi-name").textContent(), "Titan");
    await info.getByRole("button", { name: "Sources", exact: true }).tap();
    assert.match(await info.locator(".oi-content").innerText(), /haze/);
    assert.deepEqual(names.map(name => requests.get(name)), log.requests, "probe required another download");
    assert.deepEqual(log.marker, baseline && mode === "preview" ? ["unavailable", 0] : ["ready", 255]);
    assert.equal(trace.filter(([type,name]) => type === "requestfinished" && name === names[1]).length, count);
    assert.deepEqual(errors, []);
    console.log(engine, mode, deep ? "Deep Sky" : "Explorer", log.requests, log.marker, log.amber);
  } catch (error) {
    await page.screenshot({ path: file + "-failed.png" });
    console.error(file, JSON.stringify(trace), errors);
    throw error;
  } finally {
    hold.resolve();
    await writeFile(file + ".json", JSON.stringify(log));
    await page.close();
  }
}

try {
  for (const engine of engines) {
    const browser = await launch(engine, engine === "firefox");
    try {
      if (live) {
        for (const deep of [false, true]) await run(browser, engine, "clean", deep);
      } else {
        for (const mode of ["transient", "preview", "persistent", "rapid"])
          await run(browser, engine, mode, mode === "preview" || mode === "persistent");
      }
    } finally { await browser.close(); }
  }
} finally { close(); }
