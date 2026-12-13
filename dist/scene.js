import { figure, turn, homePose, ringTarget } from "./orientation.js";
import {
  modelNotice,
  showModelNotice,
  textureNotice,
} from "./model-loading.js";
import { Globes, drawMiniature } from "./globes.js";
import { objects } from "./cosmic-objects.js";
import { drawSmall } from "./model-view.js";
import { drawStellarMini } from "./stellar-disc.js";
import {
  satelliteTracks,
  systemCamera,
  systemPose,
  planetPose,
  reorient,
  viewVector,
} from "./orbit-camera.js";
import { hostStyle } from "./identities.js";
import { createEncounters } from "./small-encounters.js";
import { drawTrails, trailAt, drawStarField } from "./explorer-sky.js";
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
const sun = { id: "sun", name: "Sun", color: "#ffc879" };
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
    this.modelNotice = modelNotice(el, () => this.globes.retry(this.body));
    this.textureNotice = textureNotice(
      el.querySelector("#hero"),
      () => this.globes.retry(this.body, true),
      el,
    );
    this.tags = el.querySelector("#tags");
    this.system = localSystem;
    this.body = PLANETS[2];
    this.z = 0;
    this.target = 0;
    this.close = 1;
    this.targetClose = 1;
    Object.assign(this, homePose(this.body.id));
    this.mapPose = systemPose(localSystem);
    this.front = el.querySelector("#foreground").getContext("2d");
    this.encounters = createEncounters();
    this.shift = { x: 0, y: 0 };
    this.pan = { x: 0, y: 0 };
    this.events = [];
    this.sequence = 0;
    this.trails = [];
    this.hoveredTrail = null;
    this.zoomLabel = el.querySelector("#camera-value");
    this.zoomOut = el.querySelector("#zoom-out");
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
    this.front.canvas.width = this.canvas.width;
    this.front.canvas.height = this.canvas.height;
    this.front.setTransform(
      this.canvas.width / this.w,
      0,
      0,
      this.canvas.height / this.h,
      0,
      0,
    );
    this.shift = { x: 0, y: 0 };
    this.pan = { x: 0, y: 0 };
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
    const different = system.id !== this.system.id;
    const changed = body.id !== this.body.id || different;
    const wasMap = this.target >= 0.53;
    if (different) this.mapPose = systemPose(system);
    else if (!wasMap && isMap) this.alignSystem();
    if (!different && wasMap && !isMap)
      Object.assign(
        this,
        planetPose(body.id, this.mapPose, systemPose(system)),
      );
    else if (changed) Object.assign(this, homePose(body.id));
    if (isMap && !wasMap) this.mapEnteredAt = performance.now();
    this.toolBounds = null;
    this.swing = null;
    if (changed || isMap !== this.target >= 0.53 || !!shower !== !!this.shower)
      this.centerLens();
    if (shower !== this.shower || changed) {
      this.meteors = [];
      this.events = [];
      this.trails = [];
      this.hoveredTrail = null;
    }
    this.system = system;
    this.body = body;
    this.profile = profile;
    this.shower = shower;
    this.target = isMap ? 1 : 0;
    if (changed) {
      this.entry = this.reduced.matches ? 1 : 0;
      this.meteors = [];
    }
    if (shower) {
      this.nextMeteor = this.skyTime + 380;
    }
  }

  alignSystem() {
    this.mapPose = reorient(
      systemPose(this.system),
      this,
      homePose(this.body.id),
    );
  }
  centerLens() {
    this.close = this.targetClose = 1;
    this.shift = { x: 0, y: 0 };
    this.pan = { x: 0, y: 0 };
  }
  zoom(delta, anchor = null) {
    if (this.inLibrary) return;
    const map = this.target >= 0.53;
    if (this.targetClose <= 1.001 && delta > 0) {
      const now = performance.now();
      // Require a fresh gesture after a flight so wheel momentum cannot
      // jump straight across the system. Explicit controls always work.
      const continued = anchor && now - (this.lastScroll ?? -Infinity) < 260;
      this.lastScroll = now;
      if (
        map &&
        anchor &&
        (now - this.mapEnteredAt < 700 || (continued && this.coasting))
      ) {
        this.coasting = true;
        return;
      }
      this.coasting = false;
      this.pull = (continued ? this.pull || 0 : 0) + delta;
      if (this.pull < (map ? 0.16 : 0.105)) return;
      this.pull = 0;
      if (map) {
        this.onZoom(2);
        return;
      }
      if (this.shower) {
        this.onZoom(0);
        return;
      }
      this.swing = null;
      this.alignSystem();
      this.centerLens();
      this.target = 1;
      this.mapEnteredAt = now;
      this.onZoom(1);
      return;
    }
    this.pull = 0;
    const z = this.targetClose;
    const next = limit(z * Math.exp(-delta * 1.06), 1, map ? 6 : 4.5);
    if (z === next) return;
    const center = map ? this.mapGeometry() : this.localGeometry();
    for (const k of ["x", "y"]) {
      const base = center[k] - this.shift[k];
      const relative = anchor ? anchor[k] - base : 0;
      this.pan[k] = relative + ((this.pan[k] - relative) * next) / z;
    }
    this.targetClose = next;
    this.boundPan();
  }
  boundPan() {
    const base =
      this.target >= 0.53 ? this.mapGeometry() : this.localGeometry();
    const distance =
      ((base.radius || base.r) / this.close) * (this.target >= 0.53 ? 1 : 1.6);
    const max = distance * (this.targetClose - 1);
    for (const k of ["x", "y"]) this.pan[k] = limit(this.pan[k], -max, max);
  }
  rotate(dx, dy) {
    this.swing = null;
    if (this.target >= 0.53) this.mapPose = turn(this.mapPose, dx, dy);
    else Object.assign(this, turn(this, dx, dy));
  }
  reset(isMap) {
    this.target = isMap ? 1 : 0;
    this.swing = null;
    Object.assign(this, homePose(this.body.id));
    this.mapPose = systemPose(this.system);
    this.centerLens();
  }
  viewRings(mode) {
    const map = this.target >= 0.53,
      pose = map ? this.mapPose : this;
    const initial = map ? systemPose(this.system) : homePose(this.body.id);
    const opening =
      mode === "pole"
        ? Math.PI / 2 - 0.001
        : mode === "edge"
          ? 0.013
          : initial.lat;
    const heading = mode === "home" ? initial.roll : 0;
    const delta = heading - pose.roll;
    this.swing = {
      start: performance.now(),
      lat: pose.lat,
      roll: pose.roll,
      map,
      opening,
      delta: Math.atan2(Math.sin(delta), Math.cos(delta)),
    };
    this.targetClose = 1;
    this.pan = { x: 0, y: 0 };
  }
  bind() {
    const el = this.el;
    const skip = (e) =>
      this.inLibrary ||
      e.target.closest(
        ".hero button,.hero .object-scale,.hero .intro,#angle,#system-crumb,.scene-footer,.view-tools,.profile-extra,.library,.hero a,.orbit-actions,.model-notice",
      );
    const point = (e) => {
      const b = el.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    el.addEventListener(
      "wheel",
      (e) => {
        if (skip(e)) return;
        e.preventDefault();
        this.zoom(
          limit(e.deltaY * (e.deltaMode === 1 ? 0.025 : 0.0018), -0.32, 0.32),
          point(e),
        );
      },
      { passive: false },
    );
    el.addEventListener("pointerdown", (e) => {
      if (skip(e) || e.button !== 0) return;
      this.swing = null;
      const here = point(e);
      this.pointers.set(e.pointerId, {
        ...here,
        here,
        pan: e.shiftKey || e.altKey,
        hit: this.pickObject(e.target, here),
        label: !!e.target.closest(".body-tag"),
        trace: trailAt(this.trails, here, e.pointerType === "mouse" ? 8 : 17),
      });
      this.dragged = this.pointers.size > 1;
      if (this.dragged) this.pinch = this.pinchDistance();
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointerleave", () => {
      this.hoveredTrail = null;
      this.encounters.hover(-999, -999, 0);
      el.classList.remove("aiming");
    });
    el.addEventListener("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p && (e.pointerType !== "mouse" || skip(e))) return;
      const at = point(e);
      if (!p) {
        this.hoveredTrail = trailAt(this.trails, at, 10);
        const belt = this.hasBelt && this.encounters.hover(at.x, at.y, 7);
        el.classList.toggle("aiming", !!(this.hoveredTrail || belt));
        return;
      }
      const dx = at.x - p.x,
        dy = at.y - p.y;
      p.x = at.x;
      p.y = at.y;
      if (this.pointers.size === 2) {
        const d = this.pinchDistance(),
          [a, b] = this.pointers.values();
        if (d > 0 && this.pinch > 0)
          this.zoom(Math.log(this.pinch / d) / 1.06, {
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
          });
        this.pan.x += dx / 2;
        this.pan.y += dy / 2;
        this.boundPan();
        this.pinch = d;
        return;
      }
      if (Math.hypot(at.x - p.here.x, at.y - p.here.y) > 4) this.dragged = true;
      if (!this.dragged) return;
      if (p.pan) {
        this.pan.x += dx;
        this.pan.y += dy;
        this.boundPan();
      } else {
        const scale =
          1 /
          Math.max(
            84,
            this.target >= 0.53
              ? this.mapGeometry().radius * 0.74
              : this.localGeometry().r,
          );
        this.rotate(dx * scale, dy * scale);
      }
    });
    const end = (e, cancel) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      if (cancel || e.defaultPrevented || this.dragged) return;
      const disk = this.centers.find(
        (d) =>
          d.id === p.hit &&
          !d.sky &&
          Math.hypot(d.x - p.here.x, d.y - p.here.y) <= d.r,
      );
      if (disk || p.label) {
        this.onBody(p.hit);
        return;
      }
      if (p.trace) {
        this.encounters.meteor(p.trace);
        return;
      }
      if (this.hasBelt && this.encounters.pick(p.here.x, p.here.y, 2.5)) return;
      if (p.hit && !this.skyKeys?.has(p.hit)) {
        this.onBody(p.hit);
        return;
      }
      if (
        this.hasBelt &&
        this.encounters.pick(
          p.here.x,
          p.here.y,
          e.pointerType === "mouse" ? 9 : 15,
        )
      )
        return;
      if (p.hit) this.onBody(p.hit);
    };
    el.addEventListener("pointerup", (e) => end(e, false));
    el.addEventListener("pointercancel", (e) => end(e, true));
    el.addEventListener("lostpointercapture", (e) => end(e, true));
  }
  pickObject(target, at) {
    const label = target.closest(".body-tag")?.dataset.planet;
    if (label) return label;
    // Prefer the closest drawn disk to oversized touch padding.
    let best,
      score = Infinity;
    for (const hit of this.centers || []) {
      const d = Math.hypot(at.x - hit.x, at.y - hit.y);
      if (d > hit.area) continue;
      const s =
        (hit.sky ? 200 : 0) +
        (d <= hit.r ? -100 - (hit.order || 0) : 0) +
        d / (hit.r || 1);
      if (s < score) {
        best = hit.id;
        score = s;
      }
    }
    return best || target.closest(".hit")?.dataset.id;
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
        x: this.w * (mobile ? 0.75 : 0.752) + this.shift.x,
        y: this.h * (mobile ? 0.37 : 0.695) + this.shift.y,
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
      x:
        this.w * (mobile ? 0.5 : shortWide ? 0.663 : compact ? 0.63 : 0.602) +
        this.shift.x,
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
                : 0.495) +
        this.shift.y,
      r:
        (outer ? span / outer : r) *
        this.close *
        ({
          mars: 0.85,
          jupiter: 0.91,
          saturn: 0.87,
          uranus: 0.92,
          neptune: 0.93,
        }[this.body.id] || 1),
    };
  }
  mapGeometry() {
    const small = this.w <= 540,
      middle = this.w <= 760,
      shortWide = !small && this.h < 380 && this.w / this.h > 1.6;
    return {
      x:
        this.w * (small ? 0.5 : shortWide ? 0.655 : middle ? 0.58 : 0.603) +
        this.shift.x,
      y: this.h * (small ? 0.31 : 0.49) + this.shift.y,
      radius:
        this.close *
        (small
          ? Math.min(this.w * 0.435, this.h * 0.269)
          : Math.min(this.w * (middle ? 0.38 : 0.345), this.h * 0.59)),
    };
  }
  drawLocal(geom, t, epoch, front) {
    if (this.shower || t > 0.98) {
      // Label collision checks also run on direct shower visits, when no
      // local satellite pass has run. Discard any prior planet's tracks.
      if (!front && this.tracks?.length !== 0) this.tracks = [];
      return;
    }
    const ctx = front ? this.front : this.ctx;
    const amp = 1 - t;
    if (!front) this.tracks = satelliteTracks(this.body.id, this, geom, epoch);
    ctx.save();
    ctx.globalAlpha = amp;
    const { x, y, r } = geom;
    if (this.orbits && !front) {
      // A tangent to the planet's path through its local region.
      const axis = viewVector(this, { x: 0.78, y: 0.55, z: 0.3 });
      const dir = Math.atan2(axis.y, axis.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dir);
      ctx.strokeStyle = "rgba(230,185,125,.24)";
      ctx.beginPath();
      ctx.moveTo(-this.w * 2, r * 1.6);
      ctx.quadraticCurveTo(0, -r * 1.6, this.w * 2, r * 1.6);
      ctx.stroke();
      ctx.restore();
    }
    for (const track of this.tracks) {
      const { id, path, depth, radius } = track,
        body = objects.get(id);
      const highlight = this.highlightId === id;
      if (this.orbits) {
        ctx.lineWidth = highlight ? 1.8 : 0.95;
        ctx.strokeStyle = highlight
          ? "#ffcf88"
          : front
            ? "#ffd49c88"
            : "#e8c49d50";
        ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
          const q = path[i];
          if (!i || q.depth >= 0 !== front) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
      }
      if (depth >= 0 !== front) continue;
      const dist = Math.hypot(track.x - x, track.y - y);
      const behind = !front && dist + radius < r;
      if (!behind) {
        const pose = planetPose(id, this, homePose(this.body.id));
        pose.yaw +=
          (TAU * (epoch - this.startEpoch)) / (body.period * 86400000);
        // Both passes use the corresponding camera. The foreground canvas
        // lets a textured satellite pass in front of the larger WebGL globe.
        if (id === "moon")
          drawMiniature(ctx, body.body, track.x, track.y, radius, pose);
        else
          drawSmall(
            ctx,
            body,
            track.x,
            track.y,
            radius,
            pose,
            this.skyTime / 1000,
          );
      }
      if (this.inLibrary || amp < 0.7) continue;
      if (!behind && this.inBounds(track, radius))
        this.hit(body, track.x, track.y, radius, false, front ? 5 : 2);
    }
    ctx.restore();
    if (front && this.labels && amp > 0.7 && !this.inLibrary)
      this.moonLabels(geom);
  }
  inBounds(q, r = 0) {
    return q.x > -r && q.y > -r && q.x < this.w + r && q.y < this.h + r;
  }
  moonLabels(g) {
    const used = [];
    for (const m of this.tracks) {
      const body = objects.get(m.id),
        width = body.name.length * 7.2 + 14;
      const dx = m.x - g.x,
        dy = m.y - g.y;
      let x = m.x + (dx < 0 ? -m.radius - width - 4 : m.radius + 4),
        y = m.y;
      if (x + width > this.w - 9) x = m.x - m.radius - width - 6;
      if (x < 6) x = m.x + m.radius + 6;
      const invisible = m.depth < 0 && Math.hypot(dx, dy) < g.r;
      if (invisible) {
        x = g.x + (dx < 0 ? -g.r - width - 5 : g.r + 5);
      }
      const mobile = this.w <= 540;
      const bottom = mobile ? this.h * 0.52 : this.h - 42;
      const minX = mobile ? 7 : Math.max(this.w * 0.34, 8);
      x = limit(x, minX, this.w - width - 9);
      y = limit(y, 38, bottom);
      // Leave the zoom rail uncovered even when a moon moves off screen.
      if (
        x + width > this.w - (mobile ? 60 : 85) &&
        Math.abs(y - (mobile ? this.h * 0.17 : this.h * 0.5)) < 65
      )
        x = this.w - width - (mobile ? 62 : 87);
      // Find a nearby row clear of other labels and the visible moons.
      const initialY = y;
      for (let i = 0; i <= Math.ceil((bottom - 38) / 20) + 2; i++) {
        const candidate =
          i === 0
            ? initialY
            : initialY + i * 21 <= bottom
              ? initialY + i * 21
              : initialY - (i - Math.floor((bottom - initialY) / 21)) * 21;
        if (candidate < 34) break;
        if (
          used.some(
            (q) =>
              Math.abs(q.y - candidate) < 21 &&
              x < q.x + q.width &&
              x + width > q.x,
          )
        )
          continue;
        if (
          this.tracks.some(
            (q) =>
              Math.abs(q.y - candidate) < q.radius + 11 &&
              x < q.x + q.radius &&
              x + width > q.x - q.radius,
          )
        )
          continue;
        y = candidate;
        break;
      }
      used.push({ x, y, width });
      const side = x > m.x ? x : x + width;
      if (invisible || Math.hypot(side - m.x, y - m.y) > m.radius + 14) {
        const c = this.front;
        c.save();
        c.strokeStyle = "#f0cf9e88";
        if (invisible) c.setLineDash([3, 4]);
        c.beginPath();
        c.moveTo(m.x, m.y);
        c.lineTo(side, y);
        c.stroke();
        c.restore();
      }
      this.tag(body.id, body.name, x, y, this.highlightId === body.id, true);
      const tag = this.tagNodes.get("label-" + m.id);
      tag.classList.add("satellite-label");
      tag.classList.toggle("beyond", !this.inBounds(m));
      tag.classList.toggle("behind", invisible);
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
  drawMapLines(project, t, now) {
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
        const q = project(v, p.distanceAU);
        if (j) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      ctx.stroke();
    });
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
  hit(body, x, y, r, sky = false, order = 3) {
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
      !sky && this.profile && !body.satellite && this.body.id === body.id;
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
    const area = Math.max(
      sky ? 9 : this.z > 0.6 ? 15 : body.satellite ? 21 : 19,
      r,
    );
    this.centers.push({ id: body.id, x, y, r, area, sky, order });
    el.classList.toggle("star-hit", sky);
    el.style.zIndex = String(order);
    el.hidden = false;
    el.style.left = x - area + "px";
    el.style.top = y - area + "px";
    el.style.width = el.style.height = area * 2 + "px";
  }
  frame(now) {
    requestAnimationFrame((stamp) => this.frame(stamp));
    if (
      document.hidden ||
      this.w < 2 ||
      document.querySelector(".enc-dialog[open]")
    )
      return;
    if (this.swing) {
      const { start, lat, roll, opening, delta } = this.swing;
      const k = this.reduced.matches
        ? 1
        : smooth(limit((now - start) / 850, 0, 1));
      const pose = this.swing.map ? this.mapPose : this;
      pose.lat = mix(lat, opening, k);
      pose.roll = roll + delta * k;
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
    for (const k of ["x", "y"])
      this.shift[k] = mix(this.shift[k], this.pan[k], factor);
    const scale = this.close.toFixed(1) + "×";
    if (this.zoomLabel.textContent !== scale)
      this.zoomLabel.textContent = scale;
    this.zoomLabel.hidden = this.close < 1.025 || this.inLibrary;
    const title =
      this.targetClose > 1.001
        ? "Zoom out (−)"
        : this.shower
          ? "Return to Earth (−)"
          : this.target >= 0.53
            ? "Zoom out to star systems (−)"
            : "Zoom out to system (−)";
    if (this.zoomOut.title !== title) this.zoomOut.title = title;
    this.front.clearRect(0, 0, this.w, this.h);
    this.centers = [];
    this.skyKeys = new Set();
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
    drawStarField(this, t, this.skyTime);
    if (!this.inLibrary && this.body.id === "earth" && t < 0.7)
      drawTrails(this, this.skyTime, t, epoch);
    else this.trails = [];
    const project = systemCamera(this.system, this.mapPose, {
      x: m.x,
      y: m.y,
      r: m.radius,
    });
    const mapPositions = t > 0.001 ? this.positions(epoch) : null;
    const activeIndex = this.system.planets.indexOf(this.body);
    const destination = mapPositions
      ? project(mapPositions[activeIndex], this.body.distanceAU)
      : l;
    const radiusFor = (body) =>
      (3.3 + Math.sqrt(body.diameterKm / 12756) * 2.14) *
      Math.pow(this.close, 0.6);
    const x = mix(l.x, destination.x, t),
      y = mix(l.y, destination.y, t);
    const r = l.r * Math.pow(radiusFor(this.body) / l.r, t);
    this.drawLocal({ x, y, r }, t, epoch, false);
    this.drawMapLines(project, t, epoch);
    const labels = [];
    this.hasBelt = this.system.id === "sol" && t > 0.7 && !this.inLibrary;
    const focusedVisible = this.inBounds(
      { x, y },
      r * (figure(this.body.id).outer || 1),
    );
    if (mapPositions) {
      if (this.system.id === "sol")
        this.encounters.draw(ctx, epoch, project, t, this.close);
      const host =
        this.system.id === "sol"
          ? sun
          : { id: this.system.id + "-star", name: this.system.name };
      const hostRadius = Math.max(
        8,
        Math.min(m.radius * 0.064, 28 * Math.sqrt(this.close)) *
          Math.pow(hostStyle(this.system).radius, 0.31),
      );
      const initial = systemPose(this.system);
      const bodies = this.system.planets.map((body, i) => ({
        body,
        q: project(mapPositions[i], body.distanceAU),
        radius: radiusFor(body),
      }));
      bodies.push({
        body: host,
        q: { x: m.x, y: m.y, depth: 0 },
        radius: hostRadius,
      });
      bodies.sort((a, b) => a.q.depth - b.q.depth);
      for (const { body, q, radius } of bodies) {
        if (!this.inBounds(q, radius * 2.4)) continue;
        const current = body.id === this.body.id;
        if (body === host)
          drawStellarMini(
            ctx,
            objects.get(host.id),
            q.x,
            q.y,
            hostRadius * t,
            this.mapPose,
            this.skyTime / 1000,
          );
        else if (!current || t > 0.965) {
          const pose = planetPose(body.id, this.mapPose, initial);
          if (body.rotationHours)
            pose.yaw +=
              ((epoch - this.startEpoch) * TAU) /
              (body.rotationHours * 3600000);
          drawMiniature(ctx, body, q.x, q.y, radius * (0.5 + t * 0.5), pose, t);
        }
        if (t > 0.75 && !this.inLibrary && this.inBounds(q)) {
          if (!current || t > 0.965) this.hit(body, q.x, q.y, radius);
          labels.push({ body, q, radius });
        }
      }
      if (this.labels && t > 0.75 && !this.inLibrary)
        this.placeMapLabels(labels, m);
    }
    const rotation = this.body.rotationHours
      ? ((epoch - this.startEpoch) * TAU) / (this.body.rotationHours * 3600000)
      : 0;
    let modelState = "ready";
    if (t <= 0.965 && focusedVisible) {
      modelState = this.globes.render(
        ctx,
        this.body,
        x,
        y,
        r,
        this.yaw + rotation,
        this.lat,
        entryOpacity,
        this.roll,
        t < 0.1,
      );
      if (!this.inLibrary && modelState === "ready") {
        this.hit(this.body, x, y, r);
        if (this.labels && t < 0.42) {
          const tight = this.w <= 540;
          const right = tight
            ? Math.min(
                x + r * 0.56 + 5,
                this.w - 78 - this.body.name.length * 6.6,
              )
            : x + r * 0.9 + 5;
          const yLabel = y + r * (tight ? 0.84 : 0.405);
          const labelFree = !this.tracks.some(
            (m) =>
              Math.abs(m.y - yLabel) < m.radius + 20 &&
              m.x > right - m.radius - 5 &&
              m.x < right + this.body.name.length * 9 + 56 + m.radius,
          );
          if (
            labelFree &&
            yLabel < (tight ? this.h * 0.5 : this.h - 34) &&
            yLabel > 0 &&
            right < this.w - 35
          )
            this.tag(this.body.id, this.body.name, right, yLabel, true, false);
        }
      }
    }
    this.drawLocal({ x, y, r }, t, epoch, true);
    const showStatus = !this.inLibrary && t <= 0.7;
    showModelNotice(
      this.modelNotice,
      showStatus ? modelState : "ready",
      this.body.name + " model",
      l.x,
      l.y,
    );
    showModelNotice(
      this.textureNotice,
      showStatus && focusedVisible && modelState === "ready"
        ? this.globes.detailStatus(this.body)
        : "ready",
      "HD textures",
    );
    for (const [key, el] of this.tagNodes)
      if (!this.used.has(key)) el.hidden = true;
    this.onDraw?.(now);
  }
}
