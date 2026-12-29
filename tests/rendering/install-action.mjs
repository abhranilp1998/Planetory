// Simulate the one-use browser event. Real manifest eligibility is checked in
// app-install.mjs with an ordinary Chrome profile. Neither test installs an app.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const { url, close } = await serve({ prefix: "/Planetory" });
const engines = process.argv.slice(2);
async function offer(page, result) {
  const intercepted = await page.evaluate(result => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => {
      window.calls = (window.calls || 0) + 1;
      if (result === "error") throw new Error("No install available");
      if (result === "wait") return new Promise(resolve => { window.finish = resolve; });
      return { outcome: result };
    };
    return !window.dispatchEvent(event);
  }, result);
  assert.ok(intercepted);
}

try {
  for (const engine of engines.length ? engines : ["chrome", "webkit", "firefox"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({
        viewport: {width: 320, height: 568}, hasTouch: true, reducedMotion: "reduce",
      });
      page.setDefaultTimeout(7500);
      const errors = await configure(page, engine, false, url);
      const contents = page.locator('[data-atlas-open="contents"]:visible').first();
      const install = page.getByRole("button", {name:"Install app", exact:true});
      const status = page.locator("#atlas-install-status");
      for (const path of ["/", "/cosmos.html#night-sky", "/atmosphere.html", "/aligns.html", "/contents.html"]) {
        await page.goto(url + path);
        const drawer = path !== "/contents.html";
        if (drawer) await contents.tap();
        await install.waitFor();
        const box = await install.boundingBox();
        assert.ok(box.height >= 43.99 && box.x >= 0 && box.x + box.width <= 321);
        await install.tap();
        assert.match(await status.innerText(), /browser menu/);
        await offer(page, "dismissed");
        if (drawer) {
          await page.keyboard.press("Escape");
          await page.locator(".atlas-drawer").waitFor({state:"detached"});
          await contents.tap();
        }
        await install.tap();
        assert.match(await status.innerText(), /cancelled/);
        await offer(page, "error");
        await install.press("Enter");
        assert.match(await status.innerText(), /browser menu/);
        await offer(page, "wait");
        await install.evaluate(button => { button.click(); button.click(); });
        assert.ok(await install.isDisabled());
        assert.equal(await page.evaluate(() => window.calls), 3);
        await page.evaluate(() => window.finish({outcome:"accepted"}));
        await status.filter({hasText:"Installation requested"}).waitFor();
        await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
        await install.waitFor({state:"hidden"});
        assert.equal(await status.textContent(), "");
        if (drawer) {
          await page.keyboard.press("Escape");
          await page.locator(".atlas-drawer").waitFor({state:"detached"});
          await contents.tap();
          assert.equal(await install.count(), 0);
        }
        console.log(engine, path, "install action passed");
      }
      await page.addInitScript(() => {
        const original = window.matchMedia.bind(window);
        window.matchMedia = query => original(query === "(display-mode: standalone)" ? "all" : query);
      });
      await page.reload();
      await page.locator(".atlas-install").waitFor({ state:"attached" });
      assert.equal(await install.count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
