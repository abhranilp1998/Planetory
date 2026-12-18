// Render each transit world in the browser and compare the same pose on CPU.
// Input checks exercise the visible viewer separately from the pixel fixture.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";
const out = resolve(process.env.RESULTS || "test-results");
const live = process.env.PAGES === "1";
const engines = process.argv.slice(2);
const {url, close} = live ? {url:"https://abhranilp1998.github.io/Planetory",close(){}} : await serve();
await mkdir(out, {recursive:true});
async function capture() {
  const {Globes} = await import("./globes.js");
  const {SoftwareGlobe} = await import("./software-globe.js");
  const {objects} = await import("./cosmic-objects.js");
  const {paintSurface} = await import("./materials.js");
  const bodies = [...objects.values()].map(n=>n.body).filter(body=>body?.letter);
  const size=256;
  const canvas = (w,h) => Object.assign(document.createElement("canvas"),{width:w,height:h});
  const layer = canvas(size,size), renderer = new Globes(layer), cpu = new SoftwareGlobe();
  const frame = canvas(size,size), c=frame.getContext("2d",{willReadFrequently:true});
  const sheet = canvas(10*140,8*158).getContext("2d");
  const selected=["trappist-1-h","trappist-1-e","kepler-186-d","kepler-32-c","hd-110067-b","kepler-90-h"];
  const compare = canvas(selected.length*size,size*2).getContext("2d");
  for (const ctx of [sheet,compare]) {
    ctx.fillStyle="#060912";
    ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.fillStyle="#fcead4";
    ctx.font="13px sans-serif";
  }
  function render(body, software, r, yaw) {
    c.clearRect(0,0,size,size);
    const pose=[128,128,r,yaw,.22,1,-.13];
    if(software) cpu.draw(c,body,pose,[renderer.images.get(body.id).image]);
    else {
      renderer.start(size,size,1);
      if (renderer.render(c,body,...pose,true)!=="ready") throw Error(body.id+" not ready");
      if (renderer.gl) c.drawImage(layer,0,0);
    }
    return c.getImageData(0,0,size,size).data;
  }
  function diff(a,b,shift=0) {
    let sum=0;
    for (let i=shift;i<a.length;i++) if (i%4!==3) sum+=Math.abs(a[i]-b[i-shift]);
    return +(sum/(.75*(a.length-shift))).toFixed(3);
  }
  const reports=[];
  const raw = new Uint8ClampedArray(512*256*4);
  for (const [i,body] of bodies.entries()) {
    const start=performance.now();
    paintSurface(body,raw);
    const paintMs=+(performance.now()-start).toFixed(2);
    const disk=render(body,false,119,0);
    const x=(i%10)*140,y=Math.floor(i/10)*158;
    sheet.drawImage(frame,x,y,140,140);
    sheet.fillText(body.id,x+6,y+146);
    const slot=selected.indexOf(body.id);
    if(slot>=0) compare.drawImage(frame,size*slot,0);
    const turned=render(body,false,119,.78);
    const close=render(body,false,812,.47);
    if(slot>=0) compare.drawImage(frame,size*slot,size);
    const other=render(body,true,812,.47);
    reports.push({id:body.id,paintMs,turn:diff(disk,turned),drift:diff(close,other),gradient:diff(close,close,4)});
  }
  const images=[sheet,compare].map(ctx=>ctx.canvas.toDataURL("image/jpeg",.94).split(",")[1]);
  return {reports,images};
}
try {
  for(const engine of engines.length ? engines : ["chrome"]) {
    const cpu=process.env.CPU==="1";
    const browser=await launch(engine,cpu);
    try {
      const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:"reduce"});
      const errors=await configure(page,engine,cpu,url);
      await page.goto(url+(live ? "/" : "/test.html"),{timeout:60000});
      const backend=await probe(page);
      assert.equal(backend==="no WebGL",cpu,"unexpected WebGL configuration");
      const prefix=resolve(out,engine+(cpu?"-cpu":""));
      const {reports,images}=await page.evaluate(capture);
      for(const [i,img] of images.entries()) await writeFile(prefix+"-"+i+".jpg",Buffer.from(img,"base64"));
      await writeFile(prefix+".json",JSON.stringify(reports,null,2));
      const paint=reports.map(r=>r.paintMs).sort((a,b)=>a-b);
      console.log(engine,backend,"74 maps ms median/p95/max",paint[37],paint[70],paint.at(-1),
        "max renderer difference",Math.max(...reports.map(r=>r.drift)));
      assert.equal(reports.length,74);
      for(const row of reports) {
        assert.ok(row.turn>1,row.id+" failed to turn");
        assert.ok(row.drift<3,row.id+" changed between renderers");
      }
      await page.goto(url+"/cosmos.html#kepler-32-c",{timeout:60000});
      const target = page.locator("#focus-object");
      await target.waitFor();
      await page.waitForFunction(()=>!document.querySelector(".model-notice:not([hidden]),#sky-stage.flying"));
      const box=await target.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
      const crop = async () => PNG.sync.read(await page.screenshot({
        clip:{x:Math.round(x)-48,y:Math.round(y)-48,width:96,height:96},
      })).data;
      const home = await crop();
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+118,y-24,{steps:10});
      await page.mouse.up();
      await page.waitForTimeout(220);
      const turned = await crop();
      const delta = home.reduce((sum,value,i)=>sum+Math.abs(value-turned[i]),0)/(96*96*3);
      console.log(engine,"drag pixel difference",delta.toFixed(2));
      assert.ok(delta>4,"Drag left the center of the disk unchanged");
      await page.mouse.wheel(0,-160);
      await page.waitForFunction(w=>document.querySelector("#focus-object").getBoundingClientRect().width>w*1.15,box.width);
      await page.screenshot({path:prefix+"-zoom.png"});
      await page.locator("#center").click();
      await page.waitForFunction(w=>Math.abs(document.querySelector("#focus-object").getBoundingClientRect().width-w)<1,box.width);
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
