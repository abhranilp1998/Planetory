import assert from "node:assert/strict";

// Keep the mouse down across a simulated loss of focus. The stale release
// must not change layers. A later fresh gesture must still work.
export async function interruptions(page,url) {
  await page.goto(url+"/atmosphere.html#mesosphere");
  const globe=page.locator("#descent-canvas");
  await page.locator('[data-layer="mesosphere"][aria-current="step"]').waitFor();
  const {x,y,width,height}=await globe.boundingBox();
  const move=dy=>page.mouse.move(x+width/2,y+height/2+dy);
  for(const blur of [true,false]){
    await move(0);
    await page.mouse.down();
    await move(-70);
    if(blur) await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await page.mouse.up();
    // replaceState and the highlighted step update together on pointerup.
    // Read them from the document, before Playwright's cached URL can race
    // the same-document navigation notification.
    const expected=blur?"mesosphere":"stratosphere";
    const state=await page.evaluate(()=>[
      location.hash, document.querySelector('[data-layer][aria-current="step"]')?.dataset.layer,
    ]);
    assert.deepEqual(state,["#"+expected,expected]);
  }
  for(const deep of [true,false]){
    await page.goto(url+(deep?"/cosmos.html#earth":"/#/local/earth"));
    await page.locator("#auto-orbit").waitFor();
    await page.evaluate(async deep=>{
      const cls=deep?(await import("./cosmic-scene.js")).CosmicScene:(await import("./scene.js")).Scene;
      const method=deep?"draw":"paintFrame", original=cls.prototype[method];
      cls.prototype[method]=function(...args){
        window.gestureScene=this;
        return original.apply(this,args);
      };
    },deep);
    await page.waitForFunction(()=>window.gestureScene);
    const held=()=>page.evaluate(deep=>deep?!!gestureScene.dragging:gestureScene.pointers.size>0,deep);
    await page.mouse.move(135,280);
    await page.mouse.down();
    await page.mouse.move(207,280,{steps:3});
    assert.equal(await held(),true);
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    assert.equal(await held(),false);
    await page.mouse.up();
    await page.locator("#auto-orbit").press("Space");
    assert.equal(await page.locator("#auto-orbit").getAttribute("aria-pressed"),"true");
  }
}
