// Local, fixed sky. The browser's clock zone deliberately differs from Kolkata.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";
import { objects } from "../../dist/cosmic-objects.js";
import { cities, skyClock, suggestions } from "../../dist/night-guide.js";
import { horizonDisk } from "../../dist/horizon.js";
import { observe, nightEvents } from "../../dist/observer.js";

const start = new Date("2026-12-21T19:16Z");
const {url, close} = await serve();
const engines = process.argv.slice(2);
async function clocks(page) {
  const time = page.locator("#night-time");
  const place = page.locator("#night-place");
  const events = page.locator(".atlas-events");
  const esc = () => page.keyboard.press("Escape");
  for (const [name,lat,lon,zone] of cities) {
    await place.tap();
    await page.locator(".city-choices").getByRole("button",{name,exact:true}).tap();
    const stamp = skyClock(zone);
    await time.locator("span").filter({hasText:stamp(start).local}).waitFor();
    assert.equal(await place.locator("span").textContent(),name);
    assert.equal(await time.locator("small").innerText(),stamp(start).utc);
    await page.locator("#night-list").tap();
    const sky = observe(start,lat,lon);
    const ids = section => page.locator(section+" [data-target]").evaluateAll(nodes => nodes.map(n=>n.dataset.target));
    assert.deepEqual(await ids(".night-plan"), suggestions(sky,objects).map(t=>t.id));
    assert.deepEqual(await ids(".night-all"), sky.targets.sort((a,b)=>b.altitude-a.altitude).map(p=>p.id));
    await events.locator("summary").tap();
    await events.locator("time").first().waitFor();
    const rows = await events.locator("time").evaluateAll(nodes => nodes.map(n =>
      [n.dateTime,n.firstChild.textContent,n.lastChild.textContent]));
    const expected = nightEvents(start,lat,lon);
    assert.equal(rows.length,expected.length);
    for(const [i,[iso,local,utc]] of rows.entries()) {
      const date = new Date(iso);
      assert.ok(Math.abs(date - expected[i].date)<1000);
      assert.deepEqual({local,utc},stamp(date));
    }
    if (sky.light !== "Night") {
      await events.locator("summary").tap();
      await page.locator("#night-later").tap();
      await time.filter({hasText:"20:16 UTC"}).waitFor();
      await esc();
      await page.locator("#night-now").tap();
      await time.filter({hasText:"19:16 UTC"}).waitFor();
    } else await esc();
  }
  await place.tap();
  await page.getByRole("button",{name:"Apply coordinates"}).tap();
  await time.locator("small").waitFor({state:"detached"});
  assert.match(await time.innerText(),/UTC/);
  await page.reload();
  await page.locator("#night-time small").waitFor();
  assert.match(await place.innerText(),/Kolkata/);

  // Rapid presses must stop at one day, even with an update still pending.
  for (const [step, date] of [["prev", "20 Dec"], ["next", "22 Dec"]]) {
    const button = page.locator("#night-" + step);
    await button.evaluate(el => {
      for (let i = 0; i < 30; i++) el.click();
    });
    await time.locator("small").filter({hasText: date + ", 19:16 UTC"}).waitFor();
    assert.ok(await button.isDisabled());
    await page.locator("#night-now").tap();
    await time.locator("small").filter({hasText: "21 Dec, 19:16 UTC"}).waitFor();
    assert.ok(await button.isEnabled());
  }
}

// Follow every distinct entry through its real precomputed chart and notes.
// The six views together cover the entire catalog at the fixed instant.
async function destinations(page) {
  const seen = new Set();
  for (const [name,lat,lon,zone] of cities) {
    await page.locator("#night-place").tap();
    await page.locator(".city-choices").getByRole("button",{name,exact:true}).tap();
    const ids = observe(start,lat,lon).targets.map(t=>t.id).filter(id=>!seen.has(id));
    await page.locator("#night-time span").filter({hasText:skyClock(zone)(start).local}).waitFor();
    const passed = await page.evaluate(async ({ids,cx,cy}) => {
      const $ = selector => document.querySelector(selector);
      const frame = () => new Promise(requestAnimationFrame);
      const settled = async fn => {
        for(let i=0;i<25;i++) {
          if(fn()) return true;
          await frame();
        }
        return false;
      };
      for(const id of ids) {
        const require = (ok,step) => { if (!ok) throw Error(id+" failed "+step); };
        $("#night-list").click();
        const find = $('.night-all [data-locate="'+id+'"]');
        // At 2.2 device pixels per CSS pixel, a 44px row measures 43.9986.
        require(find && find.getBoundingClientRect().height >= 44 - 0.01, "locate control");
        find.click();
        require(await settled(()=>{
          const pin = $('.map-pin.located[data-id="'+id+'"]');
          if(!pin || pin.hidden) return false;
          const r=pin.getBoundingClientRect();
          return Math.abs(r.x+r.width/2-cx)<1 && Math.abs(r.y+r.height/2-cy)<1;
        }),"chart center");
        require($("#enter-object").hash==="#"+id,"travel destination");
        const title=$("#sky-title").textContent;
        $("#notes-open").click();
        const heading=$("dialog[open] #oi-name,dialog[open] #sheet-title");
        require(heading?.textContent.includes(title),"notes "+title+" vs "+heading?.textContent);
        if($("#sky-dialog").open) $("#close-sheet").click();
        else $('.oi-dialog[open] [aria-label="Close info"]').click();
        require(await settled(()=>!$("dialog[open]")),"close");
        $("#night-list").click();
        require(document.activeElement.dataset.locate===id,"row return");
        $("#close-sheet").click();
        $("#night-clear").click();
        await frame();
      }
      return ids;
    },{ids,...horizonDisk(...await page.evaluate(() => [innerWidth, innerHeight]))});
    for (const id of passed) seen.add(id);
  }
  assert.deepEqual(seen, new Set(objects.get("night-sky").children));
}

async function journey(page) {
  const tap = selector => page.locator(selector).first().tap();
  const locate = '.night-plan [data-locate="jupiter"]';
  const change = async selector => { await tap(selector); await page.waitForTimeout(560); };
  await page.reload();
  await page.locator("#night-time small").waitFor();
  await tap("#night-list");
  await tap(locate);
  await page.locator('.map-pin.located[data-id="jupiter"]').waitFor({state:"attached"});
  await change("#closer");
  await change("#closer");
  assert.ok(await page.locator("#closer").isDisabled());
  await tap("#notes-open");
  await page.locator(".oi-dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".oi-dialog[open]").waitFor({state:"hidden"});
  // Go back as soon as the URL changes, before the view necessarily paints.
  await tap("#enter-object");
  await page.waitForURL("**#jupiter");
  await page.goBack();
  await page.waitForURL("**#night-sky");
  await page.waitForTimeout(350);
  await page.locator('.map-pin.located[data-id="jupiter"]').waitFor();
  assert.ok(await page.locator("#closer").isDisabled());

  await tap("#enter-object");
  await page.waitForURL("**#jupiter");
  await page.waitForSelector("#sky-stage:not(.night)");
  await page.goBack();
  await page.locator('.map-pin.located[data-id="jupiter"]').waitFor();
  assert.ok(await page.locator("#closer").isDisabled());
  await tap("#night-list");
  assert.ok(await page.locator(locate).evaluate(el=>el===document.activeElement));
  await page.keyboard.press("Escape");
  await tap("#night-place");
  await page.locator(".city-choices").getByRole("button",{name:"London"}).tap();
  await page.locator("#sky-kind").filter({hasText:"below horizon"}).waitFor();
  assert.equal(await page.locator(".map-pin.located").count(),0);
  assert.equal(await page.locator("#night-clear").isVisible(),false);
}

// Exercise both the resting chart and an active selection. The clock and
// credits occupy different corners in short landscape and tablet layouts.
async function layout(page) {
  await page.reload();
  await page.locator("#night-time small").waitFor();
  await page.evaluate(() => document.documentElement.style.fontSize="150%");
  for (const [width,height] of [[320,568],[568,320],[768,1024]]) {
    await page.setViewportSize({width,height});
    for (const selected of [false,true]) {
      if (selected) {
        await page.locator("#night-list").tap();
        await page.locator('.night-plan [data-locate="jupiter"]').tap();
      }
      await page.waitForTimeout(150);
      const problems=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const t=rect("#night-time"), h=rect("#sky-title");
        const errors=[];
        if(t.bottom>=h.top && t.left<h.right && h.left<t.right) errors.push("clock overlaps title");
        if(t.right>innerWidth || t.left<0 || document.documentElement.scrollWidth>innerWidth)
          errors.push("horizontal overflow");
        for(const el of document.querySelectorAll("#night-tools button, .object-actions > *")){
          const r=el.getBoundingClientRect();
          if (r.width && !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
            errors.push(el.id+" is covered");
        }
        return errors;
      });
      assert.deepEqual(problems,[],width+"×"+height+" selected="+selected);
    }
    await page.locator("#night-clear").tap();
  }
}

async function interruptions(page) {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.reload();
  await page.locator("#night-time small").waitFor();
  await page.waitForSelector("#sky-stage:not(.flying)");
  const list = page.locator("#night-list");
  await list.press("Enter");
  const row=page.locator('.night-plan [data-locate="jupiter"]');
  const animation = await row.evaluate(async el=>{
    el.click();
    const frames = new Set();
    const start=performance.now();
    do {
      await new Promise(requestAnimationFrame);
      const r=document.querySelector(".located").getBoundingClientRect();
      frames.add(Math.round(r.x+r.width/2));
    } while(performance.now()-start<700);
    return frames.size;
  });
  assert.ok(animation>3,"locating a target should ease into position");
  await page.keyboard.press("+");
  await page.waitForTimeout(120);
  await page.keyboard.press("-");
  await page.waitForTimeout(660);
  const rect = await page.locator(".map-pin.located").boundingBox();
  const {cx} = horizonDisk(...await page.evaluate(() => [innerWidth, innerHeight]));
  assert.ok(Math.abs(rect.x+rect.width/2-cx)<1.5,"interrupted zoom should keep Jupiter in focus");
  await page.keyboard.press("i");
  await page.locator("#oi-name").filter({hasText:"Jupiter"}).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".oi-dialog[open]").waitFor({state:"hidden"});
  await list.press("Enter");
  await row.focus();
  // Recompute after a missed minute while another tab was active.
  await page.clock.setFixedTime(new Date(+start+60000));
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await page.locator(".night-stamp").filter({hasText:"19:17 UTC"}).waitFor();
  assert.ok(await row.evaluate(el=>el===document.activeElement));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator(".map-pin.located").waitFor({state:"detached"});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.clock.setFixedTime(start);
}

try {
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    const browser = await launch(engine);
    try {
      const page = await browser.newPage({viewport:{width:390,height:844},
        timezoneId:"Pacific/Honolulu", hasTouch:true, reducedMotion:"reduce"});
      page.setDefaultTimeout(5500);
      const errors = await configure(page,engine,false,url);
      await page.clock.setFixedTime(start);
      await page.goto(url+"/cosmos.html#night-sky");
      await page.locator("#night-time small").waitFor();
      await clocks(page);
      console.log(engine,"six city clocks, events, suggestions, full lists, hourly limits, custom UTC and reload passed");
      await destinations(page);
      console.log(engine, "all chart targets, notes and row returns passed");
      await journey(page);
      console.log(engine, "maximum zoom, travel, Back and horizon changes passed");
      await interruptions(page);
      console.log(engine,"keyboard, interrupted zoom and minute refresh passed");
      await layout(page);
      console.log(engine, "large-text phone, short landscape and tablet controls passed");
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
