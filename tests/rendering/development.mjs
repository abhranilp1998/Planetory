import assert from "node:assert/strict";
import {launch,configure} from "./browsers.mjs";
import {interruptions} from "./interruptions.mjs";
import {serve} from "./server.mjs";
import {mkdir} from "node:fs/promises";
const {url,close}=await serve();
const out=process.env.RESULTS || "test-results";
await mkdir(out,{recursive:true});
const engines=process.argv.slice(2);
async function experiment(page,id) {
  await page.goto(url+"/cosmos.html#moon");
  await page.locator('.sky-mast [data-atlas-open="contents"]').tap();
  await page.locator(".atlas-experiments summary").tap();
  const trigger = page.locator('.atlas-experiments [data-experiment="'+id+'"]');
  await trigger.tap();
  const box=page.locator(".atlas-experiment");
  await box.locator("output").filter({hasText:/./}).waitFor();
  const canvas=box.locator("canvas");
  const caption=box.locator(".experiment-evidence");
  assert.match(await caption.innerText(),{
    shadow:/Calculated outline/,encounter:/Gravity simulation/,
    evolution:/Solar evolution model/,scattering:/Single scattering model/,tycho:/Measured elevation/,
  }[id]);
  assert.equal(await canvas.getAttribute("aria-describedby"),await caption.getAttribute("id"));
  assert.ok(await box.locator("a").last().getAttribute("href"));
  const pixels=()=>canvas.evaluate(c=>c.toDataURL());
  const first=await pixels();
  assert.ok(first.length>14000,"render contains detail");
  assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const finish=async()=>{
    await box.getByRole("button",{name:"Reset"}).tap();
    await page.waitForFunction(data=>document.querySelector(".atlas-experiment canvas").toDataURL()===data,first);
    await page.keyboard.press("Escape");
    await box.waitFor({state:"detached"});
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    await page.keyboard.press("Escape");
    await page.locator(".atlas-drawer").waitFor({state:"hidden"});
  };
  return {box,canvas,pixels,first,finish};
}
const tasks = {
  interruptions: page=>interruptions(page,url),
  async rapidInfo(page) {
    await page.goto(url+"/cosmos.html#earth");
    await page.locator("#neighbors").waitFor();
    // A second input can arrive between assigning location.hash and hashchange.
    await page.evaluate(()=>{
      document.querySelector("#neighbors").click();
      document.querySelector("#notes-open").focus();
      document.querySelector("#notes-open").click();
    });
    await page.locator("#sky-title").filter({hasText:"Moon"}).waitFor();
    await page.locator('dialog[open] [data-experiment="tycho"]').waitFor({timeout:2500});
    await page.keyboard.press("Escape");
    await page.locator("#notes-open:focus").waitFor();
    await page.goBack();
    await page.locator("#sky-title").filter({hasText:"Earth"}).waitFor();
    assert.equal(await page.locator("dialog[open]").count(),0);
  },
  async resilience(page,shot) {
    await page.addInitScript(()=>{
      for(const key of ["sessionStorage","localStorage"])
        Object.defineProperty(window,key,{configurable:true,get(){throw new DOMException("Blocked","SecurityError")}});
    });
    await page.setViewportSize({width:320,height:568});
    await page.goto(url+"/#/planet/earth");
    await page.locator('[data-atlas-open="contents"]:visible').first().tap();
    await page.locator(".atlas-places summary").tap();
    await page.getByRole("button",{name:"Save Earth"}).tap();
    await page.locator(".atlas-places [role=status]").filter({hasText:"page only"}).waitFor();
    await page.locator(".atlas-experiments summary").tap();
    await page.route("**/moon.webp",route=>route.abort());
    await page.locator('[data-experiment="tycho"]').tap();
    const box=page.locator(".atlas-experiment");
    await box.locator("p").filter({hasText:"Globe texture unavailable"}).waitFor();
    assert.equal(await box.getByRole("slider").count(),2);
    await page.keyboard.press("Escape");
    await page.goto(url+"/contents.html");
    await page.locator(".atlas-experiments summary").tap();
    await page.setViewportSize({width:844,height:390});
    await page.evaluate(()=>document.documentElement.style.fontSize="150%");
    for(const id of ["tycho","scattering","evolution","encounter","shadow"]) {
      const open=page.locator('[data-experiment="'+id+'"]');
      await open.tap();
      await box.locator("output").filter({hasText:/./}).waitFor();
      assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id);
      if(id==="evolution") await shot("landscape");
      await box.getByRole("button",{name:"Close",exact:true}).tap();
      await box.waitFor({state:"detached"});
      assert.ok(await open.evaluate(el=>el===document.activeElement));
    }
    await page.goto(url+"/atmosphere.html#mesosphere");
    await page.locator('[data-atlas-open="contents"]:visible').first().tap();
    await page.locator(".atlas-experiments summary").tap();
    await page.locator('[data-experiment="scattering"]').tap();
    await box.locator("output").filter({hasText:"Direct sunlight"}).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.locator(".atlas-drawer").waitFor({state:"hidden"});
    assert.match(page.url(),/#mesosphere$/);
  },
  async shadow(page,shot) {
    const {box,first,pixels,finish}=await experiment(page,"shadow");
    await box.getByRole("button",{name:"Zero spin"}).tap();
    await box.locator("output").filter({hasText:"10.39 GM"}).waitFor();
    assert.ok(first!==await pixels());
    await box.getByRole("button",{name:"Edge-on"}).tap();
    await box.getByText("0.998",{exact:true}).waitFor();
    await shot("edge");
    const edge=await pixels();
    await box.getByRole("button",{name:"Near pole"}).tap();
    await box.getByText("1°",{exact:true}).waitFor();
    assert.ok(edge!==await pixels());
    await finish();
  },
  async encounter(page,shot) {
    const {box,first,pixels,finish}=await experiment(page,"encounter");
    await shot("closest");
    await box.getByRole("button",{name:"After"}).tap();
    await box.locator("output").filter({hasText:"Departure"}).waitFor();
    await shot("tails");
    assert.ok(first!==await pixels());
    await box.getByRole("button",{name:"Start"}).tap();
    await box.getByRole("button",{name:"Play"}).tap();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Encounter"]').valueAsNumber>4);
    await box.getByRole("button",{name:"Pause"}).tap();
    await box.getByRole("slider",{name:"Inclination"}).press("End");
    await box.getByText("80°",{exact:true}).waitFor();
    await finish();
  },
  async evolution(page,shot) {
    const {box,first,pixels,finish}=await experiment(page,"evolution");
    await box.getByRole("button",{name:"Red giant"}).tap();
    await box.locator("output").filter({hasText:"2730×"}).waitFor();
    await shot("giant");
    assert.ok(first!==await pixels());
    await box.getByRole("slider").press("ArrowRight");
    await box.locator("output").filter({hasText:"Core helium burning"}).waitFor();
    await box.getByRole("button",{name:"Play"}).tap();
    await box.locator("output").filter({hasText:"Asymptotic giant"}).waitFor();
    await box.getByRole("button",{name:"Pause"}).tap();
    await finish();
  },
  async scattering(page,shot) {
    const {box,first,pixels,finish}=await experiment(page,"scattering");
    await shot("sky");
    await box.getByRole("button",{name:"Overhead"}).tap();
    await box.getByText("90°",{exact:true}).waitFor();
    assert.ok(first!==await pixels());
    await box.getByRole("button",{name:"Vacuum"}).tap();
    await box.locator("output").filter({hasText:"100% red, 100% green, 100% blue"}).waitFor();
    await finish();
  },
  async descent(page,shot) {
    await page.goto(url+"/cosmos.html#moon");
    await page.locator("#notes-open").tap();
    const trigger=page.getByRole("button",{name:"Explore Tycho crater"});
    await trigger.tap();
    const box=page.locator(".atlas-experiment");
    await box.locator("output").filter({hasText:"near side"}).waitFor();
    await shot("globe");
    const canvas=box.locator("canvas");
    if(page.context().browser().browserType().name()==="chromium") {
      const cdp=await page.context().newCDPSession(page);
      const r=await canvas.boundingBox();
      const touch=(type,span)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:span?[-1,1].map((d,id)=>({id,x:r.x+r.width/2+d*span,y:r.y+80})):[]});
      await touch("touchStart",12);
      await touch("touchMove",106);
      await touch("touchEnd");
      await box.locator("output").filter({hasText:"115 km"}).waitFor();
      await cdp.detach();
      await box.getByRole("button",{name:"Globe"}).tap();
    }
    await box.getByRole("button",{name:"Crater"}).tap();
    await box.locator("output").filter({hasText:"115 km"}).waitFor();
    await box.getByRole("button",{name:"Globe"}).tap();
    await box.locator("output").filter({hasText:"near side"}).waitFor();
    await box.getByRole("button",{name:"Close",exact:true}).tap();
    await box.waitFor({state:"detached"});
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    await page.emulateMedia({reducedMotion:"no-preference"});
    await trigger.tap();
    await box.getByRole("button",{name:"Crater"}).tap();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Approach"]').valueAsNumber>10);
    assert.ok(Number(await box.getByLabel("Approach",{exact:true}).inputValue())<95);
    await box.getByText("Relief",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
  },
  async tycho(page,shot) {
    const {box,canvas,first,pixels,finish}=await experiment(page,"tycho");
    await shot("relief");
    await box.getByRole("button",{name:"True scale"}).tap();
    await box.getByText("1×",{exact:true}).waitFor();
    assert.ok(first!==await pixels());
    const r=await canvas.boundingBox();
    await page.mouse.move(r.x+40,r.y+60);
    await page.mouse.down();
    await page.mouse.move(r.x+190,r.y+60,{steps:5});
    await page.mouse.up();
    await page.waitForFunction(()=>Number(document.querySelector('[aria-label="Rotation"]').value)>40);
    await finish();
  },
  async tonight(page,shot) {
    await page.clock.setFixedTime(new Date("2027-06-21T00:00Z"));
    await page.goto(url+"/cosmos.html#night-sky");
    const list=page.locator("#night-list");
    await list.tap();
    const box=page.locator(".atlas-events");
    await box.locator("summary").tap();
    await box.locator("time").first().waitFor();
    assert.match(await box.innerText(),/Sun sets/);
    assert.match(await box.innerText(),/Moon rises/);
    await shot("events");
    await page.keyboard.press("Escape");
    await page.locator("#night-next").tap();
    await page.locator("#night-place").tap();
    await page.getByRole("button",{name:"London",exact:true}).tap();
    await list.tap();
    await box.locator("summary").tap();
    await box.locator("time").first().waitFor();
    assert.match(await box.innerText(),/22 Jun/);
  },
  async saved(page,shot) {
    await page.goto(url+"/#/planet/saturn");
    const contents=page.locator('[data-atlas-open="contents"]:visible').first();
    const open=async()=>{
      await contents.tap();
      await page.locator("dialog[open] .atlas-places summary").tap();
    };
    await open();
    await page.getByRole("button",{name:"Save Saturn"}).tap();
    await page.goto(url+"/cosmos.html#earth");
    await open();
    await shot("list");
    await page.locator('.atlas-places a[href="./#/planet/saturn"]').first().tap();
    await page.waitForURL("**/#/planet/saturn");
    await open();
    await page.getByRole("button",{name:"Remove Saturn"}).tap();
    await page.getByRole("button",{name:"Clear recent visits"}).tap();
    assert.equal(await page.locator(".atlas-places a").count(),0);
    await page.evaluate(()=>localStorage.setItem("atlas.places.saved",JSON.stringify([{label:"wrong",href:"https://example.org/"}])));
    await page.goto(url+"/atmosphere.html?kolkata=memorial#surface");
    await open();
    assert.equal(await page.locator(".atlas-places a").count(),0);
    assert.equal(await page.locator(".atlas-places button").count(),0);
  },
  async sunlight(page,shot) {
    await page.goto(url+"/cosmos.html#mars");
    const trigger=page.locator('.sky-mast [data-atlas-open="contents"]');
    await page.locator("#closer").tap();
    await page.waitForTimeout(500);
    const size=await page.locator("#focus-object").boundingBox();
    await trigger.tap();
    await page.getByText("Follow sunlight",{exact:false}).first().tap();
    await page.locator("#tour-controls").waitFor();
    await page.locator("#tour-toggle").tap();
    await page.locator("#tour-toggle").tap();
    await page.locator("#tour-next").tap();
    await page.locator("#tour-prev").tap();
    assert.match(page.url(),/#sun$/);
    for(const id of ["mercury","earth","moon","saturn"]) {
      await page.locator("#tour-next").tap();
      await page.waitForURL("**#"+id);
      if(id==="moon") await shot(id);
    }
    await page.locator("#tour-stop").tap();
    await page.waitForURL("**#mars");
    await page.locator("#tour-controls").waitFor({state:"hidden"});
    await page.waitForTimeout(450);
    const restored=await page.locator("#focus-object").boundingBox();
    assert.ok(Math.abs(size.width-restored.width)<2,"restore original zoom");
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    await page.goto(url+"/cosmos.html#sun?journey=light");
    await page.locator("#tour-controls").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#tour-controls").waitFor({state:"hidden"});
    assert.match(page.url(),/#sun$/);
  },
};
try {
  for(const engine of engines.length?engines:["chrome","webkit","firefox"]) {
    const browser=await launch(engine);
    try {
      for(const [name,task] of Object.entries(tasks)) {
        if(process.env.CASE && !new RegExp(process.env.CASE).test(name)) continue;
        const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,reducedMotion:"reduce"});
        const errors=await configure(page,engine,false,url);
        page.setDefaultTimeout(12000);
        const shot=tag=>page.screenshot({path:out+"/"+engine+"-"+name+"-"+tag+".png"});
        try {
          await task(page,shot);
          assert.deepEqual(errors,[]);
          console.log(engine,name,"passed");
        } catch(e) {console.log(errors,page.url());await shot("failure");throw e;}
        finally {await page.close();}
      }
    } finally {await browser.close();}
  }
} finally {close();}
