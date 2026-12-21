// Match the source projection, optical depth and halo falloff in cropped
// frames as the view crosses individual particles and the edge of the model.
import assert from "node:assert/strict";
import test from "node:test";
import { makeVolume } from "../dist/volume-models.js";
import { galaxyIds } from "../dist/cosmic-objects.js";
import { Volumes } from "../dist/volumes.js";
import { volumeCamera, volumePixels } from "../dist/volume-raster.js";
import { homePose, turn } from "../dist/orientation.js";

test("software projection separates dust from starlight even when particles overlap", () => {
  const identity = [1,0,0, 0,1,0, 0,0,1], cache = {};
  const star = [0,0,0, 2,3,4,0];
  // A negative red component denotes dust. Ignore all of its light channels.
  const dust = [0,0,0, -1,20,20,1];
  for (const particles of [[...star,...dust], [...dust,...star], dust]) {
    const model = {data:new Float32Array(particles), density:1};
    volumePixels(model,identity,64,new Uint8ClampedArray(64*64*4),cache);
    const sums = [0,0,0,0];
    cache.grid.forEach((v,i) => { sums[i%4] += v; });
    const expected = particles === dust ? [0,0,0,1.42] : [2,3,4,1.42];
    sums.forEach((v,i) => assert.ok(Math.abs(v-expected[i]) < 1e-5, "channel "+i));
    assert.ok(cache.halo.every((v,i) => (particles !== dust && i%4 !== 3) || v === 0));
    const energy = cache.cores.reduce((sum,v) => sum+v,0);
    assert.ok(Math.abs(energy-(particles === dust ? 0 : 1.08)) < 1e-5);
  }
});

test("A cropped volume retains light and dust outside its edges, including a blurred halo", () => {
  const id="andromeda", model=makeVolume(id,4);
  const m=volumeCamera(id,turn(homePose(id),0.53,0.32));
  const size=768, width=120, height=90;
  const full=volumePixels(model,m,size,new Uint8ClampedArray(size*size*4));
  const cache={};
  for (const [x,y] of [[322,360],[273,488],[392,223],[121,571],[322,360]]) {
    const output=volumePixels(model,m,width,new Uint8ClampedArray(width*height*4),cache,{
      height, u:2*x/size-1, v:1-2*y/size, du:2*width/size, dv:2*height/size,
    });
    // Point splats touching the outermost pixel can straddle the crop.
    for (let j=1; j<height-1; j++) {
      const start=((y+j)*size+x+1)*4;
      assert.deepEqual(output.subarray((j*width+1)*4,((j+1)*width-1)*4),
        full.subarray(start,start+(width-2)*4), "crop "+x+","+y+" row "+j);
    }
  }
});

test("Output and density buffers resize independently during dolly and pan", () => {
  const model=makeVolume("whirlpool",14), m=volumeCamera("whirlpool"), cache={};
  const paint=(height,du)=>volumePixels(model,m,120,
    new Uint8ClampedArray(120*height*4),cache,{height,du,dv:du*height/120,u:-0.2,v:0.2});
  const opening=paint(90,0.4), cores=cache.cores;
  paint(90,0.2);
  assert.equal(cache.cores,cores);
  const {grid,halo}=cache;
  paint(72,0.2);
  assert.equal(cache.grid,grid);
  assert.equal(cache.halo,halo);
  assert.notEqual(cache.cores,cores);
  assert.deepEqual(paint(90,0.4),opening);
});

test("Close galaxy views increase local contrast without washing out the field", () => {
  const n=420;
  const stats=(frame)=>{
    let gradient=0, sum=0, previous=0;
    for (let i=0;i<frame.length;i+=4) {
      const green=frame[i+1]*frame[i+3]/255;
      if (i%(n*4)) gradient+=Math.abs(green-previous);
      sum+=green;
      previous=green;
    }
    return {gradient:gradient/(n*n), mean:sum/(n*n)};
  };
  for (const id of galaxyIds) {
    const model=makeVolume(id), cache={};
    for (const [i,du] of [2,0.25,0.15].entries()) {
      const m=volumeCamera(id,turn(homePose(id),i*0.13,i*0.23));
      const render=(galaxy)=>volumePixels(model,m,n,new Uint8ClampedArray(n*n*4),
        cache,{galaxy,u:-du/2,v:du/2,du,dv:du});
      const a=render(false), b=render(true);
      if (i===0) {
        assert.deepEqual(a,b,id+" at home");
        continue;
      }
      const before=stats(a), after=stats(b);
      assert.ok(after.gradient>before.gradient,id+" contrast");
      assert.ok(Math.abs(after.mean-before.mean)<1,id+" brightness");
    }
  }
});

test("a new drag cancels fine detail before it can replace the moving image", async () => {
  const v = new Volumes();
  const node = {id:"andromeda",category:"galaxies"};
  const ctx = {drawImage(){}};
  const frames = [];
  v.layer = {};
  v.paint = {
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:image=>frames.push(image),
  };
  v.glints = () => {};
  let pose = homePose(node.id);
  const draw = () => v.draw(ctx,node,420,420,840,pose);
  draw();
  const opening = v.frame;
  v.moved = -Infinity;
  draw();
  const interrupted = v.detail;
  assert.ok(interrupted);
  assert.equal(v.frame,opening);
  pose = turn(pose,0.3,0.12);
  draw();
  assert.equal(v.detail,null);
  v.moved = -Infinity;
  draw();
  const next = v.detail;
  assert.notEqual(next,interrupted);
  const until=performance.now()+5000;
  while(!next.image && performance.now()<until)
    await new Promise(resolve=>setTimeout(resolve,5));
  assert.ok(next.image);
  assert.equal(interrupted.image,undefined);
  assert.equal(frames.length,2);
  draw();
  assert.equal(frames.length,3);
  assert.equal(v.frame,next.image);
  assert.ok(v.frame.width>opening.width);
  const w=v.frame.width;
  assert.deepEqual(v.frame.data,volumePixels(v.model,volumeCamera(node.id,pose),w,
    new Uint8ClampedArray(w*w*4),{},{galaxy:true,w:840}));
  draw();
  assert.equal(frames.length,3);
});

test("compact motion preserves bright points, dust, light and landmark positions", async () => {
  for (const id of ["andromeda","milky-way","whirlpool"]) {
    const v=new Volumes();
    v.load(id);
    const full=v.model;
    await v.prepareMotion(full);
    const compact=v.motionModel;
    assert.equal(compact.anchors,full.anchors);
    assert.ok(compact.data.length<full.data.length*.65);
    function measure(model) {
      const glints=[], totals=[0,0,0,0], a=model.data;
      for (let i=0;i<a.length;i+=7) {
        if (a[i+6]>0) glints.push(...a.subarray(i,i+7));
        if (a[i+3]<0) totals[3]-=a[i+3];
        else for (let c=0;c<3;c++) totals[c]+=a[i+3+c];
      }
      return {glints,totals};
    }
    const before=measure(full), after=measure(compact);
    assert.deepEqual(after.glints,before.glints);
    before.totals.forEach((total,i)=>assert.ok(Math.abs(after.totals[i]-total)<total*.00001));
    for(const angle of [0,.82,1.8]){
      const m=volumeCamera(id,turn(homePose(id),angle,angle*.38));
      const draw=model=>volumePixels(model,m,256,new Uint8ClampedArray(256*256*4));
      const a=draw(full), b=draw(compact);
      let difference=0, light=0;
      for(let k=0;k<a.length;k+=4){
        difference+=Math.abs(a[k+1]*a[k+3]-b[k+1]*b[k+3]);
        light+=a[k+1]*a[k+3];
      }
      assert.ok(difference/light<.06,id+" change in projected light "+difference/light);
    }
  }
});

test("leaving a galaxy while preparing motion cannot install the old model", async () => {
  const v=new Volumes();
  v.load("andromeda");
  const pending=v.prepareMotion(v.model);
  v.load("milky-way");
  await pending;
  assert.equal(v.motionModel,null);
  assert.equal(v.preparing,false);
});

test("the moving Andromeda core has no coherent horizontal bands", async () => {
  const v = new Volumes();
  v.load("andromeda");
  await v.prepareMotion(v.model);
  const width = 224, height = 352, du = 1.05, dv = du * height / width;
  const crop = {height,du,dv,u:-du/2,v:dv/2,w:491,galaxy:true};
  for (const angle of [0,0.6,1.4,2.8]) {
    const m = volumeCamera(v.id,turn(homePose(v.id),angle,0));
    const draw = model => volumePixels(model,m,width,
      new Uint8ClampedArray(width*height*4),{},crop);
    const full = draw(v.model), moving = draw(v.motionModel);
    // Subtract the reference before averaging across a row so naturally
    // occurring dust lanes and the galaxy's brightness gradient cancel.
    const rows = [];
    let totalError = 0;
    for (let y=height/2-17; y<height/2+17; y++) {
      let row = 0;
      for (let x=width/2-20; x<width/2+20; x++) {
        const k = (width*y+x)*4;
        const residual = moving[k+1]*moving[k+3] - full[k+1]*full[k+3];
        row += residual;
        totalError += Math.abs(residual);
      }
      rows.push(row / (255*40));
    }
    const error = rows.slice(1).reduce((sum,r,i)=>sum+Math.abs(r-rows[i]),0);
    assert.ok(error/(rows.length-1)<2, "banding at angle "+angle);
    // Row means can hide diagonal patterns. Bound pixel error as well.
    assert.ok(totalError/(255*40*rows.length)<3, "core residual at "+angle);
  }
});

test("a touch can cancel queued galaxy work before the next background slice", async t => {
  const original=Object.getOwnPropertyDescriptor(globalThis,"scheduler");
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,"scheduler",original);
    else delete globalThis.scheduler;
  });
  const tasks=[];
  Object.defineProperty(globalThis,"scheduler",{configurable:true,value:{
    postTask(fn,{priority}) {
      assert.equal(priority,"background");
      return new Promise(resolve=>tasks.push(()=>resolve(fn())));
    },
    yield(){assert.fail("a boosted continuation can starve input on Android")},
  }});
  const v=new Volumes();
  v.load("andromeda");
  v.paint={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})};
  let time=0;
  t.mock.method(performance,"now",()=>time+=5);
  const job=v.detail={};
  const pending=v.refine(job,volumeCamera(v.id),{width:512,height:512,galaxy:true});
  assert.equal(tasks.length,1);
  v.cancelDetail();
  tasks.shift()();
  await pending;
  assert.equal(tasks.length,0);
  assert.equal(job.image,undefined);
});

test("a slow galaxy uses stable drag detail, skips the release raster and settles at full resolution", async () => {
  const v=new Volumes(), id="andromeda", node={id,category:"galaxies"};
  const frames=[];
  v.layer={};
  v.paint={
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:image=>frames.push(image),
  };
  v.glints=()=>{};
  v.load(id);
  v.motionBudget=65536;
  await v.prepareMotion(v.model);
  assert.ok(v.dragModel.data.length<v.motionModel.data.length*.65);
  assert.equal(v.dragModel.anchors,v.model.anchors);
  const draw=pose=>v.draw({drawImage(){}},node,360,360,720,pose);
  let pose={...homePose(id),autoOrbit:true};
  draw(pose);
  const orbit=v.frame;
  pose={...turn(pose,.2,0),dragging:true};
  draw(pose);
  const drag=v.frame;
  assert.ok(drag.width<orbit.width);
  pose={...turn(pose,.15,0),dragging:true};
  draw(pose);
  assert.equal(v.frame,drag);
  const moved=v.moved;
  v.moved=-Infinity;
  draw(pose);
  assert.ok(!v.detail);
  assert.equal(v.frame,drag);
  v.moved=moved;
  pose.dragging=false;
  draw(pose);
  assert.equal(frames.length,3);
  v.moved=-Infinity;
  draw(pose);
  const job=v.detail;
  assert.ok(job);
  const until=performance.now()+5000;
  while(!job.image && performance.now()<until)await new Promise(resolve=>setTimeout(resolve,5));
  draw(pose);
  assert.equal(v.compact,false);
  assert.equal(v.frame.width,736);
  assert.deepEqual(v.frame.data,volumePixels(v.model,volumeCamera(id,pose),736,
    new Uint8ClampedArray(736*736*4),{},{galaxy:true,w:720}));
  draw({...turn(pose,.2,0),autoOrbit:true});
  assert.equal(v.frame.width,orbit.width);
  v.load("milky-way");
  assert.equal(v.dragModel,null);
  assert.equal(v.steering,false);
});

test("drag views preserve galaxy brightness and avoid stripes through the zoomed core", async () => {
  for(const id of ["andromeda","milky-way"]){
    const v=new Volumes();
    v.load(id);
    await v.prepareMotion(v.model);
    const stars=model=>{
      const result=[], a=model.data;
      for(let i=0;i<a.length;i+=7) if(a[i+6]>0)result.push(...a.subarray(i,i+7));
      return result;
    };
    assert.deepEqual(stars(v.dragModel),stars(v.model));
    for(const [w,h,du] of [[192,192,2],[160,256,1.05],[160,256,.61]]){
      const dv=h*du/w;
      for(const j of [0,1,4,8,11,12,15]){
        const m=volumeCamera(id,turn(homePose(id),j*.4,j*.12));
        const draw=model=>volumePixels(model,m,w,new Uint8ClampedArray(w*h*4),{},
          {height:h,u:-du/2,v:dv/2,du,dv,w:491,galaxy:true});
        const a=draw(v.model), b=draw(v.dragModel);
        let total=0, residual=0, variation=0, last;
        for(let y=0;y<h;y++){
          let row=0;
          for(let x=0;x<w;x++){
            const k=(y*w+x)*4, light=a[k+1]*a[k+3]/255;
            const delta=b[k+1]*b[k+3]/255-light;
            total+=light;
            residual+=delta;
            if(Math.abs(x-w/2)<20) row+=delta/39;
          }
          if(Math.abs(y-h/2)<17){
            if(last!==undefined)variation+=Math.abs(row-last);
            last=row;
          }
        }
        assert.ok(Math.abs(residual)/total<.015,id+" brightness at "+du);
        assert.ok(variation/32<(du===1.05?4:2),id+" core at "+du);
      }
    }
  }
});

test("a lost galaxy context redraws the held pose in software and never reuses a stale canvas", async () => {
  const id = "andromeda", node = {id,category:"galaxies"};
  const v = new Volumes(), images = [];
  v.load(id);
  v.layer = {};
  v.paint = {
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:()=>{},
  };
  v.glints = () => {};
  await v.prepareMotion(v.model);
  const mock = {
    lost:false,
    draw(model,camera,{width,height}) {
      assert.ok(model === v.motionModel || model === v.dragModel);
      return this.lost ? null : {width,height};
    },
  };
  v.galaxyGPU = mock;
  const ctx = {drawImage:image=>images.push(image)};
  const pose = {...homePose(id),dragging:true};
  const paint = () => v.draw(ctx,node,100,100,200,pose);
  paint();
  assert.equal(v.accelerated,true);
  const texture = v.frame;
  paint();
  assert.deepEqual(images,[texture,texture]);
  mock.lost = true;
  paint();
  assert.equal(v.accelerated,false);
  assert.equal(v.galaxyGPU,null);
  assert.equal(images.at(-1),v.layer);
  assert.ok(v.frame.data.some(value=>value>0));

  // A second galaxy can request the same size as the previous preview.
  // Its CPU raster must receive ImageData even when the last frame was GL.
  mock.lost = false;
  v.galaxyGPU = mock;
  Object.assign(pose,turn(pose,.1,.1));
  paint();
  assert.ok(v.accelerated);
  v.draw(ctx,{id:"milky-way",category:"galaxies"},100,100,200,pose);
  assert.equal(v.accelerated,false);
  assert.ok(v.frame.data.some(value=>value>0));
});

test("resuming from full detail retains one GPU particle set and texture size", async () => {
  const id="andromeda", node={id,category:"galaxies"};
  const v=new Volumes(), draws=[];
  v.load(id);
  v.layer={};
  v.paint={
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData() {},
  };
  v.glints=()=>{};
  await v.prepareMotion(v.model);
  const canvas={};
  v.galaxyGPU={draw(model,m,{width,height}){
    draws.push({model,width,height});
    return Object.assign(canvas,{width,height});
  }};
  const render=pose=>v.draw({drawImage(){}},node,220,220,440,pose);
  const home=homePose(id);
  render({...home,autoOrbit:true});
  const a={...turn(home,.1,.2),dragging:true};
  render(a);
  a.dragging=false;
  v.moved=-Infinity;
  render(a);
  const end=performance.now()+5000;
  while(!v.detail.image && performance.now()<end)
    await new Promise(r=>setTimeout(r,5));
  render(a);
  assert.equal(v.accelerated,false);
  assert.ok(v.frame.data);
  render({...turn(a,.2,.1),dragging:true});
  assert.equal(v.accelerated,true);
  assert.equal(draws.length,3);
  for(const draw of draws) {
    assert.equal(draw.model,v.motionModel);
    assert.equal(draw.width,draws[0].width);
    assert.equal(draw.height,draws[0].height);
  }
});

test("a software drag reuses scratch data after an orbit and releases it on navigation", async () => {
  const v=new Volumes(), id="andromeda", node={id,category:"galaxies"};
  v.load(id);
  await v.prepareMotion(v.model);
  v.galaxyGPU=null;
  v.layer={};
  v.paint={
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData() {},
  };
  v.glints=()=>{};
  const paint=pose=>v.draw({drawImage(){}},node,250,250,500,pose);
  const home=homePose(id);
  paint({...home,dragging:true});
  const frame=v.frame, grid=v.dragCache.grid;
  const before=frame.data.slice();
  paint({...turn(home,.2,.1),autoOrbit:true});
  assert.notEqual(v.frame,frame);
  paint({...turn(home,.8,.2),dragging:true});
  assert.equal(v.frame,frame);
  assert.equal(v.dragCache.grid,grid);
  assert.notDeepEqual(frame.data,before);
  v.load("milky-way");
  assert.equal(v.dragFrame,null);
  assert.equal(v.dragCache.grid,undefined);
});
