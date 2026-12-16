import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { objects } from "../dist/cosmic-objects.js";
import { chartStars } from "../dist/discoveries.js";
import { EXOPLANET_SYSTEMS } from "../dist/astronomy.js";
import { factsFor, referencesFor, notesFor, orbitCaveat } from "../dist/object-details.js";
import { stellarStyle } from "../dist/stellar-disc.js";
import { parseSolarWind, MAX_OBSERVATION_AGE } from "../dist/observations.js";
import { SolarTelemetry } from "../dist/solar-telemetry.js";

test("Reviewed spectra inform both the star chart and the rendered giant", () => {
  for (const [id, spectrum, reference] of [
    ["capella", "G8 III + G0 III", "Torres"],
    ["dubhe", "K0 IIIa", "HR 4301"],
    ["almach", "K3− IIb", "HR 603"],
    ["izar", "K0− II–III", "HR 5506"],
    ["naos", "O4 I(n)fp", "Ramiaramanantsoa"],
  ]) {
    const n = objects.get(id);
    const chart = chartStars.find((star) => star.id === id);
    assert.equal(n.kind, chart.kind);
    assert.equal(Object.fromEntries(factsFor(n))["Spectral type"], spectrum);
    assert.ok(referencesFor(n).some(([label]) => label.includes(reference)));
    assert.ok(stellarStyle(n).cellSize < stellarStyle(objects.get("sun")).cellSize);
  }
  assert.match(objects.get("capella").description, /104 days.*cooler Aa.*hotter Ab.*compressed/);
});

test("Flag large within-system disagreements in the composite orbit data", () => {
  for (const system of EXOPLANET_SYSTEMS) {
    // Screening approximation in solar units, ignoring planet mass.
    const masses = system.planets.map((p) => (p.catalogDistanceAU ?? p.distanceAU) ** 3 / (p.periodDays / 365.25) ** 2);
    const inconsistent = Math.max(...masses) / Math.min(...masses) > 1.2;
    for (const { id } of [system, ...system.planets]) {
      const n = objects.get(id);
      if (n.body) assert.equal(n.body.catalogDistanceAU != null, inconsistent, id);
      assert.equal(orbitCaveat(n).includes("different masses"), inconsistent, id);
      assert.ok(notesFor(n).includes(orbitCaveat(n)));
      assert.ok(referencesFor(n).some(([, url]) => url.endsWith("/pscp_about.html")));
      if (n.body) assert.match(orbitCaveat(n), /Light time.*semimajor axis/);
    }
  }
  for (const id of ["earth", "sol", "moon", "capella"])
    assert.equal(orbitCaveat(objects.get(id)), "");
});

const record = (ms) => ({
  time_tag: new Date(ms).toISOString().slice(0, 19),
  source: "SOLAR1",
  active: true,
  overall_quality: 0,
  proton_speed: 381.9,
  proton_density: 1.86,
});

test("NOAA samples require an active spacecraft, valid UTC and good quality", () => {
  const now = Date.UTC(2026, 11, 16, 17, 39);
  const invalid = [
    { ...record(now), active: false },
    { ...record(now), overall_quality: 1 },
    { ...record(now), proton_speed: null },
    { ...record(now), time_tag: "2026-02-30T12:00:00" },
    record(now + 120000),
  ];
  assert.throws(() => parseSolarWind(invalid, now), /No valid/);
  const o = parseSolarWind([record(now - 180000), ...invalid, record(now - 240000)], now);
  assert.equal(o.measuredAt, "2026-12-16T17:36:00.000Z");
  assert.equal(o.spacecraft, "SOLAR-1");
  assert.equal(o.status, "recent");
  assert.equal(o.history.length, 2);
});

test("Solar wind expires in flight and on resume, keeps newer cache and labels outages", async (t) => {
  const now = Date.UTC(2026, 11, 16, 17, 39);
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now });
  const document = new EventTarget();
  const nodes = new Map();
  document.querySelector = (selector) => {
    if (!nodes.has(selector)) nodes.set(selector, { dataset: {} });
    return nodes.get(selector);
  };
  t.mock.method(SolarTelemetry.prototype, "chart", () => {});
  const requests = [];
  const fetch = (_, options) => new Promise((resolve, reject) => {
    requests.push({ options, reject, reply: (ms) => resolve({ ok: true, json: () => [record(ms)] }) });
  });
  const storage = new Map();
  const localStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
  };
  for (const [name, value] of Object.entries({ document, window: new EventTarget(), fetch, localStorage })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const panel = [];
  const feed = new SolarTelemetry(() => panel.push(feed.details().facts[0][1]));
  assert.equal(feed.state, "Connecting");
  requests.shift().reject(new Error("offline"));
  await setImmediate();
  assert.equal(feed.state, "Archive");
  feed.start(true);
  const request = requests.shift();
  assert.equal(request.options.cache, "no-store");
  request.reply(now - MAX_OBSERVATION_AGE + 60000);
  await setImmediate();
  assert.equal(feed.state, "Live");
  t.mock.timers.tick(60000);
  assert.equal(requests.length, 1);
  assert.equal(feed.state, "Live");
  t.mock.timers.tick(1);
  assert.equal(feed.state, "Delayed");
  assert.equal(panel.at(-1), "Delayed");
  assert.equal(nodes.get("#signal-state").textContent, "Delayed");
  requests.shift().reply(Date.now());
  await setImmediate();
  assert.equal(feed.state, "Live");
  const newest = feed.obs;
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  t.mock.timers.tick(MAX_OBSERVATION_AGE + 1000);
  assert.equal(requests.length, 0);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(feed.state, "Delayed");
  requests.shift().reply(now);
  await setImmediate();
  assert.equal(feed.state, "Cached");
  assert.equal(feed.obs, newest);
  feed.stop();
});
