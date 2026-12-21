import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {setTimeout as wait} from "node:timers/promises";

// Screen sleep is opt-in. Some phones switch to an illuminated ambient
// display on KEYCODE_SLEEP. Only suppress that mode for the requested rest
// period, and arm the device-local expiry before applying suppression.
export async function sleepDisplay(adb, restHours=0, delay=wait) {
  assert.ok(Number.isInteger(restHours) && restHours>=0 && restHours<=24);
  async function sleepAndCheck() {
    adb("shell","input","keyevent","KEYCODE_SLEEP");
    await delay(4000);
    const report=adb("shell","dumpsys","display");
    return {
      state:report.match(/mScreenState=(\w+)/)?.[1],
      brightness:report.match(/mScreenBrightness=([\d.]+)/)?.[1],
    };
  }
  let screen=await sleepAndCheck();
  // OFF can be the result of a previous run whose timer is nearly up.
  // Each explicit rest owns its full interval and only its own token.
  if (restHours && ["OFF","DOZE","DOZE_SUSPEND"].includes(screen.state)) {
    const token="atlas_rest_"+randomUUID();
    const release="cmd power suppress-ambient-display "+token+" false";
    const seconds=3600*restHours;
    // No lock settings, brightness preferences or persistent DOZE settings.
    // The phone must be able to expire this token even after USB disconnects.
    const pid=adb("shell","nohup sh -c 'sleep "+seconds+" && "+release+
      "' </dev/null >/dev/null 2>&1 & echo $!");
    assert.match(pid,/^[1-9]\d*$/,"Ambient timer failed to start");
    await delay(500);
    adb("shell","kill","-0",pid);
    adb("shell","cmd","power","suppress-ambient-display",token,"true");
    console.log("Temporary ambient suppression, hours",restHours);
    screen=await sleepAndCheck();
  }
  assert.equal(screen.state,"OFF","Check the phone display and ambient mode");
  if (screen.brightness!==undefined)
    assert.equal(Number(screen.brightness),0,"Check panel brightness");
  return screen;
}
