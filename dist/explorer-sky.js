import { eclipticDirection } from "./planet-frames.js";
import { objects } from "./cosmic-objects.js";

import { viewVector, systemFromBody, systemPose } from "./orbit-camera.js";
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
  const color = "#b7daff";
  for (const star of equatorial) {
    if (star.record.id === scene.body.id && scene.target < 0.53) continue;
    const v = viewVector(pose, star.direction);
    if (v.depth > -0.12) continue;
    const size = Math.min(w, h) * 0.9 * Math.sqrt(zoom);
    const x = w * 0.5 + dx * 0.32 + (v.x * size) / (1 - v.depth);
    const y = h * 0.5 + dy * 0.32 + (v.y * size) / (1 - v.depth);
    if (x < 10 || y < 12 || x > w - 10 || y > h - 10) continue;
    if ((w <= 540 && y > h * 0.55) || (w > 540 && x < w * 0.32)) continue;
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
  const shower = scene.shower || scene.active[0],
    focused = !!scene.shower;
  const scale = Math.min(w, h) * Math.sqrt(scene.close);
  const view = viewVector(scene, { x: 1, y: 0, z: 0 });
  const x0 =
    w * (small ? 0.36 : 0.56) +
    scale *
      (0.095 * Math.sin((shower?.ra ?? 120) * radians) +
        0.3 * (view.depth - 0.33)) +
    scene.shift.x * 0.42;
  const y0 =
    h * (small ? 0.16 : 0.3) -
    scale * ((0.11 * (shower?.dec ?? 20)) / 90 - 0.31 * (view.y - 0.09)) +
    scene.shift.y * 0.42;
  if (focused) {
    c.save();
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
      const left = x0 > w - 155;
      c.textAlign = left ? "right" : "left";
      c.fillText(
        shower.radiant.toUpperCase() + " RADIANT",
        left ? -24 : 24,
        -3,
      );
      c.fillStyle = "#c1c9da";
      c.fillText(
        "RA " + shower.ra + "°  DEC " + shower.dec + "°",
        left ? -24 : 24,
        12,
      );
    }
    c.restore();
  }
  if (now >= scene.nextMeteor && scene.simulation.rate !== 0) {
    const launch = random() * tau;
    const event = {
      number: ++scene.sequence,
      shower: shower || null,
      epoch,
      start: now,
      angle: launch + scene.roll,
      offset: 0.08 + random() * 0.24,
      len: (focused ? 0.15 : 0.105) + random() * 0.14,
      life: shower
        ? Math.max(580, 1520 - shower.speedKmS * 6) + random() * 250
        : 920 + random() * 400,
    };
    scene.meteors.push(event);
    scene.events.unshift(event);
    if (scene.events.length > 60) scene.events.pop();
    scene.nextMeteor =
      now +
      (focused ? 270 : shower ? 2200 : 5100) +
      random() * (focused ? 470 : 3400);
  }
  scene.meteors = scene.meteors.filter((m) => now - m.start < m.life);
  scene.trails = [];
  c.save();
  for (const m of scene.meteors) {
    const elapsed = (now - m.start) / m.life;
    if (!scene.reduced.matches && scene.hoveredTrail === m && m.lastFrame)
      m.start += now - m.lastFrame;
    m.lastFrame = now;
    const f = scene.reduced.matches ? 0.48 : elapsed;
    const a = m.angle - scene.roll;
    const dx = (m.dx = Math.cos(a)),
      dy = (m.dy = Math.sin(a));
    const distance = (m.offset + f * m.len * 1.86) * scale;
    const x = x0 + dx * distance,
      y = y0 + dy * distance,
      tailX = x - dx * m.len * scale,
      tailY = y - dy * m.len * scale;
    scene.trails.push({ x, y, tailX, tailY, event: m });
    const active = scene.hoveredTrail === m;
    const gradient = c.createLinearGradient(tailX, tailY, x, y);
    gradient.addColorStop(0, "rgba(196,212,234,0)");
    gradient.addColorStop(0.8, active ? "#ffcc7e" : "#cedeff87");
    gradient.addColorStop(1, active ? "#ffe6bc" : "#f3f4ff");
    c.globalAlpha = (active ? 1 : Math.sin(Math.PI * f)) * (1 - t) * 0.91;
    c.strokeStyle = gradient;
    c.lineWidth = active ? 2.5 : 1.45;
    c.beginPath();
    c.moveTo(tailX, tailY);
    c.lineTo(x, y);
    c.stroke();
    glow(c, x, y, active ? 8 : 4, "#ddeaff", 0.92);
    if (active) {
      c.font = "11px ui-monospace,monospace";
      c.fillStyle = "#ffdbaf";
      c.fillText(
        (m.shower?.name || "Meteor") + " · " + m.number,
        Math.min(x + 8, w - 138),
        y - 9,
      );
    }
  }
  c.restore();
}
