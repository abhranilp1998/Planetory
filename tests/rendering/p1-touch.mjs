import assert from "node:assert/strict";
import { PNG } from "pngjs";

// Real Chrome touch events, including pointer capture and multi-finger lifts.
export async function touch(page, url, shot) {
  const tiles = Promise.withResolvers(), terrain = Promise.withResolvers();
  const tile = new PNG({ width: 256, height: 256 });
  tile.data.fill(255);
  const body = PNG.sync.write(tile);
  let requests = 0;
  await page.route("https://tiles.maps.eox.at/**", async route => {
    requests++;
    await tiles.promise;
    await route.fulfill({ body, contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" } }).catch(() => {});
  });
  await page.route("**/street-data.js*", async route => {
    await terrain.promise;
    await route.continue();
  });
  const client = await page.context().newCDPSession(page);
  const send = (type, points) => client.send("Input.dispatchTouchEvent", {
    type, touchPoints: points.map(([x, y], id) => ({ id: id + 1, x, y })),
  });
  try {
    await page.goto(url + "/atmosphere.html");
    const layer = async id => {
      await page.locator('[data-layer="' + id + '"][aria-current="step"]').waitFor();
      if (id !== "exosphere") assert.equal(new URL(page.url()).hash, "#" + id);
    };
    await layer("exosphere");
    const box = await page.locator("#descent-canvas").boundingBox();
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
    const swipe = async direction => {
      for (let i = 0; i <= 7; i++) {
        await send(i ? "touchMove" : "touchStart", [[x, y + direction * (35 - i * 10)]]);
        await page.waitForTimeout(18);
      }
      await send("touchEnd", []);
    };
    const pinch = async direction => {
      for (let i = 0; i <= 10; i++) {
        // Span changes by 160 px, well beyond several single-step thresholds.
        const radius = 75 + direction * (i - 5) * 8;
        await send(i ? "touchMove" : "touchStart", [[x - radius, y], [x + radius, y]]);
        await page.waitForTimeout(18);
      }
      await send("touchEnd", []);
    };
    await swipe(1);
    await layer("thermosphere");
    await page.locator("#descent-altitude").filter({ hasText: /^420 km$/ }).waitFor();
    assert.ok(requests > 0);
    assert.match(await page.locator("#map-state").innerText(), /Loading satellite/);
    await swipe(1);
    await layer("mesosphere");
    await pinch(1);
    await layer("stratosphere");
    await pinch(-1);
    await layer("mesosphere");
    await swipe(-1);
    await layer("thermosphere");
    // Descend starts below the fold at 390 × 844. Finish the scroll and
    // check the tap point against the sticky canvas before sending input.
    const descend = page.locator("#descend");
    await descend.scrollIntoViewIfNeeded();
    // Model a separate finger action after the swipe and page scroll.
    // Linux Chrome sent pointerup without a click for a back-to-back tap.
    await page.waitForTimeout(400);
    const target = await descend.evaluate(async button => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await frame();
      const first = button.getBoundingClientRect();
      await frame();
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2, y = box.top + box.height / 2;
      return {
        stable: box.x === first.x && box.y === first.y,
        visible: box.top >= 0 && box.bottom <= innerHeight,
        hit: document.elementFromPoint(x, y)?.closest("button")?.id,
      };
    });
    assert.deepEqual(target, { stable: true, visible: true, hit: "descend" });
    const events = await descend.evaluateHandle(button => {
      const seen = [];
      for (const type of ["pointerdown", "pointerup", "pointercancel", "click"])
        button.addEventListener(type, () => seen.push(type), { once: true });
      return seen;
    });
    try {
      const rect = await descend.boundingBox();
      await send("touchStart", [[rect.x + rect.width / 2, rect.y + rect.height / 2]]);
      await page.waitForTimeout(80);
      await send("touchEnd", []);
      await layer("mesosphere");
      assert.deepEqual(await events.jsonValue(), ["pointerdown", "pointerup", "click"]);
    } catch (error) {
      console.error("Descend tap events", await events.jsonValue());
      throw error;
    } finally {
      await events.dispose();
    }
    assert.match(await page.locator("#map-state").innerText(), /Loading satellite/);
    await shot("redirected");
    await swipe(1);
    await swipe(1);
    await layer("troposphere");
    await swipe(1);
    await layer("rooftops");
    await page.locator("#map-state").filter({ hasText: /Building terrain/ }).waitFor();
    assert.equal(await page.locator("#open-surface").isVisible(), false);
    await swipe(-1);
    await layer("troposphere");
    await swipe(1);
    await layer("rooftops");
    terrain.resolve();
    await page.locator("#descent-altitude").filter({ hasText: /^150 m$/ }).waitFor();
    await page.locator("#open-surface").waitFor();
    tiles.resolve();
    await page.waitForLoadState("networkidle");
    await layer("rooftops");
    assert.equal(await page.locator("#map-state").textContent(), "");
    await page.locator("#open-surface").tap();
    await page.locator("#ground-stop").tap();
    await page.locator("#walk-keys").waitFor();
    await layer("surface");
    // A downward drag would ascend if it escaped the street camera.
    await swipe(-1);
    await layer("surface");
    await page.locator("#leave-surface").tap();
  } finally {
    terrain.resolve();
    tiles.resolve();
  }
}
