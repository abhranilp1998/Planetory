// Keep the EOX satellite request pending to exercise navigation during
// downloads. The panorama uses a local calibration pattern, never a location.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();

async function flight(page, reduced) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route("https://tiles.maps.eox.at/**", async route => {
    await gate;
    await route.abort().catch(() => {});
  });
  await page.goto(url + "/atmosphere.html");
  const canvas = page.locator("#descent-canvas");
  await page.locator('[data-layer="exosphere"][aria-current="step"]').waitFor();
  await page.locator("#descent-render-status").waitFor({ state: "hidden" });
  const layer = () => page.locator('[data-layer][aria-current="step"]').getAttribute("data-layer");
  const wheel = (deltaY, extra = {}) => canvas.evaluate((c, init) =>
    !c.dispatchEvent(new WheelEvent("wheel", { ...init, bubbles: true, cancelable: true })),
    { deltaY, ...extra });
  try {
    assert.equal(await wheel(-120), false);
    assert.equal(await wheel(90, { ctrlKey: true }), false);
    assert.equal(await wheel(30, { deltaX: 70 }), false);
    await wheel(1);
    assert.equal(await layer(), "exosphere");
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await Promise.all([
      page.waitForRequest("https://tiles.maps.eox.at/**"),
      page.mouse.wheel(0, 96),
    ]);
    await page.locator('[data-layer="thermosphere"][aria-current="step"]').waitFor();
    await page.waitForFunction(() => document.getElementById("descent-altitude").textContent !== "8,800 km");
    assert.match(await page.textContent("#map-state"), /Loading satellite imagery/);
    if (reduced) assert.equal(await page.textContent("#descent-altitude"), "420 km");
    // A second gesture must work before the imagery or the flight completes.
    await page.waitForTimeout(210);
    await wheel(3, { deltaMode: 1 });
    assert.equal(await layer(), "mesosphere");
    await wheel(-1, { deltaMode: 2 });
    assert.equal(await layer(), "thermosphere");
    await wheel(25, { metaKey: true });
    assert.equal(await layer(), "thermosphere");
  } finally { release(); }
  await page.locator("#shells").click();
  await page.locator('[data-layer="troposphere"]').click();
  const burst = () => canvas.evaluate(el => {
    for (let i = 0; i < 28; i++)
      el.dispatchEvent(new WheelEvent("wheel", { deltaY: 5, cancelable: true }));
  });
  await burst();
  assert.equal(await layer(), "rooftops");
  await page.waitForTimeout(220);
  await burst();
  assert.equal(await layer(), "surface");
  assert.equal(await wheel(120), false);
  await page.locator("#shells").click();
  await page.locator("#open-surface").waitFor();
  assert.equal(await wheel(120), false);
  assert.equal(await page.locator("body").evaluate(b => b.classList.contains("surface-open")), false);
  await page.locator("#open-surface").click();
  await page.locator("#leave-surface").click();
  await wheel(-120);
  assert.equal(await layer(), "rooftops");
}

async function panorama(reduced) {
  const { photoRenderer } = await import("./street-photo.js");
  const dialog = document.getElementById("photo-dialog");
  document.getElementById("photo-view").hidden = false;
  document.getElementById("photo-choices").hidden = true;
  dialog.showModal();
  const canvas = document.getElementById("photo-sphere");
  const controls = document.getElementById("photo-controls");
  const photo = photoRenderer(canvas, controls);
  const source = document.createElement("canvas");
  source.width = 1024;
  source.height = 512;
  const ctx = source.getContext("2d");
  for (let x = 0; x < source.width; x += 8) {
    ctx.fillStyle = "hsl(" + x / 3 + ",80%,55%)";
    ctx.fillRect(x, 0, 8, source.height);
  }
  const gl = canvas.getContext("webgl");
  const draw = gl.drawArrays.bind(gl);
  const samples = [];
  gl.drawArrays = (...args) => {
    draw(...args);
    const row = new Uint8Array(4 * canvas.width);
    gl.readPixels(0, Math.floor(canvas.height / 2), canvas.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
    samples.push(row.reduce((v, x) => Math.imul(v ^ x, 16777619), 0));
  };
  const show = () => photo.show(source, { heading: 0, pitch: 0 }, 0);
  const wheel = (deltaY, extra) => !canvas.dispatchEvent(
    new WheelEvent("wheel", { deltaY, ...extra, cancelable: true }));
  const settle = async () => {
    const until = performance.now() + (reduced ? 0 : 200);
    for (let i = 0; i < (reduced ? 3 : 8) || performance.now() < until; i++)
      await new Promise(requestAnimationFrame);
  };
  show();
  await settle();
  const origin = samples.at(-1);
  samples.length = 0;
  controls.querySelector('[data-zoom="1.25"]').click();
  await settle();
  const buttonFrames = new Set(samples).size;
  const buttonChanged = samples.at(-1) !== origin;
  canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "-" }));
  await settle();
  const keyRestored = samples.at(-1) === origin;
  samples.length = 0;
  const ctrl = wheel(-128, { ctrlKey: true });
  wheel(-128);
  await settle();
  const frames = new Set(samples).size;
  const changed = samples.at(-1) !== origin;
  const before = samples.at(-1);
  show();
  wheel(-8, { deltaMode: 1 });
  await settle();
  const lines = samples.at(-1) === before;
  wheel(-3000);
  await settle();
  const limit = controls.querySelector('[data-zoom="1.25"]').disabled && !wheel(-96);
  wheel(160);
  photo.clear();
  show();
  await settle();
  const restored = samples.at(-1) === origin;
  photo.clear();
  dialog.close();
  return { buttonFrames, buttonChanged, keyRestored, ctrl, frames, changed, lines, limit, restored };
}

async function inspector(page, meteor, reduced, name) {
  if (meteor) {
    await page.goto(url + "/#/shower/gem");
    await page.locator("#hero-secondary").click();
    await page.locator("dialog[open].enc-dialog .enc-row").first().click();
  } else await page.goto(url + "/cosmos.html#sol?belt=92");
  const dialog = page.locator("dialog[open].enc-dialog");
  const canvas = dialog.locator('.enc-model canvas[aria-busy="false"]');
  await canvas.waitFor();
  const pause = dialog.getByRole("button", { name: "Pause motion" });
  if (await pause.isVisible()) await pause.click();
  await page.waitForTimeout(250);
  const result = await canvas.evaluate(async (c, reduce) => {
    const ctx = c.getContext("2d");
    const read = () => ctx.getImageData(0, Math.floor(c.height / 2), c.width, 1)
      .data.reduce((hash, v) => Math.imul(hash ^ v, 16777619), 0);
    const wheel = (deltaY, extra) => !c.dispatchEvent(
      new WheelEvent("wheel", { deltaY, ...extra, bubbles: true, cancelable: true }));
    const reset = () => c.dispatchEvent(new KeyboardEvent("keydown", { key: "Home" }));
    const settle = async () => {
      const frames = new Set();
      const until = performance.now() + (reduce ? 0 : 200);
      for (let i = 0; i < (reduce ? 3 : 8) || performance.now() < until; i++) {
        await new Promise(requestAnimationFrame);
        frames.add(read());
      }
      return frames.size;
    };
    reset();
    await settle();
    const home = read();
    c.closest("figure").querySelector('[aria-label="Zoom in"]').click();
    const buttonFrames = await settle();
    await new Promise(done => setTimeout(done, 180));
    const buttonChanged = read() !== home;
    c.dispatchEvent(new KeyboardEvent("keydown", { key: "-" }));
    await settle();
    await new Promise(done => setTimeout(done, 180));
    const keyRestored = read() === home;
    const ctrl = wheel(-128, { ctrlKey: true });
    const sideways = wheel(-12, { deltaX: 40 });
    wheel(-128);
    const frames = await settle(), changed = home !== read();
    const first = read();
    reset();
    wheel(-8, { deltaMode: 1 });
    await settle();
    const lines = read() === first;
    wheel(3000);
    await settle();
    const limit = c.closest("figure").querySelector('[aria-label="Zoom out"]').disabled && !wheel(90);
    wheel(-200);
    reset();
    await settle();
    return { buttonFrames, buttonChanged, keyRestored, frames, changed, lines, limit, restored: read() === home, ctrl, sideways };
  }, reduced);
  console.log(name, result);
  assert.equal(result.sideways, false);
  checkZoom(result, reduced);
  await page.screenshot({ path: resolve(out, name + ".png") });
}

function checkZoom(result, reduced) {
  assert.equal(result.ctrl, false);
  assert.ok(result.buttonChanged && result.keyRestored);
  assert.ok(reduced ? result.buttonFrames === 1 : result.buttonFrames > 1);
  assert.ok(result.changed && result.limit && result.restored && result.lines);
  assert.ok(reduced ? result.frames === 1 : result.frames > 1);
}
try {
  for (const engine of engines.length ? engines : ["chrome", "firefox", "webkit"]) {
    const browser = await launch(engine);
    try {
      for (const reduced of [false, true]) {
        const name = engine + (reduced ? "-reduced" : "-smooth");
        const page = await browser.newPage({
          viewport: reduced ? { width: 390, height: 844 } : { width: 1280, height: 800 },
          reducedMotion: reduced ? "reduce" : "no-preference",
        });
        page.setDefaultTimeout(12000);
        if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
        const errors = await configure(page, engine, false, url);
        await flight(page, reduced);
        console.log(name, "descent passed");
        if ((await probe(page)) !== "no WebGL") {
          const result = await page.evaluate(panorama, reduced);
          console.log(name, "photo", result);
          checkZoom(result, reduced);
        }
        await inspector(page, true, reduced, name + "-meteor");
        await inspector(page, false, reduced, name + "-asteroid");
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally { await browser.close(); }
  }
} finally { close(); }
