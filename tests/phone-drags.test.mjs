import assert from "node:assert/strict";
import test from "node:test";
import {summarizeDrags,summarizeGroups} from "./rendering/phone-drags.mjs";

test("a drag summary separates the first render from subsequent frames and delivery",()=>{
  const result=summarizeDrags([
    {frames:[33,12,20],wait:3,released:true},
    {frames:[71,23,50],wait:7,released:true},
  ]);
  assert.deepEqual(result.first,{n:2,median:52,p95:33,max:71,over50:1});
  assert.deepEqual(result.later,{n:4,median:21.5,p95:23,max:50,over50:0});
  assert.equal(result.wait.median,5);
  assert.equal(summarizeDrags([{frames:[12],wait:10,released:true}]).later.median,null);
});

test("missing delivery, motion and release cannot produce a passing measurement",()=>{
  for(const data of [[],[{frames:[],released:true}],[{frames:[34],released:false}]]){
    assert.throws(()=>summarizeDrags(data),/drag/);
  }
});

test("openers after a rest remain separate from first draws inside the burst",()=>{
  const row=(ms,gpu)=>({frames:[ms,9],wait:10,end:ms+23,released:true,gpu});
  const summary=summarizeGroups([
    {rows:[row(52,true),row(11,true),row(12,false)]},
    {rows:[row(60,false),row(18,true),row(14,true)]},
  ]);
  assert.equal(summary.afterPause.over50,2);
  assert.equal(summary.afterPause.median,56);
  assert.equal(summary.withinGroup.over50,0);
  assert.equal(summary.withinGroup.n,4);
  assert.equal(summary.later.n,6);
  assert.equal(summary.gpuStarts,4);
  assert.equal(summary.pressToDrawEnd.median,39);
});
