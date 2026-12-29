// Chrome rejects installability probes in private contexts. An empty profile
// path gives this check a disposable, regular profile, without installing an app.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "./server.mjs";
import { configure } from "./browsers.mjs";

const context = await chromium.launchPersistentContext("", { channel: "chrome" });
try {
  for (const prefix of ["/Planetory", ""]) {
    const { url, close } = await serve({ prefix });
    try {
      const page = await context.newPage();
      const errors = await configure(page, "chrome", false, url);
      const cdp = await context.newCDPSession(page);
      const response = await context.request.get(url + "/manifest.webmanifest");
      assert.match(response.headers()["content-type"], /^application\/manifest\+json/);
      const manifest = await response.json();
      for (const route of ["", "cosmos.html#night-sky", "contents.html", "aligns.html", "atmosphere.html"]) {
        const doc = await page.goto(url + "/" + route, { waitUntil: "domcontentloaded" });
        assert.equal(doc.status(), 200);
        const app = await cdp.send("Page.getAppManifest");
        assert.equal(app.url, response.url());
        assert.deepEqual(app.errors, []);
        assert.equal((await cdp.send("Page.getAppId")).appId, url + "/");
        const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
        assert.deepEqual(installabilityErrors, [], route || "Explorer");
        console.log("Installable", prefix + "/" + route);
      }
      for (const { src, sizes } of manifest.icons) {
        const actual = await page.evaluate(async src => {
          const image = new Image();
          image.src = src;
          await image.decode();
          return image.naturalWidth + "x" + image.naturalHeight;
        }, src);
        assert.equal(actual, sizes);
      }
      assert.deepEqual(errors, []);
      await page.close();
    } finally {
      close();
    }
  }
} finally {
  await context.close();
}
