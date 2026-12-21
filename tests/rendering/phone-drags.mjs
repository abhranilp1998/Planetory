import assert from "node:assert/strict";

function stats(values) {
  const sorted=values.slice().sort((a,b)=>a-b);
  if(!sorted.length)return {n:0,median:null,p95:null,max:null,over50:0};
  const at=p=>sorted[Math.floor((sorted.length-1)*p)];
  const median=(at(.5)+sorted[Math.floor(sorted.length/2)])/2;
  return {n:values.length,median,p95:at(.95),max:at(1),
    over50:values.filter(t=>t>50).length};
}

// This probe runs in the dedicated test tab. It records draw durations,
// independently of panel refresh and the time spent waiting for input.
export function summarizeDrags(drags) {
  assert.ok(drags.length && drags.every(d=>d.frames.length>0 && d.released),
    "A drag did not reach the model or lost its release");
  return {
    first:stats(drags.map(d=>d.frames[0])),
    later:stats(drags.flatMap(d=>d.frames.slice(1))),
    wait:stats(drags.map(d=>d.wait)),
  };
}

// Every group begins after an additional 650 ms at rest. Otherwise a
// handful of slow restarts can disappear among the other 35 first frames.
export function summarizeGroups(groups) {
  const all=groups.flatMap(group=>group.rows);
  const first=groups.map(group=>group.rows[0]);
  const remaining=groups.flatMap(group=>group.rows.slice(1));
  const summary=summarizeDrags(all);
  return {
    ...summary,
    afterPause:stats(first.map(d=>d.frames[0])),
    withinGroup:stats(remaining.map(d=>d.frames[0])),
    pressToDrawEnd:stats(all.map(d=>d.end)),
    gpuStarts:all.filter(d=>d.gpu).length,
  };
}

export async function phoneDrags(page,cdp,tap) {
  const button=page.locator("#auto-orbit");
  const spinning=await button.getAttribute("aria-pressed")==="true";
  await tap("#center");
  if (await button.getAttribute("aria-pressed")!=="true") await tap("#auto-orbit");
  await page.waitForTimeout(900);
  await tap("#closer");
  await tap("#closer");
  await page.waitForTimeout(1200);
  await tap("#auto-orbit");
  assert.equal(await button.getAttribute("aria-pressed"),"false");
  await page.waitForTimeout(650);
  const [x,y]=await page.evaluate(async()=>{
    const {CosmicScene}=await import("./cosmic-scene.js");
    const draw=CosmicScene.prototype.draw;
    const events=new AbortController();
    const rows=[];
    let active;
    addEventListener("pointerdown",e=>{
      active={start:e.timeStamp,wait:performance.now()-e.timeStamp,frames:[],released:false};
      rows.push(active);
    },{capture:true,signal:events.signal});
    addEventListener("pointerup",()=>{
      if (active) active.released=true;
      active=null;
    },{capture:true,signal:events.signal});
    CosmicScene.prototype.draw=function(...args) {
      const prev=this.volumes.lastKey;
      const start=performance.now();
      const result=draw.apply(this,args);
      if (active && this.dragging && this.volumes.lastKey!==prev) {
        const finish=performance.now();
        if (!active.frames.length) {
          active.gpu=!!this.volumes.accelerated;
          active.end=finish-active.start;
          active.pixels=this.volumes.frame.width*this.volumes.frame.height;
        }
        active.frames.push(finish-start);
      }
      return result;
    };
    window.dragProbe={rows,close(){
      events.abort();
      CosmicScene.prototype.draw=draw;
      delete window.dragProbe;
    }};
    const r=document.querySelector("#focus-object").getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2];
  });
  const input=async (type,points=[])=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points});
  try {
    assert.ok(await page.evaluate(([x,y])=>!document.hidden && [x-56,x,x+56].every(px=>
      ["sky-stage","focus-object"].includes(document.elementFromPoint(px,y)?.id)),[x,y]),
      "Drag target obscured");
    const groups=[];
    for (const gap of [0,70,130,185,350]) {
      for(let j=0;j<8;j++) {
        for(let i=0;i<=7;i++) {
          await input(i?"touchMove":"touchStart",[{id:1,x:x+(j%2?-1:1)*(i-3.5)*16,y}]);
          await page.waitForTimeout(12);
        }
        await input("touchEnd");
        if(gap)await page.waitForTimeout(gap);
      }
      await page.waitForTimeout(650);
      const rows=await page.evaluate(()=>window.dragProbe.rows.splice(0));
      assert.equal(rows.length,8);
      groups.push({gap,...summarizeDrags(rows),rows});
    }
    return {groups,...summarizeGroups(groups)};
  } finally {
    await page.evaluate(()=>window.dragProbe.close());
    await tap("#center");
    if (spinning) await tap("#auto-orbit");
  }
}
