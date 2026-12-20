import assert from "node:assert/strict";

export async function surface(page, url, shot) {
  await page.goto(url + "/atmosphere.html#surface");
  await page.locator("#open-surface").click();
  await page.locator("#walk-keys").waitFor();
  const position = () => page.evaluate(() => ({
    map: document.querySelector("#walk-map").toDataURL(),
    status: document.querySelector("#walk-status").textContent,
    heading: document.querySelector("#street-bearing span").textContent,
  }));
  const start = await position();
  // Neither text composition nor a key handled by another control may
  // queue a walk. Let the movement loop run before opening a dialog.
  await page.locator("#descent-canvas").evaluate(async canvas => {
    const handled = new KeyboardEvent("keydown", { key: "w", bubbles: true, cancelable: true });
    handled.preventDefault();
    canvas.dispatchEvent(handled);
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "d", isComposing: true, bubbles: true }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal((await position()).status, start.status);
  const input = page.locator(".atlas-search");
  for (const query of ["andromeda", "saturn"]) {
    await page.keyboard.press("/");
    await input.waitFor();
    // fill() skips the keydown path that used to walk the camera.
    await page.keyboard.type(query, { delay: 35 });
    assert.equal(await input.inputValue(), query);
    await page.locator(".atlas-result-state").filter({ hasText: /^[1-9]\d* match/ }).waitFor();
    const link = page.locator(".atlas-quick a:visible").first();
    assert.ok((await link.getAttribute("href")).endsWith(query));
    const current = await position();
    assert.ok(current.map === start.map, "Walking map changed while searching");
    assert.equal(current.heading, start.heading);
    assert.equal(current.status, start.status);
    if (query === "andromeda") await shot("search");
    await page.keyboard.press("Escape");
    await input.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => document.activeElement.id), "descent-canvas");
    assert(await page.locator("#surface-tools").isVisible());
  }
  await page.keyboard.press("w");
  await page.locator("#walk-status").filter({ hasText: /3 m from landing/ }).waitFor();
  assert.ok((await position()).map !== start.map);
  await page.keyboard.press("/");
  await input.waitFor();
  await page.keyboard.type("andromeda");
  await page.locator(".atlas-quick a[href$='#andromeda']").waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL(url + "/cosmos.html#andromeda");
  await page.locator("#sky-title").filter({ hasText: "Andromeda" }).waitFor();
}

export async function skip(page, url, shot) {
  const state = () => page.evaluate(() => ({
    href: location.href, history: history.length, title: document.title,
    time: document.querySelector("#utc").dateTime, rate: document.querySelector("#time-badge").textContent,
    camera: document.querySelector("#camera-value").textContent,
    scroll: [scrollX, scrollY, document.querySelector("#library").scrollTop],
  }));
  await page.goto(url + "/#/planet/mars");
  if (page.context().browser().browserType().name() === "chromium") {
    await page.keyboard.press("Tab");
    await page.locator(".skip:focus").waitFor();
  }
  await page.locator("#time-toggle").click();
  await page.locator('[data-rate="0"]').click();
  await page.keyboard.press("Escape");
  for (const [route, name] of [
    ["planet/mars", "Mars"], ["system/sol", "Solar system"],
    ["shower/gem", "Geminids"], ["systems", "Star systems"],
  ]) {
    if (route !== "planet/mars") await page.goto(url + "/#/" + route);
    await page.locator("main h1:visible").filter({ hasText: name }).waitFor();
    if (route === "planet/mars") {
      await page.locator("#zoom-in").click();
      await page.locator("#camera-value").waitFor();
    } else await page.locator("#camera-value").waitFor({ state: "hidden" });
    if (route === "systems") await page.locator("#library").evaluate(el => el.scrollTop = 125);
    await page.locator(".skip").focus();
    const before = await state();
    assert.equal(before.rate, "PAUSED");
    await page.keyboard.press("Enter");
    await page.locator("#main:focus").waitFor();
    assert.deepEqual(await state(), before);
    if (route === "planet/mars") await shot("paused");
  }
  await page.goBack();
  await page.waitForURL(url + "/#/shower/gem");
  await page.locator("#hero-title").filter({ hasText: "Geminids" }).waitFor();
}

export async function returns(page, url, shot) {
  const explorer = (route) => url + "/#/" + route;
  const sky = (id) => url + "/cosmos.html#" + id;
  const exit = page.locator("#exit-atlas");
  const back = async (id, route) => {
    await page.waitForURL(sky(id));
    await exit.waitFor();
    assert.equal(await exit.getAttribute("href"), "./#/" + route);
    await exit.click();
    await page.waitForURL(explorer(route));
    await page.locator("#main").waitFor();
  };
  await page.goto(sky("moon"));
  assert.equal(await exit.getAttribute("href"), "./#/explorer");
  await page.goto(explorer("planet/saturn"));
  await page.locator(".deep-link").click();
  await back("universe", "planet/saturn");
  await page.locator('a[data-planet="earth"]').click();
  await page.locator("#hero-title").filter({ hasText: "Earth" }).waitFor();
  await page.locator("#companions").click();
  await back("moon", "planet/earth");
  await page.locator('.hit[data-id="earth"]').waitFor();
  await shot("earth");
  await page.goBack();
  await page.waitForURL(sky("moon"));
  assert.equal(await exit.getAttribute("href"), "./#/planet/earth");
  await page.goForward();
  await page.waitForURL(explorer("planet/earth"));
  await page.goto(explorer("local/vega"));
  await page.locator("#hero-title").filter({ hasText: "Vega" }).waitFor();
  await page.locator("#hero-action").click();
  await back("vega", "local/vega");
  await page.goto(explorer("system/sol"));
  await page.locator("#hero-title").filter({ hasText: "Solar system" }).waitFor();
  await page.locator("#zoom-out").click();
  await back("solar-neighborhood", "system/sol");
  await page.goto(explorer("shower/gem"));
  await page.locator("#hero-title").filter({ hasText: "Geminids" }).waitFor();
  await page.keyboard.press("/");
  await page.locator(".atlas-search").fill("HIP 32349");
  await page.locator(".atlas-quick a[href$='#sirius']").waitFor();
  await page.keyboard.press("Enter");
  await back("sirius", "shower/gem");
}

export async function blockedStorage(page, url) {
  await page.addInitScript(() => Object.defineProperty(window, "sessionStorage", {
    get() { throw new DOMException("Storage disabled", "SecurityError"); },
  }));
  await page.goto(url + "/#/planet/mars");
  await page.locator(".deep-link").click();
  await page.waitForURL(url + "/cosmos.html#universe");
  await page.locator("#exit-atlas").click();
  await page.waitForURL(url + "/#/explorer");
  await page.locator("#hero-title").filter({ hasText: "Earth" }).waitFor();
}
