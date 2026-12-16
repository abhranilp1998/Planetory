import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { EXOPLANET_SYSTEMS } from "../dist/astronomy.js";
import { starIds, objects } from "../dist/cosmic-objects.js";
import {
  hostStyle,
  planetIntro,
  starIntro,
  stellarReferences,
  systemArt,
  systemSource,
  systemTag,
  systemIntro,
  incidentFlux,
  paletteColor,
} from "../dist/identities.js";
import { StellarDisc, stellarStyle } from "../dist/stellar-disc.js";
import {
  paintSurface,
  exoplanetView,
  thermalBrightness,
} from "../dist/materials.js";

const systems = [objects.get("sol").system, ...EXOPLANET_SYSTEMS];
const planets = systems.flatMap((s) => s.planets);
const epoch = Date.UTC(2026, 11, 13);

test("Every system and planet has a distinct description and every card projects its planets at the selected time", () => {
  for (const text of [systemIntro, systemTag]) {
    const labels = systems.map(text);
    assert.ok(labels.every(Boolean));
    assert.equal(new Set(labels).size, systems.length);
  }
  const descriptions = planets.map(planetIntro);
  assert.ok(descriptions.every((t) => t && !/undefined|NaN/.test(t)));
  assert.equal(new Set(descriptions).size, planets.length);
  for (const system of systems) {
    const [label, url] = systemSource(system);
    assert.ok(label);
    assert.equal(new URL(url).protocol, "https:");
    const art = systemArt(system, epoch);
    assert.deepEqual(
      art.map((p) => p.id),
      system.planets.map((b) => b.id),
    );
    for (const p of art) {
      assert.ok(p.path.length >= 52);
      for (const q of [p, ...p.path])
        assert.ok([q.x, q.y, q.depth].every(Number.isFinite), p.id);
      assert.ok(
        p.path.some((q) => q.depth > 0) && p.path.some((q) => q.depth < 0),
        p.id,
      );
    }
    assert.notDeepEqual(art, systemArt(system, epoch + 86400000), system.id);
    assert.deepEqual(art, systemArt(system, epoch));
    const style = hostStyle(system);
    assert.ok(style.radius > 0 && style.temp > 0);
    assert.match(style.color, /^#[\da-f]{6}$/i);
  }
});

test("Incident starlight uses the host and orbital distance independently of planet size", () => {
  assert.equal(incidentFlux(objects.get("earth").body), 1);
  const [b, c] = objects.get("trappist-1").system.planets;
  assert.ok(Math.abs(incidentFlux(b) - 4.16737) < 0.00001);
  assert.ok(
    Math.abs(
      incidentFlux(b) / incidentFlux(c) - (c.distanceAU / b.distanceAU) ** 2,
    ) < 1e-10,
  );
  for (const p of planets) {
    assert.ok(incidentFlux(p) > 0 && Number.isFinite(incidentFlux(p)));
    assert.match(paletteColor(p), /^#[\da-f]{6}$/i);
  }
});

test("Exoplanet sizing and thermal materials are seamless and encode the available measurements", () => {
  const width = 96,
    height = 48;
  const buf = new Uint8ClampedArray(width * height * 4);
  const thermal = [];
  for (const p of planets.filter((p) => p.letter)) {
    paintSurface(p, buf, width, height);
    const hash = createHash("sha256").update(buf).digest("hex");
    paintSurface(p, buf, width, height);
    assert.equal(createHash("sha256").update(buf).digest("hex"), hash);
    for (let y = 0; y < height; y++) {
      const first = y * width * 4,
        last = first + (width - 1) * 4;
      assert.deepEqual(
        buf.slice(first, first + 4),
        buf.slice(last, last + 4),
        p.id,
      );
      assert.equal(buf[first + 3], 255);
    }
    const view = exoplanetView(p);
    if (!view.source) {
      assert.match(view.note, /unresolved/);
      assert.ok(view.summary.includes("Radius ≈ " + p.radiusEarth + " ×"));
      assert.match(view.summary, /Estimated starlight ≈ [0-9.]+ × Earth’s/);
      assert.match(view.summary, /illustrative/);
      assert.equal(thermalBrightness(p, 1), null);
      continue;
    }
    thermal.push(p.id);
    const [day, night] = view.facts.map(([, label]) => parseInt(label, 10));
    assert.equal(Math.round(thermalBrightness(p, -1)), night);
    assert.ok(thermalBrightness(p, 1) > day);
    const k = 14387.76877 / 15,
      radiance = (t) => 1 / Math.expm1(k / t);
    let fullDayside = 0;
    for (let j = 0; j < 100; j++) {
      const cosine = (j + 0.5) / 100;
      fullDayside +=
        (2 * cosine * radiance(thermalBrightness(p, cosine))) / 100;
    }
    assert.ok(Math.abs(k / Math.log1p(1 / fullDayside) - day) < 0.05);
  }
  assert.deepEqual(thermal, ["trappist-1-b", "trappist-1-c"]);
});
test("Stellar profiles vary by catalog class, color, sky neighborhood and host", () => {
  const stars = starIds.map((id) => objects.get(id));
  const styles = stars.map(stellarStyle);
  assert.ok(stars.every((n) => starIntro(n)?.length > 40));
  assert.equal(new Set(stars.map(starIntro)).size, stars.length);
  assert.equal(
    new Set(styles.map((s) => JSON.stringify(s))).size,
    stars.length,
  );
  assert.match(starIntro(objects.get("toliman")), /Rigil Kentaurus/);
  assert.ok(stellarStyle(objects.get("crab-pulsar")).compact);
  assert.ok(
    stellarStyle(objects.get("betelgeuse")).cellSize <
      stellarStyle(objects.get("sun")).cellSize,
  );
  assert.ok(
    stellarStyle(objects.get("trappist-1-star")).hot <
      stellarStyle(objects.get("kepler-90-star")).hot,
  );
});

test("A rapid rotator broadens from an oblate equatorial view to a circular polar view without WebGL", () => {
  const renderer = Object.create(StellarDisc.prototype);
  const turns = [],
    sizes = [];
  const c = {
    rotate(angle) {
      turns.push(angle);
    },
    scale(x, y) {
      sizes.push(y / x);
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    arc() {},
    clip() {},
    fill() {},
    ellipse() {},
  };
  for (const [id, ratio] of Object.entries({
    achernar: 6.78 / 9.16,
    altair: 1.634 / 2.029,
    regulus: 1 / 1.32,
    vega: 2.42 / 2.73,
  })) {
    const n = objects.get(id);
    const [[label, url]] = stellarReferences(n);
    assert.ok(label.trim() && new URL(url).protocol === "https:");
    assert.equal(stellarStyle(n).ratio, ratio);
    for (const lat of [0, Math.PI / 4, Math.PI / 2]) {
      renderer.draw(c, n, 100, 100, 60, 0, 0.77, lat, 0.41);
      assert.equal(turns.at(-1), -0.41);
      assert.ok(
        Math.abs(
          sizes.at(-1) - Math.hypot(Math.sin(lat), ratio * Math.cos(lat)),
        ) < 1e-9,
      );
    }
    assert.ok(sizes.at(-3) < sizes.at(-2) && sizes.at(-2) < sizes.at(-1));
    assert.equal(sizes.at(-1), 1);
  }
  assert.ok(stellarStyle(objects.get("sirius-b")).remnant);
});
