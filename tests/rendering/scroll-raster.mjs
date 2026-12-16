// Compare a settled software zoom with an independent, uncached projection.
// Input images are the packaged maps. No network providers are required.
import assert from "node:assert/strict";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const {url, close} = await serve();
const engines = process.argv.slice(2);

async function compare() {
  const { SoftwareGlobe } = await import("./software-globe.js");
  const { objects } = await import("./cosmic-objects.js");
  const { homePose } = await import("./orientation.js");
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 580;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  const map = async name => {
    const image = new Image();
    image.src = "./assets/textures/"+name+".webp";
    await image.decode();
    return image;
  };
  const rows = [];
  for (const [id,r] of [["earth",193],["saturn",84]]) {
    const source = objects.get(id).body;
    const maps = await Promise.all(id === "earth"
      ? [map(id),map("earth-clouds"),map("earth-night")]
      : [map(id),null,null,map("saturn-ring")]);
    const pose = homePose(id);
    const render = (globe, radius, angle=pose.yaw, inMotion=false) => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if (!globe.draw(ctx,source,[300,290,radius,angle,pose.lat,1,pose.roll],maps,false,inMotion))
        throw Error(id+" failed");
      return globe.canvas.width;
    };
    const pixels = () => ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const globe = new SoftwareGlobe();
    const base = render(globe,r);
    const zoom = render(globe,r*1.22);
    const moving = pixels();
    const rotation = render(globe,r*1.22,pose.yaw+0.6,true);
    const rotated = pixels();
    await new Promise(resolve=>setTimeout(resolve,180));
    const settled = render(globe,r*1.22);
    const before = pixels();
    const fresh = render(new SoftwareGlobe(),r*1.22);
    const after = pixels();
    let changed = 0, drift = 0;
    for (let i=0;i<before.length;i++){
      changed += Math.abs(moving[i]-rotated[i]);
      drift += Math.abs(before[i]-after[i]);
    }
    rows.push({id,base,zoom,rotation,settled,fresh,changed,drift});
  }
  return rows;
}
try {
  for(const engine of engines.length ? engines : ["chrome","webkit","firefox"]){
    const browser=await launch(engine,true);
    try {
      const page=await browser.newPage();
      const errors=await configure(page,engine,true,url);
      await page.goto(url+"/test.html");
      const rows=await page.evaluate(compare);
      console.log(engine, JSON.stringify(rows));
      for(const row of rows) {
        assert.equal(row.base,row.zoom,row.id);
        assert.ok(row.changed>100000,row.id+" did not turn");
        assert.ok(row.rotation < row.settled,row.id+" retained full raster during motion");
        assert.ok(row.settled > row.zoom,row.id+" did not refine");
        assert.equal(row.settled,row.fresh);
        assert.equal(row.drift,0,row.id+" settled image mismatch");
      }
      assert.deepEqual(errors,[]);
    } finally {await browser.close()}
  }
} finally {close()}
