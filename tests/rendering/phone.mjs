// Opt-in real Android test. Only the new tab is driven. No personal URLs or locations.
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { serve } from "./server.mjs";
import { configure } from "./browsers.mjs";
import assert from "node:assert/strict";
import {phoneDrags} from "./phone-drags.mjs";
import {sleepDisplay} from "./phone-display.mjs";

const sleepAfter = process.argv.includes("--sleep");
const restHours = Number(process.argv.find(arg=>arg.startsWith("--rest-hours="))?.slice(13) ?? 0);
assert.ok(Number.isInteger(restHours) && restHours>=0 && restHours<=24 && (!restHours || sleepAfter));
const seconds = Number(process.argv.slice(2).find(arg=>!arg.startsWith("--")) ?? 1200);
assert.ok(seconds >= 0 && seconds <= 1800);
const adb = (...args) => execFileSync("adb", args, {encoding:"utf8",timeout:12000}).trim();
function device() {
  const battery = adb("shell","dumpsys","battery");
  const ram = adb("shell","dumpsys","meminfo","com.android.chrome");
  console.log(JSON.stringify({
    charging: /powered: true/.test(battery),
    level: battery.match(/level: (\d+)/)?.[1],
    temperatureTenthsC: battery.match(/temperature: (\d+)/)?.[1],
    chromePssKiB: ram.match(/TOTAL PSS:\s+(\d+)/)?.[1]
  }));
}
const {url, close} = await serve({cache:true});
const port = "tcp:"+new URL(url).port;
let forwarded, reversed, browser, page, watchdog;
const interrupt = () => {
  if (page) page.close().catch(()=>{});
};
process.once("SIGINT", interrupt);
process.once("SIGTERM", interrupt);
try {
  forwarded = adb("forward","tcp:0","localabstract:chrome_devtools_remote");
  adb("reverse","--no-rebind",port,port);
  reversed = true;
  browser = await chromium.connectOverCDP("ws://127.0.0.1:"+forwarded+"/devtools/browser",{timeout:12000});
  page = await browser.contexts()[0].newPage();
  watchdog = setTimeout(interrupt, (seconds + 150) * 1000);
  page.setDefaultTimeout(18000);
  const errors = await configure(page,"chrome",false,url);
  const cdp = await page.context().newCDPSession(page);
  async function tap(selector) {
    const button = page.locator(selector).first();
    await button.waitFor();
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    const point = {x:box.x+box.width/2,y:box.y+box.height/2};
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  }
  const start = Date.now();
  console.log("Android",adb("shell","getprop","ro.build.version.release"),browser.version());
  device();
  let i = 0;
  const routes = [
    ["/#/local/earth", "#hero-action", "#zoom-in", "#recenter"],
    ["/cosmos.html#earth", "#neighbors", "#neighbors", "#wider"],
    ["/#/planet/saturn", "#hero-action", "#zoom-in", "#zoom-out"],
    ["/cosmos.html#andromeda", "#sky-title", "#closer", "#center"],
    ["/atmosphere.html#thermosphere","#descend","#descend","#ascend"],
    ["/cosmos.html#moon", "#sky-title", "#closer", "#center"],
  ];
  do {
    const [path, ready, action, reverse] = routes[i % routes.length];
    const t = Date.now();
    await page.goto(url+path,{waitUntil:"domcontentloaded"});
    await page.locator(ready).waitFor();
    const usable = Date.now()-t;
    await page.evaluate(async()=>{
      if(document.hidden) throw Error("Test tab is no longer visible");
      window.testLock=await navigator.wakeLock.request("screen");
    });
    await page.waitForTimeout(1700);
    if (i<routes.length && path.endsWith("#andromeda") && process.argv.includes("--drags")) {
      const report=await phoneDrags(page,cdp,tap);
      console.log(JSON.stringify({path,gesture:"drag",...report}));
    }
    await tap(action);
    if(action==="#zoom-in") await page.locator("#camera-value").waitFor();
    if(action==="#neighbors") await page.waitForURL("**#moon");
    if(action==="#descend") await page.waitForURL("**#mesosphere");
    const data = await page.evaluate(duration=>new Promise(resolve=>{
      const start=performance.now();
      let last=start,frames=0,slow=0,longest=0;
      function frame(now) {
        const gap=now-last;
        if(gap>50) slow++;
        longest=Math.max(longest,gap);
        frames++;last=now;
        if(now-start<duration) requestAnimationFrame(frame);
        else resolve({screen:[innerWidth,innerHeight],frames,slow,longest:Math.round(longest),
          heap:performance.memory?.usedJSHeapSize,bytes:performance.getEntriesByType("resource").reduce((s,e)=>s+e.transferSize,0)});
      }
      requestAnimationFrame(frame);
    }),seconds>90?8000:1750);
    await tap(reverse);
    if(action==="#neighbors") await page.waitForURL("**#earth");
    if(action==="#descend") await page.waitForURL("**#thermosphere");
    await page.waitForTimeout(1300);
    console.log(JSON.stringify({i,path,usable,...data,seconds:(Date.now()-start)/1000}));
    assert.deepEqual(errors,[]);
    if(++i%6===0) device();
  } while(Date.now()-start<seconds*1000 || i<routes.length);
  device();
  console.log("Completed",i,"journeys");
} finally {
  clearTimeout(watchdog);
  await page?.close().catch(()=>{});
  await browser?.close().catch(()=>{});
  close();
  try {
    if(reversed) adb("reverse","--remove",port);
  } finally {
    try {
      if(forwarded) adb("forward","--remove","tcp:"+forwarded);
    } finally {
      if (page && sleepAfter)
        console.log("Display",await sleepDisplay(adb,restHours));
    }
  }
}
