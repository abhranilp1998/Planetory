import test from "node:test";
import assert from "node:assert/strict";
import {sleepDisplay} from "./rendering/phone-display.mjs";

// All commands are captured in memory. No physical device or ADB needed.
function fake(...states) {
  const calls=[];
  function adb(...args) {
    const call=args.join(" ");
    calls.push(call);
    if(call.includes("nohup")) return "123";
    if(call.includes("dumpsys")) return "mScreenState="+states.shift()+"\nmScreenBrightness=0.0";
    return "";
  }
  return {calls,adb};
}
const skip=async()=>{};
test("ordinary sleep leaves an already dark panel alone",async()=>{
  const {calls,adb}=fake("OFF");
  await sleepDisplay(adb,0,skip);
  assert.equal(calls.length,2);
  assert.ok(calls[0].endsWith("KEYCODE_SLEEP"));
});
test("rest periods arm device-local expiry before suppressing ambient display",async()=>{
  const {calls,adb}=fake("DOZE","OFF");
  await sleepDisplay(adb,10,skip);
  const token=calls[2].match(/atlas_rest_[a-f0-9-]+/)?.[0];
  assert.match(calls[2],/sleep 36000 && cmd power suppress-ambient-display atlas_rest_[a-f0-9-]+ false/);
  assert.equal(calls[3],"shell kill -0 123");
  assert.equal(calls[4],"shell cmd power suppress-ambient-display "+token+" true");
  assert.ok(calls.every(call=>!call.includes("settings") && !call.includes("WAKE")));
  assert.equal(calls.filter(call=>call.includes("dumpsys")).length,2);
});
test("no requested rest or no timer means no suppression, and DOZE fails verification",async()=>{
  for(const hours of [0,10]) {
    const {calls,adb}=fake("DOZE_SUSPEND");
    await assert.rejects(sleepDisplay((...args)=>adb(...args).replace("123",""),hours,skip));
    assert.ok(calls.every(call=>!call.endsWith(" true")));
  }
});
test("a lit panel cannot pass screen verification",async()=>{
  const {adb}=fake("OFF","OFF");
  await assert.rejects(sleepDisplay((...args)=>adb(...args).replace("0.0","0.12"),10,skip),/brightness/);
});

test("overlapping rest requests each own an independent expiry even when already dark",async()=>{
  const {calls,adb}=fake("DOZE_SUSPEND","OFF","OFF","OFF");
  await sleepDisplay(adb,1,skip);
  await sleepDisplay(adb,10,skip);
  const timers=calls.filter(line=>line.includes("nohup"));
  assert.equal(timers.length,2);
  const tokens=timers.map(line=>line.match(/atlas_rest_[a-f0-9-]+/)[0]);
  assert.notEqual(tokens[0],tokens[1]);
  for(const [i,seconds] of [3600,36000].entries()){
    assert.ok(timers[i].includes("sleep "+seconds+" && cmd power suppress-ambient-display "+tokens[i]+" false"));
    assert.ok(calls.includes("shell cmd power suppress-ambient-display "+tokens[i]+" true"));
  }
  assert.ok(!calls.some(line=>line.includes("settings")||line.includes("WAKE")));
});
