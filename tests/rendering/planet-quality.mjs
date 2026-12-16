// PAGES=1 tests the public modules and PNG. Abort the first relief request
// in this browser only. Retrying must preserve Mars's base colour texture.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { configure, launch, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1";
const { url, close } = live ? { url: "https://abhranilp1998.github.io/Planetory", close() {} } : await serve();
const folder = resolve(process.env.RESULTS || "test-results");
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome");
await mkdir(folder, { recursive: true });

async function inspect() {
  const { objects } = await import("./cosmic-objects.js");
  const { Globes } = await import("./globes.js");
  const { SoftwareGlobe } = await import("./software-globe.js");
  const canvas = (width, height) => Object.assign(document.createElement("canvas"), {width, height});
  const frame = canvas(360,360), ctx = frame.getContext("2d", {willReadFrequently:true});
  const layer = canvas(360,360), renderer = new Globes(layer);
  const files = {}, seams = {}, deltas = {};
  function draw(body, radius, yaw, lat = 0, roll = 0, software = false) {
    ctx.clearRect(0,0,360,360);
    if (software) {
      new SoftwareGlobe().draw(ctx,body,[180,180,radius,yaw,lat,1,roll],[
        renderer.images.get(body.id).image,null,null,null,null,
        body.id === "mars" && renderer.images.get("mars-mola").image,2.5,
      ]);
    } else {
      renderer.start(360,360,1);
      if (renderer.render(ctx,body,180,180,radius,yaw,lat,1,roll,true) !== "ready")
        throw Error(body.id + " lost its surface");
      if (renderer.gl) ctx.drawImage(layer,0,0);
    }
    return ctx.getImageData(0,0,360,360).data;
  }
  const wait = body => Promise.all(renderer.detailAssets(body).map(a=>a.ready));
  async function prepare(id) {
    const body = objects.get(id).body;
    const { full, small, rings } = renderer.prepare(body);
    await Promise.all([full,small,rings].map(asset=>asset?.ready));
    return body;
  }
  function delta(a,b) {
    let sum = 0;
    for (let i=0;i<a.length;i++) if (i%4 !== 3) sum += Math.abs(a[i]-b[i]);
    return +(sum/(360*360*3)).toFixed(3);
  }
  const mars = await prepare("mars");
  draw(mars,100,0);
  const lazy = !renderer.images.has("mars-mola");
  const canyon = [735,-1.35,-.12,.3];
  draw(mars,...canyon);
  await wait(mars);
  const failed = renderer.detailStatus(mars);
  const before = draw(mars,...canyon);
  files["mars-base"] = frame.toDataURL();
  renderer.retry(mars,true);
  await wait(mars);
  const ready = renderer.detailStatus(mars);
  const after = draw(mars,...canyon);
  files.mars = frame.toDataURL();
  const change = delta(before,after);
  const slopes = renderer.images.get("mars-mola").image;
  if (!slopes) throw Error("No Mars relief after Retry");
  // Compare log gradient magnitudes in eight separate latitude/longitude
  // windows. Ask where the best fit lies, including shifts of up to 4 px.
  const read = image => {
    const c = canvas(2048,1024).getContext("2d");
    c.drawImage(image,0,0,2048,1024);
    return c.getImageData(0,0,2048,1024).data;
  };
  const color = read(renderer.images.get("mars").image), grid = read(slopes);
  const a = new Float32Array(2048*1024), b = new Float32Array(a.length);
  for (let i=2048;i<a.length-2048;i++) {
    a[i] = Math.log1p(Math.abs(grid[4*i]-128) + Math.abs(grid[4*i+1]-128));
    b[i] = Math.log1p(Math.abs(color[4*i-4]-color[4*i+4]) + Math.abs(color[4*i-8192]-color[4*i+8192]));
  }
  const registration = [];
  for (let y0 of [120,495]) for (let x0 of [15,520,1025,1530]) {
    let best = {score:-1};
    for (let dy=-4;dy<=4;dy++) for (let dx=-4;dx<=4;dx++) {
      let s=0,t=0,ss=0,tt=0,st=0,n=0;
      for (let y=y0;y<y0+375;y+=2) for (let x=x0;x<x0+505;x+=2) {
        const u=a[y*2048+x], v=b[(y+dy)*2048+x+dx];
        s+=u; t+=v; ss+=u*u; tt+=v*v; st+=u*v; n++;
      }
      const score = (n*st-s*t)/Math.sqrt((n*ss-s*s)*(n*tt-t*t));
      if (score>best.score) best = {dx,dy,score};
    }
    registration.push([best.dx,best.dy,+best.score.toFixed(3)]);
  }
  for (const id of ["mars","jupiter","uranus","kepler-444-f","kepler-186-c","kepler-32-c","kepler-90-h"]) {
    const body = await prepare(id);
    // Centering the seam on a fragment-quad boundary hides the mip error.
    const data = draw(body,164,Math.PI+.0061);
    let worst = 0;
    for (let x=178;x<=180;x++) {
      let total = 0;
      for (let y=50;y<300;y++) {
        const i=4*(360*y+x);
        total+=Math.abs(data[i]-data[i-4]);
      }
      worst=Math.max(worst,total/250);
    }
    seams[id] = +worst.toFixed(2);
    files[id+"-seam"] = frame.toDataURL();
    if (body.letter || id === "mars") {
      const image = draw(body,...canyon);
      files[id] = frame.toDataURL();
      const cpu = draw(body,...canyon,true);
      files[id+"-cpu"] = frame.toDataURL();
      deltas[id] = delta(image,cpu);
    }
  }
  return { files, registration, lazy, failed, ready, change, seams, deltas,
    terrain: !!renderer.maps.get("mars-mola"), grain: !!renderer.grain };
}

try {
  for (const engine of engines) {
    const cpu = engine === "firefox";
    const browser = await launch(engine,cpu);
    try {
      const page = await browser.newPage({reducedMotion:"reduce"});
      const errors = await configure(page,engine,cpu,url);
      await page.route("**/assets/textures/mars-mola.png",r=>r.abort(),{times:1});
      await page.goto(url+(live ? "/" : "/test.html"),{timeout:90000});
      const backend = await probe(page);
      const {files,...report} = await page.evaluate(inspect);
      console.log(engine,backend,report);
      for (const [name,data] of Object.entries(files))
        await writeFile(resolve(folder,"planet-"+engine+"-"+name+".png"),Buffer.from(data.split(",")[1],"base64"));
      // Follow the user-facing retry path in both model viewers. The
      // phone-size globe may be too small to request the grid until zoomed.
      for (const deep of [false,true]) {
        const id = deep ? "deep" : "explorer";
        await page.setViewportSize(deep ? {width:390,height:844} : {width:1280,height:800});
        await page.route("**/assets/textures/mars-mola.png",r=>r.abort(),{times:1});
        await page.goto(url+(deep ? "/cosmos.html#mars" : "/#/planet/mars"));
        for (let k=0;k<(deep ? 4 : 1);k++) await page.locator(deep ? "#closer" : "#zoom-in").click();
        const notice = page.locator(".model-texture-notice");
        const retry = notice.getByRole("button",{name:"Retry HD"});
        await retry.waitFor({timeout:15000});
        await page.screenshot({path:resolve(folder,"planet-"+engine+"-"+id+"-offline.png")});
        const response = page.waitForResponse(r=>r.url().includes("mars-mola.png?retry="));
        await retry.click();
        assert.ok((await response).ok());
        await page.waitForSelector('.model-texture-notice[data-state="ready"]',{state:"attached"});
        assert.ok(await notice.isHidden());
        await page.screenshot({path:resolve(folder,"planet-"+engine+"-"+id+".png")});
        if (deep) {
          await page.locator("#notes-open").click();
          const dialog = page.locator("dialog[open]");
          await dialog.locator(".oi-tabs button").filter({hasText:"Sources"}).click();
          assert.match(await dialog.innerText(),/MOLA.*interpolated.*2\.5×/s);
          assert.equal(await dialog.locator('a[href="https://doi.org/10.17189/1z1b-kv84"]').count(),1);
        }
      }
      assert.deepEqual(errors,[]);
      assert.equal(report.lazy,true);
      assert.equal(report.failed,"unavailable");
      assert.equal(report.ready,"ready");
      if (backend !== "no WebGL") assert.ok(report.terrain && report.grain);
      assert.ok(report.change > 1 && report.change < 20);
      assert.ok(report.registration.every(([x,y,r])=>Math.abs(x)<=1 && Math.abs(y)<=1 && r>.1));
      for (const [id,value] of Object.entries(report.deltas)) assert.ok(value<3,id+" CPU/GPU drift "+value);
      for (const [id,value] of Object.entries(report.seams)) assert.ok(value<9,id+" seam "+value);
    } finally { await browser.close(); }
  }
} finally { close(); }
