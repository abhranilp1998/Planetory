// Capture the actual stellar material at disk and inspection scales. The
// real scene uses these disks in previews, single stars and comparisons.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure, probe } from "./browsers.mjs";
import { serve } from "./server.mjs";

// Inspect the composited Deep Sky canvas. A paint call alone does not
// prove that both cones are visible or that a drag turned their axis.
async function checkPulse(page, out, name) {
  await page.evaluate(() => { location.hash = "crab-pulsar"; });
  await page.waitForFunction(() => document.querySelector("#sky-title")?.textContent === "Crab Pulsar");
  const frame = async (pose) => {
    await page.waitForTimeout(220);
    const metrics = await page.evaluate(() => {
      const sky = document.querySelector("#sky-canvas");
      const rect = document.querySelector("#focus-object").getBoundingClientRect();
      const x = rect.x + rect.width/2, y = rect.y + rect.height/2, r = rect.width/2;
      const scale = sky.width / innerWidth;
      const pixels = sky.getContext("2d").getImageData(0,0,sky.width,sky.height).data;
      function blue(deg) {
        let sum = 0;
        const a = deg*Math.PI/180;
        for (let k=0; k<17; k++) {
          const d = r * (1.35 + k*0.044);
          const i = Math.round((x+d*Math.cos(a))*scale);
          const j = Math.round((y+d*Math.sin(a))*scale);
          sum += pixels[(i+j*sky.width)*4+2];
        }
        return sum / 17;
      }
      // The two opposing cones should both be brighter than the shoulders.
      const peaks = Array.from({length:180}, (_, k) => Math.min(blue(k),blue(k+180)));
      const angle = peaks.indexOf(Math.max(...peaks));
      return {x,y,r,angle, peak:peaks[angle], flank:peaks[(angle+25)%180]};
    });
    const {x,y,r,peak,flank} = metrics;
    assert.ok(peak > flank + 55, name + " lost beam " + JSON.stringify(metrics));
    await page.screenshot({path:resolve(out,name+"-beam-"+pose+".png"),
      clip:{x:x-3*r,y:y-3*r,width:6*r,height:6*r}});
    return metrics;
  };
  const start = await frame("start");
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(start.x+215,start.y,{steps:10});
  await page.mouse.up();
  const turned = await frame("drag");
  assert.ok(Math.abs(turned.angle - start.angle) > 10, name + " beam did not turn");
  await page.locator("#center").click();
  const reset = await frame("reset");
  assert.ok(Math.abs(reset.angle - start.angle) < 4, name + " beam did not reset");
}

async function inspect({cpu, save}) {
  const { objects } = await import("./cosmic-objects.js");
  const { StellarDisc } = await import("./stellar-disc.js");
  const stars = [...objects.values()].filter(n => n.starType);
  const renderer = new StellarDisc();
  if (!!renderer.gl === cpu) throw Error("Unexpected stellar rendering backend");
  const all = [...stars, ...stars.flatMap(n =>
    n.radiusPair ? [n.radiusPair.first, n.radiusPair.second] : [])];
  const canvas = document.createElement("canvas");
  const w = canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const atlas = document.createElement("canvas");
  atlas.width = 4 * 2 * 158;
  atlas.height = 4 * 180;
  const grid = atlas.getContext("2d");
  const records = [], sheets = [], frames = [];
  const selected = ["sun","sirius-b","betelgeuse","arcturus","naos","regulus",
    "castor-aa","elnath","mintaka","trappist-1-star","crab-pulsar","rigel"];
  // Compare the same fixed view. Every patch and its limb sample use the
  // same seed, camera and clock. A close crop spans 1/8 of the diameter.
  for (let i = 0; i < all.length; i++) {
    const n = all[i];
    const x = (i % 4) * 316, y = (Math.floor(i / 4) % 4) * 180;
    if (i % 16 === 0) {
      grid.fillStyle = "#080d15";
      grid.fillRect(0, 0, atlas.width, atlas.height);
    }
    grid.fillStyle = "#f5d7a1";
    grid.font = "14px monospace";
    grid.fillText(n.id, x + 6, y + 173);
    for (const [kind, r] of [["disk", 185], ["close", 2048]]) {
      const close = kind === "close";
      ctx.clearRect(0,0,w,w);
      renderer.draw(ctx,n,256,256,r,0,0.38,0.19,0);
      const pixels = ctx.getImageData(0,0,w,w).data;
      grid.drawImage(canvas,x+(close?158:0),y,158,158);
      if (save && selected.includes(n.id))
        frames.push([n.id + "-" + kind,canvas.toDataURL().split(",")[1]]);
      let clipped = 0, white = 0, total = 0, light = 0, contrast = 0, delta = 0;
      const radius = close ? 250 : 130;
      for (let row = 256-radius; row < 256+radius; row++) {
        for (let col = 256-radius; col < 256+radius; col++) {
          if ((row-256)**2 + (col-256)**2 > radius**2) continue;
          const k = 4 * (row*w+col);
          const a = pixels[k], b = pixels[k+1], c = pixels[k+2];
          const l = 0.25*a+0.6*b+0.15*c;
          if (pixels[k+3] < 250) throw Error(n.id + " transparent gap");
          clipped += Math.max(a,b,c) === 255;
          white += Math.min(a,b,c) === 255;
          total++;
          light += l;
          contrast += l*l;
          delta += Math.abs(b - pixels[k+5]);
        }
      }
      records.push([n.id,kind,clipped/total,white/total,light/total,
        Math.sqrt(contrast/total-(light/total)**2),delta/total]);
    }
    if ((i+1) % 16 === 0 || i === all.length-1)
      sheets.push(atlas.toDataURL("image/jpeg",0.94).split(",")[1]);
  }
  return {count:stars.length,records,sheets,frames};
}

const engines = process.argv.slice(2);
const out = resolve(process.env.RESULTS || "test-results");
await mkdir(out,{recursive:true});
const {url, close} = process.env.PAGES === "1"
  ? {url:"https://abhranilp1998.github.io/Planetory",close() {}} : await serve();
try {
  for (const engine of engines.length ? engines : ["chrome"])
    for (const cpu of [false,true]) {
      const browser = await launch(engine,cpu);
      try {
        const page = await browser.newPage({reducedMotion:"reduce"});
        const errors = await configure(page,engine,cpu,url);
        await page.goto(url + "/cosmos.html#vega");
        const name = engine + (cpu ? "-cpu" : "-gl");
        console.log(name, browser.version(), await probe(page));
        await checkPulse(page,out,name);
        const {count, records, sheets, frames} = await page.evaluate(inspect,{cpu,save:process.env.CAPTURES==="1"});
        console.log(count,"catalog stars",records.length,"frames");
        for (const [i,data] of sheets.entries())
          await writeFile(resolve(out,name+"-"+i+".jpg"), Buffer.from(data,"base64"));
        for (const [id,data] of frames)
          await writeFile(resolve(out,name+"-"+id+".png"), Buffer.from(data,"base64"));
        const rows = records.map(r => r.map(x => typeof x === "number" ? x.toFixed(5) : x).join(","));
        await writeFile(resolve(out,name+"-quality.csv"),
          "id,view,clipped,white,mean,sd,greenDelta\n"+rows.join("\n")+"\n");
        assert.equal(count,123);
        assert.equal(records.length,2*(count+6));
        for (const [id,view,clipped,white,mean,sd,delta] of records) {
          const key = [name,id,view].join(" ");
          assert.ok(clipped < 0.012 && white < 0.001, key+" clipped channels");
          assert.ok(mean > 35 && mean < 244, key+" invalid exposure");
          assert.ok(sd > 2 && delta > 0.15, key+" lost local detail");
        }
        assert.deepEqual(errors,[]);
      } finally { await browser.close(); }
    }
} finally { close(); }
