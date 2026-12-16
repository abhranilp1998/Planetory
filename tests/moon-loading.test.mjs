import assert from "node:assert/strict";
import test from "node:test";

// Image objects, rather than just network transfers, expose duplicate
// downloads that a browser can coalesce while decode work is still pending.
async function harness(t, key, respond) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "Image");
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "Image", prior);
    else delete globalThis.Image;
  });
  const requests = [];
  globalThis.Image = class {
    set src(url) {
      this.url = url;
      this.key = url.split("/").at(-1).split(".")[0];
      requests.push(this);
      queueMicrotask(() => respond(this));
    }
    finish() {
      Object.assign(this, { complete: true, naturalWidth: 64, naturalHeight: 32 });
      this.onload?.();
    }
    removeAttribute() { this.canceled = true; }
  };
  return { ...await import("../dist/moon-model.js?test=" + key), requests };
}

test("an interrupted preview reuses the same decoded large map for markers", async t => {
  const api = await harness(t, "preview", img =>
    img.key.endsWith("-small") ? img.onerror() : img.finish());
  assert.equal(await api.prepareMoon("titan", true), "ready");
  assert.equal(api.moonStatus("titan"), "ready");
  assert.equal(api.requests.length, 2);
});

test("a preview alone never downloads a full map and a usable preview keeps HD retry explicit", async t => {
  const api = await harness(t, "detail", img =>
    img.key.endsWith("-small") ? img.finish() : img.onerror());
  assert.equal(await api.prepareMoon("rhea"), "ready");
  assert.equal(api.requests.length, 1);
  assert.equal(await api.prepareMoon("rhea", true), "ready");
  assert.equal(api.moonDetailStatus("rhea"), "unavailable");
  assert.equal(api.requests.length, 2);
});

test("two failed levels trigger one shared second attempt, then only explicit Retry", async t => {
  let blocked = true;
  const api = await harness(t, "dual", img => blocked ? img.onerror() : img.finish());
  const attempts = await Promise.all([api.prepareMoon("titan", true), api.prepareMoon("titan", true)]);
  assert.deepEqual(attempts, ["unavailable", "unavailable"]);
  for (let i = 0; i < 90; i++) assert.equal(api.moonStatus("titan", true), "unavailable");
  assert.equal(api.requests.length, 4);
  blocked = false;
  api.retryMoon("titan");
  api.retryMoon("titan");
  assert.equal(await api.prepareMoon("titan", true), "ready");
  assert.equal(api.requests.length, 6);
  assert.equal(new Set(api.requests.map(img => img.url)).size, 6);
});

test("rapid visits retain in-flight detail, evict cold maps and never restart stale prepares", async t => {
  const pending = [];
  const api = await harness(t, "overlap", img => {
    if (img.key === "titan") pending.push(img);
    else img.finish();
  });
  const held = api.prepareMoon("titan", true);
  for (const id of ["rhea", "io", "europa", "callisto", "dione", "triton", "ganymede"])
    assert.equal(await api.prepareMoon(id, true), "ready");
  const revisit = api.prepareMoon("titan", true);
  await Promise.resolve();
  for (const image of pending) image.finish();
  assert.deepEqual(await Promise.all([held, revisit]), ["ready", "ready"]);
  assert.equal(pending.length, 1);
  assert.equal(api.requests.length, 16);
  await api.prepareMoon("rhea", true);
  assert.equal(api.requests.filter(i => i.key === "rhea").length, 2);
  await api.prepareMoon("titan", true);
  assert.equal(api.requests.filter(i => i.key === "titan").length, 1);
});

test("a stale prepare cannot repopulate an evicted detail at the expense of a current visit", async t => {
  let held;
  const api = await harness(t, "stale", img => {
    if (img.key === "titan" && !held) held = img;
    else img.finish();
  });
  const previous = api.prepareMoon("titan", true);
  for (const id of ["rhea", "io", "europa", "callisto", "dione", "triton"])
    assert.equal(await api.prepareMoon(id, true), "ready");
  held.finish();
  assert.equal(await previous, "ready");
  await api.prepareMoon("rhea", true);
  assert.equal(api.requests.length, 14);
});

test("known offline state does not queue a second attempt until connectivity resumes", async t => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "navigator", prior);
    else delete globalThis.navigator;
  });
  const network = { onLine: false };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: network });
  const api = await harness(t, "offline", img => network.onLine ? img.finish() : img.onerror());
  assert.equal(await api.prepareMoon("titan", true), "unavailable");
  assert.equal(api.requests.length, 2);
  network.onLine = true;
  assert.equal(api.moonStatus("titan", true), "loading");
  assert.equal(await api.prepareMoon("titan", true), "ready");
  assert.equal(api.requests.length, 4);
});

test("a dual timeout keeps the manual deadline and aborts both pending images", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  const api = await harness(t, "timeout", () => {});
  const held = api.prepareMoon("titan", true);
  t.mock.timers.tick(15001);
  assert.equal(await held, "unavailable");
  assert.equal(api.requests.length, 2);
  assert.ok(api.requests.every(img => img.canceled));
});

test("The marker and preview can draw while the moon's full map is explicitly pending",async t=>{
  const api = await harness(t,"detail-pending",img=>{
    if(img.key.endsWith("-small")) img.finish();
  });
  const ready = api.prepareMoon("europa",true);
  await new Promise(done=>setImmediate(done));
  assert.equal(api.moonStatus("europa",true),"ready");
  assert.equal(api.moonDetailStatus("europa"),"loading");
  api.requests.find(img=>img.key==="europa").finish();
  assert.equal(await ready,"ready");
  assert.equal(api.moonDetailStatus("europa"),"ready");
});

test("visible gallery maps survive the six-entry cache and release on exit", async t => {
  const api = await harness(t,"gallery",img=>img.finish());
  const ids = ["io","europa","ganymede","callisto","titan","rhea","dione","triton","miranda"];
  function frame() {
    api.beginMoonGallery();
    const states = ids.map(id=>api.moonStatus(id,true));
    api.finishMoonGallery();
    return states;
  }
  frame();
  await Promise.all(ids.map(id=>api.prepareMoon(id,true)));
  for (let i=0;i<20;i++) assert.ok(frame().every(s=>s==="ready"));
  assert.equal(api.requests.length, 2*ids.length);
  api.finishMoonGallery(false);
  for (const id of ids.slice(-6)) await api.prepareMoon(id,true);
  assert.equal(api.requests.length,2*ids.length);
  await api.prepareMoon("io",true);
  assert.equal(api.requests.length,2*ids.length+1);
});
