// Exercise the actual browser modules. PAGES=1 downloads the published
// catalog and meshes. BASELINE=1 records the previous 900 px enlargement.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { launch, configure } from "./browsers.mjs";
import { serve } from "./server.mjs";

const live = process.env.PAGES === "1", baseline = process.env.BASELINE === "1";
const { url, close } = live ? { url: "https://abhranilp1998.github.io/Planetory", close() {} } : await serve();
const out = resolve(process.env.RESULTS || "test-results");
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome");
await mkdir(out, { recursive: true });
const escape = value => /[,"\n]/.test(value) ? '"' + value.replaceAll('"','""') + '"' : value;

// Contact sheets pair the whole silhouette with the same orientation at a
// projected diameter of 3200 px. Keep each browser round trip bounded.
async function inspect({ start, length, sample, baseline }) {
  const { Rocks, isRock } = await import("./rocks.js");
  const { homePose, turn } = await import("./orientation.js");
  const { asteroids, satellites } = await import("./small-bodies.js");
  const { belt } = await import("./small-encounters.js");
  const { damitCatalog } = await import("./damit-catalog.js");
  const { beltFits } = await import("./belt-fits.js");
  const models = [...asteroids, ...satellites.filter(isRock)];
  const catalog = [...models, ...belt.filter(b => !sample || sample.includes(b.number))];
  const bodies = catalog.slice(start, start + length);
  // Dedicated and belt screens construct separate renderers. Reusing one
  // cache here could hide a mismatch on overlapping catalog entries.
  const dedicated = new Rocks(), inspector = new Rocks();
  const canvas = (width, height) => {
    const node = document.createElement("canvas");
    Object.assign(node, { width, height });
    return node.getContext("2d", { willReadFrequently: true });
  };
  const size = 384, width = 384, height = 240, columns = 6;
  const globe = canvas(size, size), close = canvas(width, height);
  const sheet = canvas(columns * 266, Math.ceil(bodies.length / columns) * 138);
  sheet.fillStyle = "#0a1016";
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  sheet.font = "13px system-ui";
  sheet.fillStyle = "#ded6c5";
  const draw = close.drawImage.bind(close);
  let source;
  close.drawImage = (image,...args) => {
    source = [image.width, image.height];
    draw(image, ...args);
  };
  const rows = [], issues = [], shots = [];
  const hash = bytes => {
    let value = 2166136261;
    for (const byte of bytes) value = Math.imul(value ^ byte, 16777619);
    return (value >>> 0).toString(16).padStart(8, "0");
  };
  // Six outstanding fetches at most, including in the public sweep.
  for (let i = 0; i < bodies.length; i += 6) {
    const group = bodies.slice(i,i+6);
    await Promise.all(group.map(async body => {
      const rocks = body.id ? dedicated : inspector;
      if (await rocks.prepare(body) !== "ready") {
        issues.push(body.name + " required retry");
        await rocks.retry(body);
      }
    }));
    for (const body of group) {
      const rocks = body.id ? dedicated : inspector;
      const row = bodies.indexOf(body);
      const x = row % columns * 266, y = Math.floor(row / columns) * 138;
      const number = body.number, id = body.id || "belt-" + number;
      sheet.fillText((number ? number + " " : "") + body.name, x+6, y+131);
      if (rocks.status(body) !== "ready") continue;
      const pose = homePose(body.name.toLowerCase());
      const frame = rocks.render(body, pose, 0, size);
      const model = [...rocks.cache.values()].at(-1);
      const opening = frame.pixels.slice();
      const depth = frame.z.slice();
      const material = hash(opening);
      const geometry = hash(new Uint8Array(model.p.buffer));
      const {p,normal,displayFaces:faces} = model;
      let flat = 0, collapsed = 0, seams = 0;
      for (let j=0;j<faces.length;j+=3) {
        const a=faces[j]*3, b=faces[j+1]*3, c=faces[j+2]*3;
        const u=p[b]-p[a], v=p[b+1]-p[a+1], w=p[b+2]-p[a+2];
        const x=p[c]-p[a], y=p[c+1]-p[a+1], z=p[c+2]-p[a+2];
        if (v*z===w*y && w*x===u*z && u*y===v*x) flat++;
        for (let q=0;q<3;q++) {
          const i=3*faces[j+q], k=3*faces[j+(q+1)%3];
          if (i >= k || p[i]!==p[k] || p[i+1]!==p[k+1] || p[i+2]!==p[k+2]) continue;
          collapsed++;
          if (normal[i]!==normal[k] || normal[i+1]!==normal[k+1] || normal[i+2]!==normal[k+2]) seams++;
        }
      }
      let occupied = 0, border = 0, holes = 0, lit = 0;
      for (let k = 0; k < frame.z.length; k++) {
        const pos = k * 4 + 3;
        if (opening[pos]) {
          occupied++;
          if (opening[pos-2] > 36) lit++;
          if (!(k % size) || k % size === size-1 || k < size || k >= size*(size-1)) border++;
        } else if (opening[pos-4] && opening[pos+4] && opening[pos-4*size] && opening[pos+4*size]) holes++;
      }
      globe.putImageData(new ImageData(opening,size,size),0,0);
      sheet.drawImage(globe.canvas,x+2,y,112,112);
      const turned = rocks.render(body,turn(pose,.82,-.52),0,size);
      let changed = 0;
      for (let k=1; k<opening.length; k+=4) changed += Math.abs(opening[k]-turned.pixels[k]) > 8;
      const relit = rocks.render({...body, sunAngle:75},pose,0,size);
      const fixedDepth = relit.z.every((z,k) => z === depth[k]);
      let relighting = 0;
      for (let k=1; k<opening.length; k+=4) relighting += Math.abs(opening[k]-relit.pixels[k]) > 8;
      close.clearRect(0,0,width,height);
      // Antiope's center of mass lies in empty space. Aim at the left member.
      const shift = number === 90 ? .58 * 1600 : 0;
      source = null;
      rocks.draw(close,body,width/2+shift,height/2,1600,pose,0);
      sheet.drawImage(close.canvas,x+116,y+9,148,93);
      const crop = close.getImageData(0,0,width,height).data;
      let opaque = 0, green = 0, gradient = 0, high = 0, low = 255, pairs = 0;
      for (let k=1; k<crop.length; k+=4) {
        if (!crop[k+2]) continue;
        opaque++;
        green += crop[k];
        high = Math.max(high,crop[k]);
        low = Math.min(low,crop[k]);
        if ((k-1) % (width*4) && crop[k-2]) {
          gradient += Math.abs(crop[k] - crop[k-4]);
          pairs++;
        }
      }
      const fit = beltFits[number], solution = damitCatalog[number];
      const method = solution ? "DAMIT " + solution[0] : fit?.mesh ? number === 92 ? "survey" : "SPHERE"
        : fit?.components ? "binary" : fit?.amplitude ? "lightcurve " + fit.amplitude
        : fit?.axes ? fit.assumption ? "assumed ellipsoid" : "ellipsoid"
        : !number ? "JHU APL" : "PDS";
      const limit = fit?.amplitude === .12 ? "shared 0.12 mag ratio"
        : fit?.axes ? "unresolved outline" : fit?.components ? "Roche ellipsoids"
        : number === 243 ? "Ida alone"
        : solution && !solution[2].length ? "no linked study"
        : solution?.[3]?.length ? "other poles" : "illustrative texture";
      const flags = [];
      if (occupied < 1500 || lit < 500) flags.push("dim opening");
      if (border) flags.push("edge contact");
      if (holes) flags.push("isolated holes");
      if (seams) flags.push("split normals");
      if (!fixedDepth) flags.push("relighting changed depth");
      if (changed < 100 || relighting < 100) flags.push("response");
      if (opaque < 1000 || high <= low) flags.push("flat crop");
      if (green < opaque * 32) flags.push("dark crop");
      if (!source || source[0] !== width || source[1] !== height) flags.push("enlarged bitmap");
      if (flags.length && !baseline) issues.push(id + " " + flags.join("/"));
      const result = {
        id, name:body.name, number:number || "", method, limit, triangles:faces.length/3, flat, collapsed, seams,
        shapeHash:geometry, frameHash:material, occupied, lit, border, holes, changed, relit:relighting,
        cropPixels:opaque, cropMean:(green / Math.max(1,opaque)).toFixed(2),
        cropRange:high-low, cropGradient:(gradient / Math.max(1,pairs)).toFixed(3),
        buffer:source?.join("x"), flags:flags.join(" / ") || "ok",
      };
      rows.push(result);
      if (body.id || flags.includes("dark crop") || [2,16,90,92,128,288,317,379,469,482].includes(number))
        shots.push([id,close.canvas.toDataURL().split(",")[1]]);
    }
  }
  const image=sheet.canvas.toDataURL("image/webp",.72);
  const webp=image.startsWith("data:image/webp");
  return { count: catalog.length, rows, issues, shots, ext:webp?"webp":"jpg",
    sheet: (webp ? image : sheet.canvas.toDataURL("image/jpeg",.78)).split(",")[1] };
}

// A 384 px home pose misses the cracks in these reconstructions. Count only
// transparent pixels enclosed by eight opaque neighbors, excluding the limb.
async function inspectBoundaries(number) {
  const { Rocks } = await import("./rocks.js");
  const { belt } = await import("./small-encounters.js");
  const body = {...belt.find(b => b.number === number), plain:true};
  const rocks = new Rocks(), size = 1280;
  if (await rocks.prepare(body) !== "ready") throw Error(body.name+" unavailable");
  let holes = 0, frames = 0, crop;
  for (const lat of [-.9,0,.3,.6]) for (let j = 0; j < 24; j++) {
    const pose = {lat, yaw:j*Math.PI/12, roll:0};
    const {pixels} = rocks.render(body,pose,0,size);
    frames++;
    for (let y=1; y<size-1; y++) {
      for (let i=4*(y*size+1)+3; i<4*((y+1)*size-1); i+=4) {
        if (pixels[i] || !pixels[i-4] || !pixels[i+4]) continue;
        const a = i - 4*size, b = i + 4*size;
        if (pixels[a-4] && pixels[a] && pixels[a+4] &&
            pixels[b-4] && pixels[b] && pixels[b+4]) holes++;
      }
    }
    if (lat === .3 && j === (number === 261 ? 8 : 1)) {
      const x = number === 261 ? 473 : 1157, y = number === 261 ? 488 : 494;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 328;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const cut = document.createElement("canvas");
      cut.width = cut.height = 41;
      cut.getContext("2d").putImageData(new ImageData(pixels,size,size),20-x,20-y);
      ctx.drawImage(cut,0,0,328,328);
      crop = canvas.toDataURL().split(",")[1];
    }
  }
  return {frames, holes, crop};
}

try {
  for (const engine of engines) {
    const browser = await launch(engine, engine === "firefox");
    const prefix = resolve(out, "rock-quality-" + engine);
    try {
      const page = await browser.newPage({reducedMotion:"reduce"});
      const errors = await configure(page,engine,engine === "firefox",url);
      await page.goto(url+(live ? "/" : "/test.html"),{timeout:90000});
      const sample = process.env.BELT_NUMBERS?.split(",").map(Number);
      for (const n of [261,370]) {
        if (sample && !sample.includes(n)) continue;
        const {frames, holes, crop} = await page.evaluate(inspectBoundaries,n);
        await writeFile(prefix+"-seam-"+n+".png",Buffer.from(crop,"base64"));
        console.log(engine,n,frames,"poses",holes,"isolated holes");
        assert.equal(frames,96);
        if (!baseline) assert.equal(holes,0,"isolated gaps on "+n);
      }
      const records=[], issues=[];
      let total=1;
      for (let start=0; start<total; start+=60) {
        const result=await page.evaluate(inspect,{start,length:60,sample,baseline});
        records.push(...result.rows);
        issues.push(...result.issues);
        total=result.count;
        await writeFile(prefix+"-sheet-"+(1+start/60)+"."+result.ext,Buffer.from(result.sheet,"base64"));
        for (const [id,data] of result.shots)
          await writeFile(prefix+"-"+id+".png",Buffer.from(data,"base64"));
        console.log(engine, records.length, "of",total,"issues",result.issues);
      }
      const columns=Object.keys(records[0]);
      const csv=[columns.join(","),...records.map(row=>columns.map(k=>escape(String(row[k]))).join(","))];
      await writeFile(prefix+".csv",csv.join("\n")+"\n");
      assert.equal(records.length,sample ? sample.length+8 : 488);
      for(const row of records.filter(r=>!r.id.startsWith("belt-")&&r.number)) {
        const belt=records.find(r=>r.id==="belt-"+row.number);
        if (belt && !baseline) assert.equal(row.frameHash,belt.frameHash,row.name+" differs between screens");
      }
      assert.deepEqual(issues,[]);
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { close(); }
