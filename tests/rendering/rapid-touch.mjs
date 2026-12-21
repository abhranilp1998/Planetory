import assert from "node:assert/strict";

// Put both targets on screen first. No layout reads, waits or retries between
// a drag's release and the next press. Also simulate the missing compatibility
// click on desktop Chrome where the Android gesture suppression is intermittent.
export async function rapidTouch(page, url) {
  const client = await page.context().newCDPSession(page);
  const send = (type, points=[]) => client.send("Input.dispatchTouchEvent", {
    type, touchPoints: points.map(([x,y],i) => ({x,y,id:i+1})),
  });
  const point = selector => page.locator(selector).evaluate(el => {
    const box = el.getBoundingClientRect();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    if (!el.contains(document.elementFromPoint(x,y))) throw Error("Covered " + el.id);
    return [x,y];
  });
  async function swipe([x,y], dx, dy) {
    await send("touchStart",[[x,y]]);
    for (let i=1; i<=7; i++) await send("touchMove",[[x+dx*i/7,y+dy*i/7]]);
    await send("touchEnd");
  }
  async function activate(target, origin, dx, dy, suppress, expected) {
    await page.evaluate(block => {
      window.blockTap = block;
      window.eventsSeen = [];
    },suppress);
    await swipe(origin,dx,dy);
    await send("touchStart",[target]);
    await send("touchEnd");
    // Allow a duplicate compatibility click to surface before asserting.
    await page.waitForTimeout(150);
    const state = await page.evaluate(() => ({
      events:eventsSeen, result:document.querySelector("#auto-orbit")?.getAttribute("aria-pressed") ?? location.hash,
    }));
    assert.deepEqual(state,{events:["pointerdown","pointerup","click"],result:expected});
  }
  await page.addInitScript(() => {
    window.eventsSeen = [];
    for (const type of ["pointerdown","pointerup","pointercancel","click"]) {
      window.addEventListener(type,e => {
        if (!e.target.closest?.("#auto-orbit,#descend")) return;
        if (window.blockTap && type==="click" && e.isTrusted) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        eventsSeen.push(type);
      },true);
    }
  });
  try {
    await page.goto(url+"/cosmos.html#andromeda");
    const spin=page.locator("#auto-orbit");
    await spin.waitFor();
    await page.locator("#center").tap();
    await page.locator("#closer").tap();
    await page.locator("#closer").tap();
    await page.waitForFunction(()=>document.querySelector("#focus-object").getBoundingClientRect().width>innerWidth*1.6);
    for (const block of [false,true]) {
      if (await spin.getAttribute("aria-pressed")==="true") await spin.tap();
      const p=await point("#auto-orbit");
      await activate(p,[135,280],112,0,block,"true");
      await page.evaluate(()=>{window.blockTap=false});
      await spin.press("Space");
      assert.equal(await spin.getAttribute("aria-pressed"),"false");
      await send("touchStart",[p]);
      await send("touchCancel");
      await swipe(p,0,-65);
      assert.equal(await spin.getAttribute("aria-pressed"),"false");
    }
    await page.goto(url+"/atmosphere.html#mesosphere");
    await page.locator("#descend").scrollIntoViewIfNeeded();
    for (const block of [false,true]) {
      for (const horizontal of [false,true]) {
        await page.locator('[data-layer="mesosphere"][aria-current="step"]').waitFor();
        const target=await point("#descend"), origin=await point("#descent-canvas");
        await activate(target,origin,horizontal?76:0,horizontal?0:76,block,
          horizontal?"#stratosphere":"#mesosphere");
        await page.evaluate(()=>{window.blockTap=false});
        if (horizontal) await page.locator("#ascend").press("Enter");
      }
    }
  } finally {
    await client.detach();
  }
}
