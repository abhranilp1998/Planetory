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
import { paintSurface } from "../dist/materials.js";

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
  assert.ok(Math.abs(incidentFlux(b) - 4.22) < 0.03);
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

test("Illustrations are deterministic, continuous at longitude zero and distinct across exoplanets", () => {
  const hashes = new Set();
  const width = 96,
    height = 48,
    buf = new Uint8ClampedArray(width * height * 4);
  const draw = (p) => {
    paintSurface(p, buf, width, height);
    return createHash("sha256").update(buf).digest("hex");
  };
  for (const p of planets.filter((p) => p.letter)) {
    const hash = draw(p);
    assert.equal(hash, draw(p));
    assert.ok(!hashes.has(hash), p.id);
    hashes.add(hash);
    let seam = 0,
      rest = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = (y * width + x) * 4;
        assert.equal(buf[a + 3], 255);
        const d = Math.abs(
          buf[a + 1] - buf[x === 0 ? a + width * 4 - 3 : a - 3],
        );
        if (x === 0) seam += d;
        else rest += d;
      }
    }
    assert.ok(seam < (rest / (width - 1)) * 2.9, p.id);
  }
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
