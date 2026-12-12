import { figure, turn, homePose, ringTarget } from "./orientation.js";
import { Globes } from "./globes.js";
import {
  PLANETS,
  orbitalPosition,
  orbitPath,
  exoplanetPosition,
  activeShowers,
} from "./astronomy.js";

const TAU = Math.PI * 2;
const limit = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const moon = { id: "moon", name: "Moon", color: "#aca9a2" };
const sun = { id: "sun", name: "Sun", color: "#ffc879" };
const rnd = (seed) => {
  let n = seed;
  return () => {
    n = (1664525 * n + 1013904223) >>> 0;
    return n / 4294967296;
  };
};
const random = rnd(1947);
const stars = Array.from({ length: 410 }, () => ({
  x: random(),
  y: random(),
  radius: 0.18 + random() ** 3 * 1.0,
  alpha: 0.16 + random() * 0.65,
  phase: random() * TAU,
}));
export const localSystem = { id: "sol", name: "Sol system", planets: PLANETS };

export class Scene {
  constructor(el, onBody, onZoom, simulation) {
    this.simulation = simulation;
    this.startEpoch = simulation.now();
    this.orbitCache = new Map();
    this.highlightId = "";
    this.el = el;
    this.onBody = onBody;
    this.onZoom = onZoom;
    this.canvas = el.querySelector("#space");
    this.ctx = this.canvas.getContext("2d");
    this.globes = new Globes(el.querySelector("#worlds"));
    this.tags = el.querySelector("#tags");
    this.system = localSystem;
    this.body = PLANETS[2];
    this.z = 0;
    this.target = 0;
    this.close = 1;
    this.targetClose = 1;
    Object.assign(this, homePose(this.body.id));
    this.mapYaw = -0.45;
    this.mapTilt = 0.6;
    this.labels = true;
    this.orbits = true;
    this.inLibrary = false;
    this.profile = false;
    this.tagNodes = new Map();
    this.pointers = new Map();
    this.started = performance.now();
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.entry = this.reduced.matches ? 1 : 0;
    this.meteors = [];
    this.nextMeteor = performance.now() + 2500;
    this.active = activeShowers();
    this.activeDay = Math.floor(Date.now() / 86400000);
    this.prevFrame = 0;
    this.skyTime = this.started;
    this.shower = null;
    this.dragged = false;
    this.size();
    new ResizeObserver(() => this.size()).observe(el);
    this.bind();
    requestAnimationFrame((now) => this.frame(now));
  }
  size() {
    const box = this.el.getBoundingClientRect();
    this.toolBounds = null;
    this.w = Math.max(1, box.width);
    this.h = Math.max(1, box.height);
    this.ratio = Math.min(
      window.devicePixelRatio || 1,
      this.w < 600 ? 1.75 : 2,
      2200 / this.w,
    );
    this.canvas.width = Math.round(this.w * this.ratio);
    this.canvas.height = Math.round(this.h * this.ratio);
    this.ctx.setTransform(
      this.canvas.width / this.w,
      0,
      0,
      this.canvas.height / this.h,
      0,
      0,
    );
  }
  setView(system, body, isMap, profile, shower = null) {
    const changed = body.id !== this.body.id || this.system.id !== system.id;
    this.toolBounds = null;
    this.swing = null;
    this.system = system;
    this.body = body;
    this.profile = profile;
    this.shower = shower;
    this.target = isMap ? 1 : 0;
    this.targetClose = 1;
    if (changed) {
      Object.assign(this, homePose(this.body.id));
      this.entry = this.reduced.matches ? 1 : 0;
      this.meteors = [];
    }
    if (shower) {
      this.nextMeteor = this.skyTime + 380;
    }
  }
  zoom(delta) {
    if (this.inLibrary) return;
    if (this.z < 0.01 && delta < 0) {
      this.targetClose = limit(this.targetClose - delta * 0.55, 1, 1.8);
      return;
    }
    if (this.targetClose > 1.01 && delta > 0) {
      this.targetClose = Math.max(1, this.targetClose - delta * 0.8);
      return;
    }
    this.target = limit(this.target + delta, 0, 1);
    if (!this.profile) this.onZoom(this.target);
    else if (this.target > 0.01) this.onZoom(this.target);
  }
  reset(isMap) {
    this.target = isMap ? 1 : 0;
    this.swing = null;
    Object.assign(this, homePose(this.body.id));
    this.mapYaw = -0.45;
    this.mapTilt = 0.6;
    this.targetClose = 1;
  }
  viewRings(mode) {
    const initial = homePose(this.body.id);
    const opening =
      mode === "pole"
        ? Math.PI / 2 - 0.001
        : mode === "edge"
          ? 0.013
          : initial.lat;
    const heading = mode === "home" ? initial.roll : 0;
    const delta = heading - this.roll;
    this.swing = {
      start: performance.now(),
      lat: this.lat,
      roll: this.roll,
      opening,
      delta: Math.atan2(Math.sin(delta), Math.cos(delta)),
    };
    this.targetClose = 1;
  }
  bind() {
    const el = this.el;
    const disallowed = (e) => {
      const article = e.target.closest(".hero-frame");
      return (
        this.inLibrary ||
        (article && article.scrollHeight > article.clientHeight + 1) ||
        !!e.target.closest(
          ".hero button,.hero .intro,#angle,#system-crumb,.scene-footer,.view-tools,.profile-extra,.library,.body-tag,.hero a",
        )
      );
    };
    el.addEventListener(
      "wheel",
      (e) => {
        if (disallowed(e)) return;
        e.preventDefault();
        this.zoom(
          limit(e.deltaY * (e.deltaMode === 1 ? 0.025 : 0.0014), -0.32, 0.32),
        );
      },
      { passive: false },
    );
    el.addEventListener("pointerdown", (e) => {
      if (disallowed(e) || e.button !== 0) return;
      this.swing = null;
      this.pointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        fromX: e.clientX,
        fromY: e.clientY,
        hit: e.target.closest(".hit")?.dataset.id,
      });
      if (this.pointers.size === 1) this.dragged = false;
      if (this.pointers.size === 2) {
        this.dragged = true;
        this.pinch = this.pinchDistance();
      }
      this.el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      const point = this.pointers.get(e.pointerId);
      if (!point) return;
      const dx = e.clientX - point.x,
        dy = e.clientY - point.y;
      point.x = e.clientX;
      point.y = e.clientY;
      if (this.pointers.size === 2) {
        const d = this.pinchDistance();
        if (d > 0 && this.pinch > 0) this.zoom(Math.log(this.pinch / d) * 1.5);
        this.pinch = d;
        return;
      }
      if (Math.hypot(e.clientX - point.fromX, e.clientY - point.fromY) > 3)
        this.dragged = true;
      if (!this.dragged) return;
      if (this.z > 0.5) {
        this.mapYaw += dx * 0.005;
        this.mapTilt = limit(this.mapTilt + dy * 0.003, 0.2, 0.94);
      } else {
        const scale = 1 / Math.max(90, this.localGeometry().r);
        Object.assign(this, turn(this, dx * scale, dy * scale));
      }
    });
    const end = (e, cancel) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      if (!cancel && !e.defaultPrevented && !this.dragged && p.hit)
        this.onBody(p.hit);
    };
    el.addEventListener("pointerup", (e) => end(e, false));
    el.addEventListener("pointercancel", (e) => end(e, true));
  }
  pinchDistance() {
    const [a, b] = this.pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  localGeometry() {
    const mobile = this.w <= 540,
      compact = this.w <= 760;
    if (this.shower)
      return {
        x: this.w * (mobile ? 0.75 : 0.752),
        y: this.h * (mobile ? 0.37 : 0.695),
        r:
          Math.min(
            this.w * (mobile ? 0.16 : 0.145),
            this.h * (mobile ? 0.105 : 0.208),
          ) * this.close,
      };
    const r = mobile
      ? Math.min(this.w * 0.28, this.h * 0.189)
      : compact
        ? Math.min(this.w * 0.226, this.h * 0.32)
        : Math.min(this.w * 0.197, this.h * 0.367);
    const { outer } = figure(this.body.id);
    const shortWide = !mobile && this.h < 380 && this.w / this.h > 1.6;
    // Reserve room for the full ring ellipse, even at polar inclinations.
    const span = mobile
      ? Math.min(1.52 * r, this.h * 0.235)
      : Math.min(1.52 * r, this.h * 0.46);
    return {
      x: this.w * (mobile ? 0.5 : shortWide ? 0.663 : compact ? 0.63 : 0.602),
      y:
        this.h *
        (mobile
          ? outer
            ? 0.303
            : 0.285
          : shortWide
            ? 0.48
            : compact
              ? 0.432
              : 0.495),
      r: (outer ? span / outer : r) * this.close,
    };
  }
  mapGeometry() {
    const small = this.w <= 540,
      middle = this.w <= 760,
      shortWide = !small && this.h < 380 && this.w / this.h > 1.6;
    return {
      x: this.w * (small ? 0.5 : shortWide ? 0.655 : middle ? 0.58 : 0.603),
      y: this.h * (small ? 0.31 : 0.49),
      radius: small
        ? Math.min(this.w * 0.435, this.h * 0.269)
        : Math.min(this.w * (middle ? 0.38 : 0.345), this.h * 0.59),
    };
  }
  project(point, body, index, geometry) {
    const unit =
      ((0.15 + 0.85 * (index / Math.max(1, this.system.planets.length - 1))) *
        geometry.radius) /
      body.distanceAU;
    const co = Math.cos(this.mapYaw),
      si = Math.sin(this.mapYaw);
    return {
      x: geometry.x + (point.x * co - point.y * si) * unit,
      y:
        geometry.y -
        ((point.x * si + point.y * co) * this.mapTilt + point.z * 0.65) * unit,
    };
  }
  pathPoint(geom, phase) {
    const a = -0.31,
      dx = geom.r * 1.7 * Math.cos(phase),
      dy = geom.r * 0.595 * Math.sin(phase);
    return {
      x: geom.x + dx * Math.cos(a) - dy * Math.sin(a),
      y: geom.y + dx * Math.sin(a) + dy * Math.cos(a),
    };
  }
  drawLocal(geom, t, epoch) {
    const ctx = this.ctx,
      amp = 1 - t,
      w = this.w,
      h = this.h;
    if (this.shower) return;
    if (this.orbits && amp > 0.005) {
      ctx.save();
      ctx.globalAlpha = amp;
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = "rgba(194,163,112,.23)";
      ctx.beginPath();
      ctx.moveTo(-w * 0.05, geom.y + h * 0.43);
      ctx.bezierCurveTo(
        w * 0.25,
        geom.y + h * 0.31,
        w * 0.74,
        geom.y - h * 0.02,
        w * 1.12,
        geom.y - h * 0.51,
      );
      ctx.stroke();
      if (this.body.id === "earth") {
        const stroke = ctx.createLinearGradient(
          geom.x - geom.r,
          geom.y + geom.r,
          geom.x + geom.r,
          geom.y - geom.r,
        );
        stroke.addColorStop(0, "rgba(204,169,121,.48)");
        stroke.addColorStop(0.56, "rgba(181,174,160,.40)");
        stroke.addColorStop(1, "rgba(201,184,155,.63)");
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(
          geom.x,
          geom.y,
          geom.r * 1.7,
          geom.r * 0.595,
          -0.31,
          0,
          TAU,
        );
        ctx.stroke();
        if (this.labels && this.w > 760) {
          const pt = this.pathPoint(geom, 1.42);
          ctx.save();
          ctx.translate(pt.x, pt.y + 13);
          ctx.rotate(-0.29);
          ctx.font = "8px ui-monospace, Menlo, monospace";
          ctx.fillStyle = "#b8ac9490";
          ctx.fillText("L U N A R   O R B I T", 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    if (this.body.id === "earth" && amp > 0.01) {
      const position = this.pathPoint(
        geom,
        -0.47 + ((epoch - this.startEpoch) * TAU) / (27.32 * 86400000),
      );
      const radius = geom.r * 0.104;
      this.globes.render(
        ctx,
        moon,
        position.x,
        position.y,
        radius,
        0.21,
        0.05,
        amp,
      );
      if (!this.inLibrary && amp > 0.65)
        this.hit(moon, position.x, position.y, radius);
      if (!this.inLibrary && this.labels && amp > 0.65)
        this.tag(
          "moon",
          "Moon",
          position.x + radius + 6,
          position.y,
          false,
          false,
        );
    }
  }
  positions(now) {
    if (
      this.cachedSystem === this.system.id &&
      Math.abs(now - this.cacheDate) < 700
    )
      return this.cachedPositions;
    this.cachedSystem = this.system.id;
    this.cacheDate = now;
    this.cachedPositions = this.system.planets.map((p) =>
      this.system.id === "sol"
        ? orbitalPosition(p.id, now)
        : exoplanetPosition(p, now),
    );
    return this.cachedPositions;
  }
  drawMapLines(m, t, now) {
    if (t < 0.001 || !this.orbits) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.lineWidth = 0.8;
    this.system.planets.forEach((p, i) => {
      const day = Math.floor(now / 86400000);
      if (this.orbitCache.get(p.id)?.day !== day) {
        const path =
          this.system.id === "sol"
            ? orbitPath(p.id, 120, now)
            : Array.from({ length: 121 }, (_, k) => ({
                x: Math.cos((k * TAU) / 120) * p.distanceAU,
                y: Math.sin((k * TAU) / 120) * p.distanceAU,
                z: 0,
              }));
        this.orbitCache.set(p.id, { day, path });
      }
      const highlighted = p.id === this.highlightId;
      ctx.lineWidth = highlighted ? 2 : 0.8;
      ctx.strokeStyle = highlighted
        ? "#ffd19b"
        : p.id === this.body.id
          ? "#c89f6c99"
          : "#a7b0bd54";
      ctx.beginPath();
      this.orbitCache.get(p.id).path.forEach((v, j) => {
        const q = this.project(v, p, i, m);
        if (j) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      ctx.stroke();
    });
    ctx.restore();
  }
  drawSky(now, t, epoch) {
    const ctx = this.ctx;
    for (const star of stars) {
      const x = (star.x * this.w + this.mapYaw * 0.6 + this.w) % this.w,
        y = star.y * this.h;
      ctx.fillStyle =
        "rgba(211,224,246," +
        star.alpha * (0.85 + 0.15 * Math.sin(now * 0.0004 + star.phase)) +
        ")";
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, TAU);
      ctx.fill();
      if (star.radius > 1.115 && star.alpha > 0.62) {
        ctx.fillRect(x - 2.1, y, 4.2, 0.5);
        ctx.fillRect(x, y - 2.1, 0.5, 4.2);
      }
    }
    if (t > 0.7 || this.body.id !== "earth") return;
    const utcDay = Math.floor(epoch / 86400000);
    if (utcDay !== this.activeDay) {
      this.activeDay = utcDay;
      this.active = activeShowers(epoch);
    }
    const shower = this.shower || this.active[0],
      focused = !!this.shower;
    const mobile = this.w <= 540;
    const origin = {
      x:
        this.w *
        ((mobile ? 0.36 : 0.56) +
          0.095 * Math.sin(((shower?.ra || 120) * Math.PI) / 180)),
      y: this.h * ((mobile ? 0.16 : 0.3) - (0.11 * (shower?.dec || 20)) / 90),
    };
    if (focused) {
      ctx.save();
      ctx.translate(origin.x, origin.y);
      ctx.strokeStyle = "#e8b776aa";
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, a + 0.18, a + 1.16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffe1b5";
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, TAU);
      ctx.fill();
      if (this.labels) {
        ctx.font = "10px ui-monospace,Menlo,monospace";
        ctx.fillStyle = "#e6bd8a";
        ctx.fillText(shower.radiant.toUpperCase() + " RADIANT", 24, -3);
        ctx.font = "9px ui-monospace,Menlo,monospace";
        ctx.fillStyle = "#a6adb7";
        ctx.fillText("RA " + shower.ra + "°  DEC " + shower.dec + "°", 24, 11);
      }
      ctx.restore();
    }
    if (this.reduced.matches) return;
    if (now >= this.nextMeteor) {
      const launch = random() * TAU,
        offset = 24 + random() * Math.min(this.w, this.h) * 0.28;
      const sx = focused
        ? origin.x + Math.cos(launch) * offset
        : (0.12 + random() * 0.75) * this.w;
      const sy = focused
        ? origin.y + Math.sin(launch) * offset
        : (0.03 + random() * 0.54) * this.h;
      const angle = shower
        ? Math.atan2(sy - origin.y, sx - origin.x)
        : 2.57 + random() * 0.24;
      this.meteors.push({
        x: sx,
        y: sy,
        dx: Math.cos(angle),
        dy: Math.sin(angle),
        start: now,
        len: (focused ? 55 : 35) + random() * 50,
        life: shower
          ? Math.max(480, 1250 - shower.speedKmS * 6) + random() * 220
          : 770 + random() * 350,
      });
      this.nextMeteor =
        now +
        (focused ? 200 : shower ? 2400 : 6200) +
        random() * (focused ? 530 : 4300);
    }
    this.meteors = this.meteors.filter((m) => now - m.start < m.life);
    ctx.save();
    for (const m of this.meteors) {
      const elapsed = (now - m.start) / m.life,
        travel = elapsed * m.len * 2,
        x = m.x + travel * m.dx,
        y = m.y + travel * m.dy;
      const tailX = x - m.len * m.dx,
        tailY = y - m.len * m.dy,
        gradient = ctx.createLinearGradient(tailX, tailY, x, y);
      gradient.addColorStop(0, "rgba(200,210,242,0)");
      gradient.addColorStop(0.77, "rgba(198,217,247,.38)");
      gradient.addColorStop(1, "#f3f4ff");
      ctx.globalAlpha = Math.sin(Math.PI * elapsed) * (1 - t) * 0.85;
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = "#f1f6ff";
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  tag(id, name, x, y, major, map, clickable = true) {
    const key = "label-" + id;
    this.used.add(key);
    let el = this.tagNodes.get(key);
    if (!el) {
      el = document.createElement("span");
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<span class="leader"></span><span></span>';
      el.lastChild.textContent = name;
      if (clickable) {
        el.addEventListener("click", () => this.onBody(id));
        el.dataset.planet = id;
      } else el.style.pointerEvents = "none";
      this.tags.append(el);
      this.tagNodes.set(key, el);
    }
    const width = name.length * 7 + (map ? 10 : this.w < 540 ? 24 : 50),
      flip = !map && x + width > this.w - 8;
    if (flip) x -= width + Math.max(15, this.w * 0.028);
    el.hidden = false;
    el.className =
      "body-tag" +
      (flip ? " label-left" : "") +
      (major ? " major" : "") +
      (map ? " map-tag" : "");
    el.toggleAttribute(
      "data-highlighted",
      clickable && this.highlightId === id,
    );
    el.style.left = x + "px";
    el.style.top = y + "px";
  }
  placeMapLabels(labels, geometry) {
    const height = this.w > 760 ? 20 : 18;
    // Protect the visible planets and the camera toolbar before placing any names.
    const occupied = labels.map(({ q, radius }) => ({
      x: q.x - radius - 2,
      y: q.y - radius - 2,
      w: 2 * radius + 4,
      h: 2 * radius + 4,
    }));
    const sunRadius = Math.max(10, geometry.radius * 0.06);
    occupied.push({
      x: geometry.x - sunRadius,
      y: geometry.y - sunRadius,
      w: 2 * sunRadius,
      h: 2 * sunRadius,
    });
    if (!this.toolBounds) {
      const toolbar = this.el
        .querySelector(".view-tools")
        .getBoundingClientRect();
      const scene = this.el.getBoundingClientRect();
      this.toolBounds = {
        x: toolbar.x - scene.x - 4,
        y: toolbar.y - scene.y - 4,
        w: toolbar.width + 8,
        h: toolbar.height + 8,
      };
    }
    occupied.push(this.toolBounds);
    for (const { body, q, radius } of labels) {
      const width =
        Math.ceil(body.name.length * (this.w > 760 ? 8.5 : 7.3)) + 9;
      const gap = radius + 4;
      let best,
        smallestOverlap = Infinity;
      for (const dy of [
        0,
        -height,
        height,
        -height * 2,
        height * 2,
        -height * 3,
        height * 3,
      ]) {
        for (const left of [q.x + gap, q.x - gap - width]) {
          const x = limit(left, 3, this.w - width - 3),
            y = limit(q.y - height / 2 + dy, 3, this.h - height - 3);
          let overlap = 0;
          for (const box of occupied) {
            overlap +=
              Math.max(
                0,
                Math.min(x + width, box.x + box.w) - Math.max(x, box.x),
              ) *
              Math.max(
                0,
                Math.min(y + height, box.y + box.h) - Math.max(y, box.y),
              );
          }
          if (overlap < smallestOverlap) {
            best = { x, y, w: width, h: height };
            smallestOverlap = overlap;
          }
          if (!overlap) break;
        }
        if (!smallestOverlap) break;
      }
      occupied.push(best);
      this.tag(
        body.id,
        body.name,
        best.x,
        best.y + height / 2,
        body.id === this.body.id,
        true,
      );
    }
  }
  hit(body, x, y, r) {
    const key = "hit-" + body.id;
    this.used.add(key);
    let el = this.tagNodes.get(key);
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      // Native pointer capture handles clicks after a drag check. Keyboard
      // activation and assistive clicks arrive without pointer coordinates.
      el.addEventListener("click", (e) => {
        if (e.detail === 0) this.onBody(body.id);
      });
      el.className = "hit";
      el.dataset.id = body.id;
      el.dataset.planet = body.id;
      this.tags.prepend(el);
      this.tagNodes.set(key, el);
    }
    const detail =
      body.id === "moon" ||
      body.id === "sun" ||
      body.id.endsWith("-star") ||
      this.profile;
    const hint = detail
      ? "Info about " + body.name
      : "Open " + body.name + " profile";
    if (el.getAttribute("aria-label") !== hint) {
      el.setAttribute("aria-label", hint);
    }
    el.toggleAttribute("data-highlighted", this.highlightId === body.id);
    ringTarget(
      el,
      body.id,
      this.lat,
      this.roll,
      r > 28 && this.z < 0.5 && body === this.body,
    );
    const area = Math.max(this.z > 0.6 ? 16 : 19, r);
    el.hidden = false;
    el.style.left = x - area + "px";
    el.style.top = y - area + "px";
    el.style.width = el.style.height = area * 2 + "px";
  }
  frame(now) {
    requestAnimationFrame((stamp) => this.frame(stamp));
    if (document.hidden || this.w < 2) return;
    if (this.swing) {
      const { start, lat, roll, opening, delta } = this.swing;
      const k = this.reduced.matches
        ? 1
        : smooth(limit((now - start) / 850, 0, 1));
      this.lat = mix(lat, opening, k);
      this.roll = roll + delta * k;
      if (k === 1) this.swing = null;
    }
    const moving =
      this.swing ||
      Math.abs(this.z - this.target) > 0.001 ||
      this.pointers.size ||
      Math.abs(this.close - this.targetClose) > 0.001 ||
      this.entry < 1;
    // Match Deep Sky's idle cadence. Leave a little headroom for jitter
    // so two near-16.7 ms callbacks do not routinely cost a third refresh.
    if (
      now - this.prevFrame <
      (moving ? 14 : this.inLibrary ? 180 : this.reduced.matches ? 185 : 32)
    )
      return;
    const dt = Math.min(90, now - this.prevFrame);
    this.prevFrame = now;
    const factor = this.reduced.matches ? 1 : 1 - Math.exp(-dt * 0.0073);
    this.z = mix(this.z, this.target, factor);
    this.close = mix(this.close, this.targetClose, factor);
    this.entry = Math.min(1, this.entry + dt / 850);
    const t = smooth(this.z),
      l = this.localGeometry(),
      m = this.mapGeometry(),
      ctx = this.ctx,
      epoch = this.simulation.now();
    l.r *= 0.93 + 0.07 * smooth(this.entry);
    const entryOpacity = 0.2 + 0.8 * smooth(this.entry);
    this.used = new Set();
    ctx.clearRect(0, 0, this.w, this.h);
    this.globes.start(this.w, this.h, this.ratio);
    if (this.simulation.rate !== 0) this.skyTime += dt;
    this.drawSky(this.skyTime, t, epoch);
    const mapPositions = t > 0.001 ? this.positions(epoch) : null;
    const activeIndex = this.system.planets.indexOf(this.body);
    const destination = mapPositions
      ? this.project(mapPositions[activeIndex], this.body, activeIndex, m)
      : l;
    const mapRadius = 3.4 + Math.sqrt(this.body.diameterKm / 12756) * 2.05;
    const x = mix(l.x, destination.x, t);
    const y = mix(l.y, destination.y, t);
    const r = l.r * Math.pow(mapRadius / l.r, t);
    this.drawLocal({ x, y, r }, t, epoch);
    this.drawMapLines(m, t, epoch);
    const labels = [];
    if (t > 0.001) {
      const star =
        this.system.id === "sol" ? sun : { ...sun, color: this.system.color };
      this.globes.render(
        ctx,
        star,
        m.x,
        m.y,
        Math.max(10, m.radius * 0.06) * t,
        0.4,
        0.1,
        t,
      );
      if (t > 0.75 && !this.inLibrary) {
        const host =
          this.system.id === "sol"
            ? sun
            : { id: this.system.id + "-star", name: this.system.name };
        const radius = Math.max(10, m.radius * 0.06);
        this.hit(host, m.x, m.y, radius);
        labels.push({ body: host, q: { x: m.x, y: m.y }, radius });
      }
      this.system.planets.forEach((body, i) => {
        const q = this.project(mapPositions[i], body, i, m),
          isCurrent = body.id === this.body.id;
        const radius = 3.4 + Math.sqrt(body.diameterKm / 12756) * 2.05;
        if (isCurrent) {
          labels.push({ body, q, radius });
          return;
        }
        this.globes.render(
          ctx,
          body,
          q.x,
          q.y,
          radius * (0.5 + t * 0.5),
          0.35,
          0.2,
          t,
        );
        if (t > 0.75 && !this.inLibrary) {
          this.hit(body, q.x, q.y, radius);
          labels.push({ body, q, radius });
        }
      });
      if (this.labels && t > 0.75 && !this.inLibrary) {
        this.placeMapLabels(labels, m);
      }
    }
    const rotation =
      ((epoch - this.startEpoch) * TAU) /
      ((this.body.rotationHours || 25) * 3600000);
    this.globes.render(
      ctx,
      this.body,
      x,
      y,
      r,
      this.yaw + rotation,
      this.lat,
      entryOpacity,
      this.roll,
    );
    if (!this.inLibrary) {
      this.hit(this.body, x, y, r);
      if (this.labels && t < 0.42) {
        const tight = this.w <= 540;
        this.tag(
          this.body.id,
          this.body.name,
          tight
            ? Math.min(
                x + r * 0.56 + 5,
                this.w - 78 - this.body.name.length * 6.6,
              )
            : x + r * 0.9 + 5,
          y + r * (tight ? 0.84 : 0.405),
          true,
          false,
        );
      }
    }
    for (const [key, el] of this.tagNodes)
      if (!this.used.has(key)) el.hidden = true;
    this.onDraw?.(now);
  }
}
