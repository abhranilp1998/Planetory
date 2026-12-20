import assert from "node:assert/strict";

function unavailable(route) {
  return route.fulfill({ status: 503, contentType: "text/plain", body: "Simulated interruption" });
}

export function startup(deep, stall, asset = deep ? "cosmic-scene.js" : "scene.js") {
  return async (page, url, shot) => {
    const target = url + (deep ? "/cosmos.html#earth" : "/#/planet/mars");
    const gate = Promise.withResolvers();
    let requests = 0;
    await page.route("**/" + asset + "*", async route => {
      if (++requests === 1) {
        if (!stall) return unavailable(route);
        await gate.promise;
      }
      await route.continue();
    });
    const stage = page.locator(deep ? ".observatory" : "#app");
    const notice = page.locator("#atlas-startup");
    const button = notice.getByRole("button", { name: "Reload page" });
    try {
      await page.goto(target, { waitUntil: "commit" });
      await notice.waitFor();
      assert(await stage.evaluate(el => el.inert && el.getAttribute("aria-busy") === "true"));
      await stage.waitFor({ state: "hidden" });
      await page.locator(deep ? "#notes-open" : "#hero-action").waitFor({ state: "hidden" });
      await page.locator("#time-badge").waitFor({ state: "hidden" });
      await page.keyboard.press("/");
      assert.equal(await page.locator(".atlas-search").count(), 0);
      await button.waitFor();
      assert.match(await notice.innerText(), stall ? /Still loading/ : /Couldn’t open/);
      // Some engines wait for document.fonts.ready while a module is held open.
      if (!stall) await shot("notice");
      if (stall) {
        await button.focus();
        gate.resolve();
      } else {
        await button.click();
      }
      await notice.waitFor({ state: "detached" });
      await stage.waitFor();
      assert.equal(await stage.evaluate(el => el.inert), false);
      if (stall) await page.locator("main:focus").waitFor();
      assert.equal(page.url(), target);
      assert.equal(requests, stall ? 1 : 2);
      if (deep) {
        assert.equal(await page.locator("#sky-title").textContent(), "Earth");
        await page.locator("#focus-object").waitFor();
        await page.locator("#notes-open").click();
      } else {
        assert.equal(await page.locator("#hero-title").textContent(), "Mars");
        await page.locator('.hit[data-id="mars"]').waitFor();
        await page.locator("#hero-action").click();
      }
      await page.locator("dialog[open]").first().waitFor();
      await page.keyboard.press("Escape");
    } finally {
      gate.resolve();
    }
  };
}

export async function optionalGuard(page, url) {
  await page.route("**/startup.js*", unavailable);
  await page.goto(url + "/#/planet/mars");
  await page.locator('.hit[data-id="mars"]').waitFor();
  await page.locator("#hero-action").click();
  await page.locator("dialog[open]").first().waitFor();
}

export async function privateTarget(page, url) {
  let attempts = 0;
  await page.route("**/street-render.js*", route =>
    ++attempts <= 2 ? unavailable(route) : route.continue());
  await page.goto(url + "/atmosphere.html");
  await page.locator(".descent-location summary").click();
  await page.locator("#target-lat").fill("12.3456");
  await page.locator("#target-lon").fill("-23.4567");
  await page.locator("#target-form button").click();
  await page.locator('[data-layer="surface"]').click();
  const address = url + "/atmosphere.html#surface";
  await page.locator("#map-retry").filter({ hasText: "Retry" }).click();
  const reload = page.getByRole("button", { name: "Reload page" });
  await reload.waitFor();
  assert.equal(page.url(), address);
  assert.equal(await page.locator("#open-surface").isVisible(), false);
  await reload.click();
  await page.locator("#open-surface").waitFor();
  assert.equal(page.url(), address);
  assert.equal(await page.inputValue("#target-lat"), "22.57");
  assert.equal(await page.inputValue("#target-lon"), "88.36");
}

export async function redshifts(page, url, shot) {
  const requests = [];
  await page.route("**/redshift-data.js*", route => {
    requests.push(route.request().url());
    return requests.length === 1 ? unavailable(route) : route.continue();
  });
  for (const planet of ["earth", "mars"]) {
    await page.goto(url + "/#/planet/" + planet);
    await page.locator('.hit[data-id="' + planet + '"]').waitFor();
    await page.locator("#hero-action").click();
    const dialog = page.locator("dialog[open]").first();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.deepEqual(requests, []);
  }
  await page.goto(url + "/cosmos.html#earth");
  await page.locator("#focus-object").waitFor();
  await page.keyboard.press("/");
  await page.locator(".atlas-search").fill("JADES");
  const jades = page.locator(".atlas-quick a[href$='#jades']");
  await jades.waitFor();
  assert.deepEqual(requests, []);
  await jades.click();
  const retry = page.locator("#sky-stage .model-notice .model-retry:visible").first();
  await retry.waitFor();
  assert.equal(requests.length, 1);
  await shot("unavailable");
  await page.locator("#inspect").click();
  await page.locator("#photo-fit").waitFor();
  await page.locator("#restore").click();
  await retry.click();
  const settled = () => page.waitForFunction(() =>
    !document.querySelector("#sky-stage.flying,.model-notice:not([hidden])"));
  await settled();
  assert.equal(requests.length, 2);
  assert.ok(new URL(requests[1]).searchParams.has("retry"));
  await shot("recovered");
  for (const [id, name] of [["hudf", "Hubble Ultra Deep Field"], ["smacs-0723", "SMACS 0723"]]) {
    await page.goto(url + "/cosmos.html#" + id);
    await page.locator("#sky-title").filter({ hasText: name }).waitFor();
    await settled();
    await page.locator("#notes-open").click();
    await page.locator("dialog[open]").first().waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").first().waitFor({ state: "hidden" });
    assert.equal(requests.length, 2, "Re-use the same sample asset across fields");
  }
}

export function dependency(asset, search) {
  return async (page, url, shot) => {
    let requests = 0;
    await page.route("**/" + asset + "*", route =>
      ++requests === 1 ? unavailable(route) : route.continue());
    const destination = url + (search ? "/contents.html#collections" : "/atmosphere.html?kolkata=memorial#surface");
    const openSearch = async () => {
      await page.keyboard.press("/");
      await page.locator(".atlas-search").fill("Sirius");
    };
    await page.goto(destination);
    if (search) await openSearch();
    const retry = page.getByRole("button", { name: search ? "Retry catalog" : "Retry", exact: true });
    const success = page.locator(search ? ".atlas-quick a[href$='#sirius']" : "#open-surface");
    const reload = page.getByRole("button", { name: "Reload page" });
    await retry.click();
    await success.or(reload).filter({ visible: true }).first().waitFor();
    if (await reload.isVisible()) {
      await shot("reload");
      await Promise.all([page.waitForEvent("domcontentloaded"), reload.click()]);
      if (search) await openSearch();
    }
    await success.waitFor();
    assert.ok(requests >= 2, asset + " was never fetched again");
    assert.equal(page.url(), destination);
    await success.click();
    if (search) {
      await page.waitForURL(url + "/cosmos.html#sirius");
      await page.locator("#sky-title").filter({ hasText: "Sirius" }).waitFor();
    } else {
      await page.locator("#surface-tools").waitFor();
      await page.locator("#leave-surface").click();
      assert.equal(page.url(), destination);
    }
  };
}
