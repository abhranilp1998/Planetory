import test from "node:test";
import assert from "node:assert/strict";
import { bindTouchButton } from "../dist/touch-button.js";

const finger = (clientX=15, identifier=1) => ({clientX,clientY:25,identifier});
function setup() {
  const doc = new EventTarget(), button = new EventTarget();
  let clicked = 0;
  button.ownerDocument = doc;
  button.contains = target => target === button;
  doc.elementFromPoint = () => button;
  button.click = () => clicked++;
  bindTouchButton(button);
  bindTouchButton(button); // Explorer reuses its control across planet changes.
  function send(type, points=[finger()], options={}) {
    const e = Object.assign(new Event(type, {cancelable:options.cancelable ?? true}), {
      touches:type==="touchend" ? [] : points, changedTouches:points,
    });
    if (options.prevent) e.preventDefault();
    if (type==="touchstart") doc.dispatchEvent(e);
    if (!options.outside) button.dispatchEvent(e);
    return e.defaultPrevented;
  }
  return {button,doc,send,clicks:()=>clicked};
}

test("touchend supplies one click per tap even when no browser click follows", () => {
  const {send,clicks}=setup();
  for(let i=0;i<3;i++){
    send("touchstart");
    assert.ok(send("touchend",[finger(18)]));
    assert.equal(clicks(),i+1);
  }
});

test("touch buttons leave invalid gestures and other input alone", () => {
  for (const interrupt of [
    ({send})=>send("touchmove",[finger(32)]),
    ({send})=>send("touchcancel"),
    ({doc})=>doc.dispatchEvent(new Event("visibilitychange")),
    ({send})=>send("contextmenu"),
    ({send})=>send("touchstart",[finger(),finger(31,2)],{outside:true}),
    ({button})=>button.disabled=true,
    ({doc})=>doc.elementFromPoint=()=>null,
  ]) {
    const state=setup();
    state.send("touchstart");
    interrupt(state);
    state.send("touchend");
    assert.equal(state.clicks(),0);
  }
  const {send,clicks}=setup();
  for(const options of [{cancelable:false},{prevent:true}]){
    send("touchstart");
    send("touchend",[finger()],options);
  }
  send("touchstart");
  send("touchend",[finger(15,2)]);
  send("touchend");
  assert.equal(clicks(),0);
});
