import { eclipticDirection } from "./planet-frames.js";
import { objects } from "./cosmic-objects.js";

import { viewVector, systemFromBody, systemPose } from "./orbit-camera.js";
import { modelAsset } from "./model-loading.js";
import { activeShowers } from "./astronomy.js";
import { glow, randomSequence } from "./cosmic-sky.js";
const radians = Math.PI / 180,
  tau = 2 * Math.PI;
const random = randomSequence(1947);
const dust = Array.from({ length: 720 }, () => ({
  x: random(),
  y: random(),
  r: 0.15 + random() ** 3 * 0.85,
  a: 0.18 + random() * 0.66,
  phase: random() * tau,
}));
const equatorial = objects.get("star-chart").children.map((id) => {
  const record = objects.get(id),
    { ra, dec, mag } = record.coordinates;
  const a = ra * 15 * radians,
    d = dec * radians;
  return {
    record,
    mag,
    direction: eclipticDirection(a, d),
  };
});
const wrap = (x) => x - Math.floor(x);
// A tangent plane maps every great circle through the peak radiant to
// a straight line. East is left and north is up before camera roll.
export function radiantPlane(shower, ra, dec) {
  const da = (ra - shower.ra) * radians, d = dec * radians, d0 = shower.dec * radians;
  const along = Math.cos(d) * Math.cos(da);
  const depth = Math.sin(d) * Math.sin(d0) + along * Math.cos(d0);
  if (depth <= 0) return null;
  return {
    x: -Math.cos(d) * Math.sin(da) / depth,
    y: (along * Math.sin(d0) - Math.sin(d) * Math.cos(d0)) / depth,
  };
}

// Project the fixed J2000 directions once per shower. Pan, zoom and roll
// then use the same screen transform as the trail endpoints.
const guides = new WeakMap();
let patterns;
function pattern(scene) {
  // Load optional guides only when visible. On a failed download the
  // independent bright-star finder still works. Retry on a new visit.
  if (!patterns)
    patterns = modelAsset("./constellation-data.js", async url => {
      const { figures } = await import(url);
      return figures;
    });
  else if (scene.patternFor !== scene.shower && patterns.state === "unavailable")
    patterns.retry();
  scene.patternFor = scene.shower;
  const shower = scene.shower;
  if (!patterns.value) return null;
  if (!guides.has(shower)) {
    const vertices = new Map(), lines = [];
    function point(a, d) {
      const key = a + "/" + d;
      if (!vertices.has(key)) vertices.set(key, radiantPlane(shower, a, d));
      return vertices.get(key);
    }
    for (const [code, weight, a, d, b, e] of patterns.value) {
      if (code === shower.pattern) lines.push([weight, point(a, d), point(b, e)]);
    }
    guides.set(shower, { lines, stars: [...vertices.values()] });
  }
  return guides.get(shower);
}

export function showerFinder(scene) {
  const { w, h, roll } = scene;
  const mobile = w <= 540;
  const size = Math.min(w, h) * Math.sqrt(scene.close);
  const view = viewVector(scene, { x: 1, y: 0, z: 0 });
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const x = clamp(w * (mobile ? .34 : .54) + .18 * size * (view.depth - .33) +
    scene.shift.x * .42, mobile ? 27 : .35 * w, w - (mobile ? 27 : 84));
  const y = clamp(h * (mobile ? .18 : .29) + .16 * size * (view.y - .09) +
    scene.shift.y * .42, mobile ? 68 : 36, h * (mobile ? .4 : .78));
  const u = Math.cos(roll) * size * .88, v = Math.sin(roll) * size * .88;
  return {
    x, y, size,
    project(p) {
      return p && { x: x + p.x * u + p.y * v, y: y + p.y * u - p.x * v };
    },
  };
}

// Keep the finder clear of the heading, including on a 320 × 568 phone.
function finderBottom({ w, h }) {
  return h * (w > 540 ? .92 : h < 440 ? .425 : .49);
}

function guidePattern(scene, finder) {
  const guide = pattern(scene);
  if (!guide) return;
  const c = scene.ctx;
  c.save();
  // The same IAU OAE / Skymap patterns as Star Chart, including stars
  // too faint for the selectable bright-star sample.
  const left = scene.w <= 540 ? 0 : scene.w * .31;
  c.beginPath();
  c.rect(left, 0, scene.w - left, finderBottom(scene));
  c.clip();
  c.lineWidth = 1;
  for (const [bold, a, b] of guide.lines) {
    const p = finder.project(a), q = finder.project(b);
    if (!p || !q) continue;
    c.strokeStyle = bold ? "#8bbdf392" : "#80abe756";
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(q.x, q.y);
    c.stroke();
  }
  c.fillStyle = "#cce0ff";
  for (const point of guide.stars) {
    const p = finder.project(point);
    if (!p) continue;
    c.beginPath();
    c.arc(p.x, p.y, 1.3, 0, tau);
    c.fill();
  }
  c.restore();
}

export function drawStarField(scene, t, now) {
  const { ctx: c, w, h } = scene;
  // A distant, low-contrast background under the selectable HYG stars.
  // Keep one finder orientation through a switch between planet and system.
  const initial = systemPose(scene.system);
  const pose =
    scene.target >= 0.53
      ? scene.mapPose
      : systemFromBody(
          scene.body.id,
          scene,
          initial,
          scene.moonEpoch ?? scene.simulation.now(),
        );
  // Continue from the outgoing map's actual magnification and pan.
  const exit = scene.mapExit;
  const blend = (a, b) => a + (b - a) * t;
  const zoom = exit ? blend(scene.close, exit.scale) : scene.close;
  const dx = exit ? blend(scene.shift.x, exit.shift.x) : scene.shift.x;
  const dy = exit ? blend(scene.shift.y, exit.shift.y) : scene.shift.y;
  const sx = Math.sin(pose.yaw) * 0.056 + (dx / w) * 0.08;
  const sy = Math.sin(pose.lat) * 0.087 + (dy / h) * 0.08;
  const layer = (scene.skyLayer ??= scene.el.querySelector(".star-photo"));
  layer.style.transform =
    "translate(" +
    sx * 76 +
    "px," +
    sy * 64 +
    "px) scale(" +
    (1.16 + zoom * 0.05) +
    ") rotate(" +
    -pose.roll * 0.04 +
    "rad)";
  for (const p of dust) {
    const x = wrap(p.x + sx * 0.8) * w,
      y = wrap(p.y + sy * 0.8) * h;
    c.fillStyle =
      "rgba(209,224,246," +
      p.a * (0.86 + 0.14 * Math.sin(now * 0.0004 + p.phase)) +
      ")";
    c.beginPath();
    c.arc(x, y, p.r, 0, tau);
    c.fill();
  }
  if (scene.system.id !== "sol" || scene.inLibrary) return;
  // The stellar backdrop is an Earth-based J2000 finder, independently
  // magnified. Sky positions for a specific local time use the Night Sky.
  const finder = scene.shower && showerFinder(scene, scene.shower);
  if (finder && scene.labels) guidePattern(scene, finder);
  else scene.patternFor = null;
  const color = "#b7daff";
  for (const star of equatorial) {
    if (star.record.id === scene.body.id && scene.target < 0.53) continue;
    let x, y;
    if (finder) {
      const plane = star.plane ??= new WeakMap();
      if (!plane.has(scene.shower)) {
        const { ra, dec } = star.record.coordinates;
        plane.set(scene.shower, radiantPlane(scene.shower, ra * 15, dec));
      }
      const p = finder.project(plane.get(scene.shower));
      if (!p) continue;
      ({ x, y } = p);
    } else {
      const v = viewVector(pose, star.direction);
      if (v.depth > -0.12) continue;
      const size = Math.min(w, h) * 0.9 * Math.sqrt(zoom);
      x = w * 0.5 + dx * 0.32 + (v.x * size) / (1 - v.depth);
      y = h * 0.5 + dy * 0.32 + (v.y * size) / (1 - v.depth);
    }
    if (x < 10 || y < 12 || x > w - 10 || y > h - 10) continue;
    if ((w <= 540 && y > (finder ? finderBottom(scene) : h * 0.55)) ||
        (w > 540 && x < w * 0.32)) continue;
    const r = Math.max(1.1, 2.1 - 0.25 * star.mag);
    const selected = scene.highlightId === star.record.id;
    c.save();
    c.globalAlpha = selected ? 1 : 0.8;
    glow(
      c,
      x,
      y,
      r * (selected ? 10 : 5.5),
      star.record.color || color,
      selected ? 0.92 : 0.55,
    );
    c.fillStyle = "#e5f0ff";
    c.fillRect(x - r * 1.8, y - 0.42, r * 3.6, 0.85);
    c.fillRect(x - 0.42, y - r * 1.8, 0.85, r * 3.6);
    c.restore();
    scene.skyKeys.add(star.record.id);
    scene.hit(star.record, x, y, r, true, 1);
  }
}
export function trailAt(trails, p, tolerance) {
  let target;
  for (const m of trails) {
    const vx = m.x - m.tailX,
      vy = m.y - m.tailY;
    const along = Math.max(
      0,
      Math.min(
        1,
        ((p.x - m.tailX) * vx + (p.y - m.tailY) * vy) /
          (vx * vx + vy * vy || 1),
      ),
    );
    const distance = Math.hypot(
      m.tailX + along * vx - p.x,
      m.tailY + along * vy - p.y,
    );
    if (distance < tolerance) {
      target = m.event;
      tolerance = distance;
    }
  }
  return target;
}
export function drawTrails(scene, now, t, epoch) {
  const { w, h, ctx: c } = scene,
    small = w <= 540;
  const utcDay = Math.floor(epoch / 86400000);
  if (utcDay !== scene.activeDay) {
    scene.activeDay = utcDay;
    scene.active = activeShowers(epoch);
  }
  const focused = !!scene.shower;
  const { x: x0, y: y0, size: scale } = showerFinder(scene);
  if (focused) {
    c.save();
    const shower = scene.shower;
    c.translate(x0, y0);
    c.strokeStyle = "#e8b776db";
    c.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4;
      c.beginPath();
      c.arc(0, 0, 10, a + 0.18, a + 1.16);
      c.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      c.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
      c.stroke();
    }
    c.fillStyle = "#ffe1b5";
    c.beginPath();
    c.arc(0, 0, 2.4, 0, tau);
    c.fill();
    if (scene.labels) {
      c.font = "10px ui-monospace,Menlo,monospace";
      c.fillStyle = "#efc790";
      const left = x0 > w - (small ? 160 : 228);
      c.lineWidth = 3;
      c.lineJoin = "round";
      c.strokeStyle = "#050912dd";
      c.textAlign = left ? "right" : "left";
      const label = (text, y) => {
        const x = left ? -24 : 24;
        c.strokeText(text, x, y);
        c.fillText(text, x, y);
      };
      label(shower.radiant.toUpperCase() + " RADIANT", -3);
      c.fillStyle = "#c1c9da";
      label("RA " + shower.ra + "°  DEC " + shower.dec + "°", 12);
    }
    c.restore();
  }
  // A paused visit still has one inspectable example. Seed its age at
  // mid-flight so resuming continues smoothly from the displayed position.
  const initial = focused && !scene.events.length;
  if (initial || (now >= scene.nextMeteor && scene.simulation.rate !== 0)) {
    const shower = scene.shower || (scene.active.length
      ? scene.active[scene.sequence % scene.active.length]
      : null);
    const launch = initial ? Math.PI * .74 : random() * tau;
    const fast = shower ? (shower.speedKmS - 30) / 40 : .4;
    const life = (1.55 - .58 * fast + random() * .22) * 1000;
    const event = {
      number: ++scene.sequence,
      shower: shower || null,
      epoch,
      start: initial ? now - life * .48 : now,
      angle: launch + scene.roll,
      offset: initial ? .065 : .08 + random() * .24,
      len: (focused ? .125 : .095) + fast * .095 + random() * .065,
      life,
    };
    scene.meteors.push(event);
    scene.events.unshift(event);
    if (scene.events.length > 60) scene.events.pop();
    scene.nextMeteor =
      now +
      (focused ? 690 - 360 * Math.sqrt(shower.zhr / 120) : shower ? 2200 : 5100) +
      random() * (focused ? 470 : 3400);
  }
  scene.meteors = scene.meteors.filter((m) => now - m.start < m.life);
  scene.trails = [];
  c.save();
  for (const m of scene.meteors) {
    if (!scene.reduced.matches && scene.hoveredTrail === m && m.lastFrame)
      m.start += now - m.lastFrame;
    m.lastFrame = now;
    const f = scene.reduced.matches ? 0.48 : (now - m.start) / m.life;
    const a = m.angle - scene.roll;
    const dx = (m.dx = Math.cos(a)),
      dy = (m.dy = Math.sin(a));
    const distance = (m.offset + f * m.len * 1.86) * scale;
    // Never let the tail extend behind the radiant. The ambient Earth
    // montage uses different approximate origins for overlapping streams.
    const trail = Math.min(m.len * scale, distance - .035 * scale);
    const originX = focused ? x0 : x0 + .18 * scale * Math.sin(
      m.shower ? m.shower.ra * radians : m.number * 3.7);
    const originY = focused ? y0 : y0 - .12 * scale * (
      m.shower ? m.shower.dec / 90 : Math.cos(m.number * 3.7));
    const x = originX + dx * distance,
      y = originY + dy * distance,
      tailX = x - dx * trail,
      tailY = y - dy * trail;
    scene.trails.push({ x, y, tailX, tailY, event: m });
    const active = scene.hoveredTrail === m;
    const gradient = c.createLinearGradient(tailX, tailY, x, y);
    gradient.addColorStop(0, "rgba(196,212,234,0)");
    gradient.addColorStop(0.8, active ? "#ffcc7e" : focused ? "#bedfffe6" : "#cedeff87");
    gradient.addColorStop(1, active ? "#ffe6bc" : "#f3f4ff");
    c.globalAlpha = (active ? 1 : Math.sin(Math.PI * f)) * (1 - t) * 0.91;
    c.strokeStyle = gradient;
    c.lineWidth = active ? 2.5 : focused ? 1.85 : 1.45;
    c.beginPath();
    c.moveTo(tailX, tailY);
    c.lineTo(x, y);
    c.stroke();
    if (focused) {
      c.save();
      c.globalAlpha *= .16;
      c.lineWidth = 5;
      c.stroke();
      c.restore();
    }
    glow(c, x, y, active ? 14 : focused ? 10 : 4, "#b7dfff", 0.92);
    if (active) {
      c.font = "11px ui-monospace,monospace";
      c.fillStyle = "#ffdbaf";
      const label = (m.shower?.name || "Meteor") + " · " + m.number;
      const left = Math.max(6, Math.min(x + 8, w - c.measureText(label).width - 6));
      c.fillText(label, left, Math.max(14, y - 9));
    }
  }
  c.restore();
}
