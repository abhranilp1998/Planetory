import assert from "node:assert/strict";
import test from "node:test";
import {summarizeDrags} from "./rendering/phone-drags.mjs";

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
