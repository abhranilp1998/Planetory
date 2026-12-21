// Chrome touch events through the browser protocol on emulated screens.
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
const live = process.env.PAGES === "1";
const {url,close} = live? {url:"https://abhranilp1998.github.io/Planetory",close(){}}:await serve();
const out=resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const browser=await launch("chrome");
try{
  for(const [width,height] of [[360,740],[390,844],[844,390],[820,1180],[1024,768]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:2});
    const errors=await configure(page,"chrome",false,url);
    const cdp=await page.context().newCDPSession(page);
    const wait=t=>page.waitForTimeout(t);
    const shot=s=>page.screenshot({path:resolve(out,width+"-"+s+".png"),scale:"css"});
    const touch=(type,points=[])=>cdp.send("Input.dispatchTouchEvent",{
      type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y})),
    });
    async function pinch(x,y,start,end) {
      for (let i=0;i<=10;i++){
        const d=start+(end-start)*i/10;
        await touch(i?"touchMove":"touchStart",[[x-d,y],[x+d,y]]);
        await wait(18);
      }
      await touch("touchEnd");
      await wait(360);
    }
    const card=page.locator("#preview.shown.pinned");
    // A software-rendered tablet frame can stall input on a hosted runner.
    // Use the same action timeout as the rest of the Chrome touch suite.
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(live?60000:18000);
    async function inspect(label,name) {
      const start=page.url();
      const box=await label.boundingBox();
      assert.ok(box,name+" missing");
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await touch("touchStart",[[x,y]]);
      await wait(625);
      await touch("touchEnd");
      await wait(180);
      assert.equal(page.url(),start,"hold must never launch a route");
      assert.equal(await card.locator("strong").innerText(),name);
      const bounds=await card.boundingBox();
      assert.ok(bounds.x>=0 && bounds.y>=0 && bounds.x+bounds.width<=width+1 && bounds.y+bounds.height<=height+1);
    }
    try{
      for (const deep of [false,true]){
        const kind=deep?"deep":"explorer";
        await page.goto(url+(deep?"/cosmos.html#earth":"/#/local/earth"));
        const earthSelector=deep?"#focus-object":".hit[data-id=earth]";
        const earth=page.locator(earthSelector);
        await earth.waitFor();
        await wait(1800);
        const disk=await earth.boundingBox();
        const x=disk.x+disk.width/2,y=disk.y+disk.height/2;
        await pinch(x,y,15,55);
        const enlarged=await earth.boundingBox();
        assert.ok(enlarged.width>disk.width*2.75,"pinch did not follow fingers");
        assert.equal(await card.count(),0);
        await page.locator(deep?"#center":"#recenter").tap();
        await page.waitForFunction(({selector,initial})=>{
          const disk = document.querySelector(selector)?.getBoundingClientRect();
          return disk && Math.abs(disk.width-initial)<2;
        },{selector:earthSelector,initial:disk.width});
        const moon=page.locator(deep?".map-pin[data-id=moon] .pin-label":".body-tag[data-planet=moon]");
        await inspect(moon,"Moon");
        await shot(kind+"-moon");
        const collisions = await card.evaluate(el => {
          const c = el.getBoundingClientRect();
          return [...document.querySelectorAll(".hero-actions > *,#hero-copy,#sky-desc,.object-actions > *,[data-planet=moon].body-tag,.map-pin[data-id=moon] .pin-label")].filter(node => {
            const r = node.getBoundingClientRect();
            return r.width && r.height && r.left<c.right && r.right>c.left && r.top<c.bottom && r.bottom>c.top;
          }).map(node=>node.id || node.textContent);
        });
        assert.deepEqual(collisions,[],width+" "+kind+" clear pinned preview");
        await card.locator(".peek-close").tap();
        await card.waitFor({state:"hidden"});
        await inspect(moon,"Moon");
        await card.locator(".peek-follow").tap();
        await page.waitForURL("**"+(deep?"#moon":"#/local/moon"));
        await wait(1550);
        assert.equal(await card.count(),0);
        const globe=page.locator(deep?"#focus-object":".hit[data-id=moon]");
        await inspect(globe,"Moon");
        await card.locator(".peek-actions button").first().tap();
        assert.match(await page.locator("#oi-name").innerText(),/Moon/);
        await page.keyboard.press("Escape");
        await wait(400);
        await page.locator(deep?"#wider":"#zoom-out").tap();
        await page.waitForURL("**"+(deep?"#earth":"#/local/earth"));
        await wait(1500);
        console.log(width,kind,"pinch ratio",(enlarged.width/disk.width).toFixed(2),"Earth → Moon → Info → Earth");
      }
      await page.goto(url+"/#/local/titan");
      await page.locator(".hit[data-id=titan]").waitFor();
      await wait(1550);
      await shot("titan");
      if (width === 360) {
        const title=await page.locator("#hero-title").boundingBox();
        const disk=await page.locator(".hit[data-id=titan]").boundingBox();
        assert.ok(title.y >= disk.y + disk.height - 1, "Titan title crosses globe");
      }
      assert.deepEqual(errors,[]);
    }catch(e){await shot("error");console.log(width,page.url(),errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close();close()}
