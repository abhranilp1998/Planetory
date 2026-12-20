import test from "node:test";
import assert from "node:assert/strict";
import {SimulationClock} from "../dist/simulation-clock.js";
import {orbitalPosition} from "../dist/astronomy.js";

test("seek pauses at both model boundaries and rejects invalid dates without moving",()=>{
  const c=new SimulationClock();
  for(const t of [Date.UTC(1800,0,1),Date.UTC(2000,1,29),Date.UTC(2051,0,1)-1]) {
    assert.ok(c.seek(t));
    assert.equal(c.rate,0);
    assert.equal(c.now(),t);
    assert.equal(c.live,false);
    assert.ok(Number.isFinite(orbitalPosition("mars",c.now()).r));
    for(const bad of [NaN,Date.UTC(1800,0,1)-1,Date.UTC(2051,0,1)]) {
      assert.equal(c.seek(bad),false);
      assert.equal(c.now(),t);
    }
  }
  c.returnToNow();
  assert.ok(Math.abs(Date.now()-c.now())<500);
  assert.equal(c.live,true);
});
