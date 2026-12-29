// End-to-end planner, independent of the host's date, zone, and geolocation.
import assert from "node:assert/strict";
import {checkView} from "./align-view.mjs";
import {mkdir} from "node:fs/promises";
import {launch,configure} from "./browsers.mjs";
import {serve} from "./server.mjs";

const {url,close}=await serve({prefix:"/Planetory"});
const engines=process.argv.slice(2);
const out=process.env.RESULTS || "test-results";
await mkdir(out,{recursive:true});
try {
  for(const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser=await launch(engine);
    try {
      const page=await browser.newPage({
        viewport:{width:1440,height:950},timezoneId:"America/New_York",reducedMotion:"reduce",hasTouch:true,
      });
      page.setDefaultTimeout(12000);
      const errors=await configure(page,engine,false,url);
      const stage = page.locator("#planner");
      const ready = async () => {
        await page.locator("#event").waitFor();
        await page.locator("#windows h3").filter({hasText:/· \d+/}).waitFor();
        await page.locator("#results").filter({hasNotText:"Checking…"}).waitFor();
        await page.evaluate(()=>document.fonts.ready);
      };
      const shot = async (name) => {
        await page.evaluate(()=>scrollTo(0,0));
        await page.waitForTimeout(180);
        await page.screenshot({path:out+"/"+engine+"-"+name+".png",fullPage:true});
      };
      const fits = async (width,height)=>{
        await page.setViewportSize({width,height});
        await page.waitForTimeout(60);
        const overflow=await page.evaluate(()=>[...document.querySelectorAll("body, #planner, .browser, #event, .intro, #grid, .guide, dialog[open], .mast, .main-nav")].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.tagName,n.id,n.className,n.scrollWidth,n.clientWidth]));
        assert.deepEqual(overflow,[],engine+" overflow at "+width+" "+JSON.stringify(overflow));
      };
      const tap = s=>page.locator(s).tap();
      const setClock=t=>page.clock.setFixedTime(new Date(t));
      await setClock("2026-12-30T12:00:00Z");
      await page.goto(url+"/");
      await page.locator("#atlas-startup").waitFor({state:"detached"});
      for(const width of [320,360,390,480,550,650,760,768,900,980,1024,1140,1280,1440]) {
        await fits(width,900);
        const link=page.locator(".main-nav a[href='./aligns.html']");
        const box=await link.boundingBox();
        assert.ok(box.width>15 && box.x>=0 && box.x+box.width<=width+1,engine+" nav "+width);
      }
      await page.locator(".main-nav a[href='./aligns.html']").press("Enter");
      await page.waitForURL(url+"/aligns.html");
      await ready();
      assert.match(await page.locator("#title").innerText(),/Moon & Spica/);
      await page.locator(".atlas-skip").press("Enter");
      assert.ok(await stage.evaluate(el=>el===document.activeElement));
      await page.evaluate(()=>scrollTo(0,0));
      await shot("aligns-desktop");
      await checkView(page,engine);
      const timer=await page.locator("#timer").textContent();
      await setClock("2026-12-30T12:00:05Z");
      await page.waitForFunction(timer=>document.querySelector("#timer").textContent!==timer,timer);
      const before=await page.locator("#moment").textContent();
      await page.locator("#slider").press("Home");
      assert.notEqual(await page.locator("#moment").textContent(),before);
      await page.locator("#slider").press("End");
      assert.equal(await page.locator("#times button").last().getAttribute("aria-pressed"),"true");
      await tap("#calendar");
      await ready();
      await page.locator("#grid button[aria-label^='2027-01-24']").tap();
      await page.locator("#results button").filter({hasText:"Moon & Jupiter"}).tap();
      await fits(820,1180);
      await shot("aligns-tablet");
      for (const width of [320,360,390,430,568,768]) await fits(width,844);
      await fits(390,844);
      await tap("#timeline");
      await ready();
      await tap("#find");
      for (const name of ["Moon","Jupiter"]) await page.locator("#bodies").getByRole("button",{name,exact:true}).tap();
      await tap("#next");
      await ready();
      assert.equal(await page.locator("#results button").count(),1);
      assert.match(await page.locator("#moment").innerText(),/24 Jan 2027/);
      await shot("aligns-phone");
      await page.locator("#facts button").first().tap();
      const t=Number(await page.locator("#facts button").first().getAttribute("data-instant"));
      await tap("#preview");
      await page.waitForURL(url+"/cosmos.html#night-sky");
      await page.locator(".map-pin.located[data-id=moon]").waitFor();
      await page.locator(".night-companion[data-id=jupiter]").waitFor();
      assert.equal(await page.locator("#night-time").getAttribute("datetime"),new Date(t).toISOString());
      await shot("aligns-night");
      await tap("#night-aligns");
      await ready();
      assert.equal(await page.locator("#calendar").getAttribute("aria-pressed"),"true");
      assert.match(await page.locator("#title").textContent(),/Moon & Jupiter/);
      await tap("#timeline");
      await ready();
      await tap("#place");
      await page.locator("#cities").getByRole("button",{name:"Tokyo"}).tap();
      await ready();
      assert.match(await page.locator("#where").textContent(),/Tokyo/);
      await tap("#place");
      await page.locator("#lat").fill("-91");
      await tap("#coordinates button");
      assert.match(await page.locator("#location-status").innerText(),/90/);
      await page.locator("#lat").fill("-33");
      await tap("#coordinates button");
      await ready();
      assert.match(await page.locator("#where").textContent(),/UTC/);
      assert.equal(page.url(),url+"/aligns.html");
      await fits(1366,900);
      await page.locator("#kind").selectOption("group");
      await ready();
      assert.match(await page.locator("#family").textContent(),/group/);
      await shot("aligns-group");
      await page.locator("#kind").selectOption("axis");
      await ready();
      await tap("#observable");
      await ready();
      assert.match(await page.locator("#family").textContent(),/Spatial/);
      assert.ok(await page.locator(".window-list button").count()>1);
      await page.locator(".window-list button").nth(1).tap();
      assert.match(await page.locator("#directions").textContent(),/In viewing window/);
      await shot("aligns-spatial");
      await tap("#observable");
      await page.locator("#kind").selectOption("");
      await page.locator("#period").selectOption("Past");
      await ready();
      assert.match(await page.locator("#timer").textContent(),/ago/);
      await setClock("2027-01-23T23:22:00Z");
      await page.locator("#period").selectOption("Ongoing");
      await ready();
      assert.match(await page.locator("#results").innerText(),/Ongoing/);
      await page.locator("#kind").selectOption("pair");
      await page.locator("#notice").filter({hasText:/No matches/}).waitFor();
      await tap("#find");
      for (const n of ["Venus","Jupiter"]) await page.locator("#bodies").getByRole("button",{name:n,exact:true}).tap();
      await tap("#next");
      await ready();
      assert.match(await page.locator("#title").textContent(),/Venus & Jupiter/);
      await tap("#reset");
      await ready();
      await page.keyboard.press("/");
      await page.locator(".atlas-quick input").first().fill("Aligns");
      await page.locator(".atlas-quick a[href='./aligns.html']").first().waitFor();
      await page.keyboard.press("Escape");
      assert.deepEqual(errors,[]);
      console.log(engine,"Aligns navigation, dates, filters, windows, body search, preview and layout passed");
    } finally {await browser.close();}
  }
} finally {close();}
