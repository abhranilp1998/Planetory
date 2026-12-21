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
        if (!e.target.closest?.("#auto-orbit,#descend,#ascend")) return;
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
    // Aim both taps on Earth. If the toolbar jumps when the Moon opens,
    // the second tap can hit empty sky even when keyboard navigation works.
    await page.goto(url+"/cosmos.html#earth");
    await page.locator("#neighbors").waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const moon = await point("#neighbors"), info = await point("#notes-open");
    for (const p of [moon, info]) {
      await send("touchStart",[p]);
      await send("touchEnd");
    }
    await page.locator('dialog[open] [data-experiment="tycho"]').waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#notes-open:focus").waitFor();
    await page.goBack();
    await page.locator("#sky-title").filter({hasText:"Earth"}).waitFor();
    assert.equal(await page.locator("dialog[open]").count(),0);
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
    const home = page.locator('[data-layer="mesosphere"][aria-current="step"]');
    const up = await point("#ascend"), down = await point("#descend");
    for (const block of [false,true]) {
      for (const [target,back,layer,dy] of [
        [down,"#ascend","stratosphere",76],
        [up,"#descend","thermosphere",-76],
      ]) {
        await home.waitFor();
        const origin = await point("#descent-canvas");
        // Reverse a vertical swipe, then follow a horizontal turn with a step.
        await activate(target,origin,0,dy,block,"#mesosphere");
        await activate(target,origin,76,0,block,"#"+layer);
        await page.evaluate(()=>{window.blockTap=false});
        await page.locator(back).press("Enter");
      }
      await home.waitFor();
      // With no pause between fingers, a valid reversal must produce two
      // clicks. A cancelled tap or a second finger must produce none.
      await page.evaluate(flag=>{
        window.blockTap=flag;
        window.eventsSeen=[];
      },block);
      for (const target of [up,down]) {
        await send("touchStart",[target]);
        await send("touchEnd");
      }
      await send("touchStart",[up]);
      await send("touchCancel");
      await send("touchStart",[up,down]);
      await send("touchEnd");
      await page.waitForTimeout(180);
      assert.equal(new URL(page.url()).hash,"#mesosphere");
      assert.equal(await page.evaluate(()=>eventsSeen.filter(e=>e==="click").length),2);
      await page.evaluate(()=>{window.blockTap=false});
    }
    for (const [layer,button] of [["exosphere","#ascend"],["surface","#descend"]]) {
      await page.goto(url+"/atmosphere.html#"+layer);
      const control=page.locator(button);
      await page.waitForFunction(id=>document.querySelector(id)?.disabled,button);
      await control.scrollIntoViewIfNeeded();
      await send("touchStart",[await point(button)]);
      await send("touchEnd");
      assert.equal(new URL(page.url()).hash,"#"+layer);
    }
  } finally {
    await client.detach();
  }
}
