// Compare the light reaching a black background, not unpremultiplied RGB
// in transparent pixels. Run separately from frame timing (readback stalls).
import assert from "node:assert/strict";
import { configure, launch } from "./browsers.mjs";
import { serve } from "./server.mjs";

async function compare() {
  const { Volumes } = await import("./volumes.js");
  const { gpuGalaxy } = await import("./galaxy-gl.js");
  const { volumeCamera, volumePixels } = await import("./volume-raster.js");
  const { homePose, turn } = await import("./orientation.js");
  // Android can lack parallel shader compilation. Force that path and
  // abandon it before the fence signals, then allow another attempt.
  let cancelled = false, fenceReady = false;
  if (typeof WebGL2RenderingContext !== "undefined") {
    const prototype = WebGL2RenderingContext.prototype;
    const extension = prototype.getExtension;
    try {
      prototype.getExtension = function (name) {
        return name === "KHR_parallel_shader_compile" ? null : extension.call(this,name);
      };
      cancelled = (await gpuGalaxy(()=>false)) === null;
      fenceReady = !!await gpuGalaxy();
    } finally {
      prototype.getExtension = extension;
    }
  }
  const gpu = await gpuGalaxy();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  const samples = [];
  if (gpu) {
    for (const id of ["andromeda","milky-way"]) {
      const volumes = new Volumes();
      volumes.load(id);
      volumes.galaxyGPU = gpu;
      await volumes.prepareMotion(volumes.model);
      for (const model of [volumes.motionModel, volumes.dragModel]) {
        for (const [w,h,du] of [[192,192,2],[160,256,1.05],[160,256,.61]]) {
          const dv = du*h/w;
          const area = {width:w,height:h,w:491,du,dv,u:-du/2,v:dv/2,galaxy:true};
          canvas.width = w;
          canvas.height = h;
          for (const a of [0,.8,1.6,3.1]) {
            const m = volumeCamera(id,turn(homePose(id),a,a*.23));
            const im = gpu.draw(model,m,area);
            if (!im) throw Error("GPU failed during projection");
            ctx.fillStyle = "black";
            ctx.fillRect(0,0,w,h);
            ctx.drawImage(im,0,0);
            const pixels = ctx.getImageData(0,0,w,h).data;
            const ref = volumePixels(model,m,w,new Uint8ClampedArray(w*h*4),{},area);
            let light=0, error=0;
            for (let i=0; i<pixels.length; i+=4) {
              for (let c=0; c<3; c++) {
                const value = ref[i+c]*ref[i+3]/255;
                light += value;
                error += Math.abs(value-pixels[i+c]);
              }
            }
            samples.push(error/light);
          }
        }
      }
    }
  }
  // Exercise the scene's real renderer selection and held-drag fallback.
  const v = new Volumes(), node = {id:"andromeda",category:"galaxies"};
  v.load(node.id);
  v.galaxyGPU = gpu;
  await v.prepareMotion(v.model);
  const pose = {...homePose(node.id), dragging:true};
  const draw = () => v.draw(ctx,node,100,100,240,pose);
  draw();
  const used = v.accelerated;
  if (used) {
    const gl = v.frame.getContext("webgl2");
    const ext = gl.getExtension("WEBGL_lose_context");
    if (ext) {
      ext.loseContext();
      await new Promise(r=>setTimeout(r,50));
      draw();
      if (v.accelerated || !v.frame.data) throw Error("Lost context retained");
    }
  }
  if (!used && !v.frame.data) throw Error("Missing fallback image");
  return {used, cancelled, fenceReady, count:samples.length, worst:Math.max(0,...samples)};
}

const { url, close } = await serve();
const engines = process.argv.slice(2);
try {
  for (const engine of engines.length ? engines : ["chrome","webkit","firefox"]) {
    for (const fallback of [false,true]) {
      const browser = await launch(engine,fallback);
      try {
        const page = await browser.newPage();
        const errors = await configure(page,engine,fallback,url);
        await page.goto(url+"/test.html");
        const result = await page.evaluate(compare);
        console.log(engine, {fallback,...result});
        assert.deepEqual(errors,[]);
        if (fallback) assert.equal(result.used,false);
        if (result.used) {
          assert.ok(result.cancelled);
          assert.ok(result.fenceReady);
        }
        assert.equal(result.count,result.used ? 48 : 0);
        assert.ok(result.worst < .035);
      } finally { await browser.close(); }
    }
  }
} finally { close(); }
