import test from "node:test";
import assert from "node:assert/strict";
import { Rocks, rockNote, rockSources } from "../dist/rocks.js";
import { homePose, turn } from "../dist/orientation.js";
import { asteroids } from "../dist/small-bodies.js";
import { belt } from "../dist/small-encounters.js";
const lookup = n => belt.find(b=>b.number===n);

test("a dedicated model and its belt entry have the same material, geometry and pose", async () => {
  const shared = asteroids.filter(a => lookup(a.number));
  assert.equal(shared.length,4);
  for (const asteroid of shared) {
    const pose = homePose(asteroid.id);
    // Separate caches prevent a shared key from concealing a mismatch.
    const render = async (body) => {
      const rocks = new Rocks();
      assert.equal(await rocks.prepare(body),"ready");
      return rocks.render(body, pose, 0, 384).pixels;
    };
    const direct = await render(asteroid), inspector = await render(lookup(asteroid.number));
    assert.ok(direct.every((v,k) => v === inspector[k]),asteroid.name);
  }
  const ida = lookup(243);
  assert.match(rockNote(ida),/surface detail .*illustrative/);
  assert.match(rockNote(ida),/Dactyl.*Ida alone/);
  assert.ok(rockSources(ida).some(([label,href])=>label.includes("Dactyl") && href.startsWith("https://science.nasa.gov/")));
});

test("cropping preserves the projected silhouette, lighting, shadow map and depth", async () => {
  const rocks = new Rocks();
  for (const n of [4,16,90,128,288,379]) {
    const body = lookup(n);
    const pose = turn(homePose(body.name.toLowerCase()), .18, -.12);
    assert.equal(await rocks.prepare(body),"ready");
    const size = 820;
    const full = rocks.render(body,pose,0,size);
    const {width,height,left,top} = {width:304,height:193,left:105,top:325};
    const crop = rocks.render(body,pose,0,size,{width,height,left,top});
    assert.equal(crop.pixels.length,4*width*height);
    assert.equal(crop.z.length,width*height);
    let maxDiff=0, lit=0;
    for(let i=0;i<crop.z.length;i++) {
      const j=(top+Math.floor(i/width))*size+left+i%width;
      if (crop.z[i]!==full.z[j]) assert.ok(Math.abs(crop.z[i]-full.z[j])<1e-5,body.name);
      for (let c=0;c<4;c++) maxDiff=Math.max(maxDiff,Math.abs(full.pixels[j*4+c]-crop.pixels[i*4+c]));
      lit+=crop.pixels[i*4+1]>35;
    }
    assert.ok(lit>1000 && maxDiff<=1,body.name + " " + lit + " lit, delta " + maxDiff);
  }
});

test("a deep crop reuses its storage, follows a pan and leaves the depth data intact", async () => {
  const rocks=new Rocks();
  const body=asteroids.find(a=>a.id==="bennu");
  assert.equal(await rocks.prepare(body),"ready");
  const pose=homePose(body.id);
  const crop={width:384,height:240,left:1408,top:1480};
  const draw=(options=body,size=3200,area=crop)=>rocks.render(options,pose,0,size,area);
  const first=draw(), image=first.pixels.slice(), depth=first.z.slice();
  assert.equal(draw().changed,false);
  const pan=draw(body,3200,{...crop,left:crop.left+60});
  assert.equal(pan,first);
  assert.equal(pan.changed,true);
  assert.notDeepEqual(pan.pixels,image);
  assert.ok(image.every((v,i)=> (i>>2)%384<60 || Math.abs(v-pan.pixels[i-240])<=1));
  const other=draw({...body,plain:true});
  assert.deepEqual(other.z,depth);
  assert.notDeepEqual(other.pixels,image);
  assert.deepEqual(draw().pixels,image);
  assert.equal(draw(body,3300).changed,true);
  assert.deepEqual(draw().pixels,image);
});

test("deep magnification spends its budget on visible device pixels, including HiDPI", async () => {
  const allocations=[], writes=[];
  const rocks=new Rocks(()=>({
    getContext:()=>({
      createImageData(w,h){ allocations.push([w,h]); return {data:new Uint8ClampedArray(w*h*4)}; },
      putImageData(img){ writes.push(img.data.slice()); },
    }),
  }));
  const body=lookup(2);
  assert.equal(await rocks.prepare(body),"ready");
  const ctx={
    canvas:{width:680,height:420},
    getTransform:()=>({a:2,b:0,c:0,d:2,e:0,f:0}),
    drawImage(src,x,y,w,h){
      assert.ok(x===0 && y===0);
      assert.deepEqual([src.width,src.height,w,h],[680,420,340,210]);
    },
  };
  const draw=x=>rocks.draw(ctx,body,x,105,800,homePose(body.name));
  draw(170); draw(170); draw(191); draw(170);
  assert.deepEqual(allocations,[[680,420]]);
  assert.equal(writes.length,3);
  assert.deepEqual(writes[0],writes[2]);
  assert.notDeepEqual(writes[0],writes[1]);
  assert.equal(rocks.frame.size,3200);
  assert.equal(rocks.frame.z.length,680*420);
  assert.ok(draw(2000));
  assert.equal(writes.length,3);
});

test("zero-length edges in packed belt meshes shade as a single point", async () => {
  const rocks = new Rocks();
  let checked = 0;
  for (const body of belt) {
    assert.equal(await rocks.prepare(body),"ready");
    rocks.render(body,homePose(body.name.toLowerCase()),0,64);
    const {p,faces,normal} = [...rocks.cache.values()].at(-1);
    const edges = new Set();
    for (let j = 0; j < faces.length; j++) {
      const i = faces[j], k = faces[j%3 === 2 ? j-2 : j+1];
      edges.add(i*65536+k);
      const a=i*3,b=k*3;
      if (i>=k || p[a]!==p[b] || p[a+1]!==p[b+1] || p[a+2]!==p[b+2]) continue;
      checked++;
      assert.deepEqual(normal.subarray(a,a+3),normal.subarray(b,b+3),body.name);
      assert.ok(Math.hypot(...normal.subarray(a,a+3)) > .999,body.name);
    }
    assert.equal(edges.size,faces.length,body.name+" repeats an edge");
    let boundary=0;
    for (const edge of edges)
      if (!edges.has(edge%65536*65536+Math.floor(edge/65536))) boundary++;
    // DAMIT 6048 and 6085 reproduce the archived open boundaries.
    assert.equal(boundary,[261,370].includes(body.number)?10:0,body.name);
    if (boundary) assert.match(rockNote(body),/open edges/);
  }
  assert.ok(checked>0,"expected collapsed edges in the packed sample");
});
