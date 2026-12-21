// PAGES=1 exercises the public inspector. External citations are checked as
// links only. Leave authoritative data retrieval to asteroid-provenance.py.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { belt } from "../../dist/small-encounters.js";
import { damitCatalog } from "../../dist/damit-catalog.js";
import { damitQuality } from "../../dist/damit-quality.js";
import { beltFits } from "../../dist/belt-fits.js";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const dam = "https://damit.cuni.cz/projects/damit/";
const cases = [];
for (const { name, number, rotation } of belt) {
  const [id, period, papers, alternatives = []] = damitCatalog[number] || [];
  const model = Math.abs(period || beltFits[number]?.hours || rotation);
  const mismatch = Math.abs(model / rotation - 1) > .01;
  if (!mismatch && (!id || papers.length)) continue;
  const links = id ? [
    ...[id, ...alternatives].map(mid => dam + "asteroid_models/view/" + mid),
    ...papers.map(([rid]) => dam + "references/view/" + rid),
    dam + "pages/documentation", dam + "pages/about_damit",
    "https://doi.org/10.1051/0004-6361/200912693",
  ] : beltFits[number].sources.map(([, href]) => href);
  cases.push({ number, name, links, flag: damitQuality[id],
    missing: Boolean(id && !papers.length), mismatch, model, rotation });
}
assert.equal(cases.filter(c => c.missing).length, 63);
assert.equal(cases.filter(c => c.mismatch).length, 11);

async function inspect(page, study) {
  const { number, name, links, flag, missing, mismatch, model, rotation } = study;
  await page.evaluate(n => { location.hash = "sol?belt=" + n; }, number);
  await page.waitForFunction(expected => document.querySelector("#enc-heading")?.textContent === expected &&
    document.querySelector('dialog[open] .enc-model canvas[aria-busy=false][tabindex="0"]'), name);
  const figure = page.locator("dialog[open] .enc-model");
  const caption = figure.locator("figcaption");
  await caption.scrollIntoViewIfNeeded();
  const result = await caption.evaluate(node => {
    const dialog = node.closest("dialog");
    const anchors = [...node.querySelectorAll("a")];
    const rect = node.getBoundingClientRect();
    return {
      text: node.innerText,
      citations: anchors.map(a => a.href),
      jpl: [...dialog.querySelectorAll("a")].find(a => a.href.includes("sbdb_lookup"))?.href,
      overflow: [node, node.parentElement, dialog, ...anchors]
        .filter(n => n.scrollWidth > n.clientWidth + 2 || !n.getBoundingClientRect().height ||
          n.getBoundingClientRect().left < -2 || n.getBoundingClientRect().right > innerWidth + 2)
        .map(n => [n.tagName, n.className, n.clientWidth, n.scrollWidth]),
      height: Math.round(rect.height),
    };
  });
  const trace=page.locator("dialog[open] .spin-trace");
  await trace.locator("summary").click();
  const explanation=await trace.innerText();
  assert.ok(explanation.includes(rotation+" h") && explanation.includes(model+" h"),name);
  assert.equal(explanation.includes("Model ÷ JPL"), mismatch);
  assert.equal(explanation.includes("lists no paper"),missing);
  if (missing) assert.ok(explanation.includes("no paper for model "+damitCatalog[number][0]));
  if (mismatch) {
    const value = {397:30.910463,429:8.952947,496:1045.1856}[number];
    assert.ok(explanation.includes(value ? "Gaia DR4 gives "+value+" h" : "Gaia DR4 has no period"), name);
    if (value) assert.ok(explanation.includes(number===496 ? "separate estimate" : "this fit"));
  }
  await trace.locator("summary").click();
  assert.deepEqual(result.overflow, [], name + " overflow " + JSON.stringify(result.overflow));
  assert.equal(result.jpl, "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=" + number, name);
  for (const url of links) assert.ok(result.citations.includes(url), name + " missing " + url);
  assert.equal(result.text.includes("No study linked"), missing, name);
  assert.equal(result.text.includes("differs from JPL"), mismatch, name);
  if (mismatch) {
    const dialog = page.locator("dialog[open]");
    await dialog.getByLabel("Compare a property").selectOption({label:"JPL rotation"});
    assert.equal(await dialog.locator(".enc-compare strong").innerText(), rotation+" h");
    assert.equal(await dialog.locator(".enc-facts div").filter({hasText:"JPL rotation period"}).locator("dd").innerText(), rotation+" h");
    assert.match(result.text,/Playback uses the model period.*unresolved/);
    assert.ok(result.text.includes(model + " h") && result.text.includes(rotation + " h"), name);
  }
  if (flag != null) assert.ok(result.text.includes(flag + "/5"), name);
  if (number === 358) {
    const toggle = figure.getByRole("button", { name: "Diameter only" });
    await toggle.click();
    assert.match(await caption.innerText(), /Diameter reference.*differs from JPL.*unresolved/);
    await toggle.click();
    assert.equal(await caption.innerText(), result.text);
  }
  return { number, ...result };
}

const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out, { recursive: true });
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const live = process.env.PAGES === "1";
const { url, close } = live
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
try {
  for (const engine of engines) {
    const cpu = engine === "firefox";
    const browser = await launch(engine, cpu);
    const prefix = resolve(out, engine + (live ? "-pages" : "") + "-belt-studies");
    try {
      const [width, height] = engine === "chrome" ? [1366, 850] :
        engine === "webkit" ? [320, 568] : [390, 844];
      const page = await browser.newPage({ viewport: { width, height },
        reducedMotion: "reduce", hasTouch: width < 500 });
      const errors = await configure(page, engine, cpu, url);
      await page.goto(url + "/cosmos.html#sol");
      await page.waitForSelector("#focus-object");
      const records = [];
      try {
        for (const study of cases) {
          records.push(await inspect(page, study));
          if ([241, 358, 366].includes(study.number))
            await page.screenshot({ path: prefix + "-" + study.number + ".png" });
        }
        assert.deepEqual(errors, []);
      } catch (error) {
        await page.screenshot({ path: prefix + "-fail.png" });
        throw error;
      }
      await writeFile(prefix + ".json", JSON.stringify({ width, height, records }));
      console.log(engine, width, height, records.length, "asteroid provenance checks passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
