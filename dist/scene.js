import { onGestureInterruption } from "./touch-button.js";
import { orbitStep } from "./auto-rotate.js";
import { figure, intersections, turn, homePose, ringTarget } from "./orientation.js";
import { wheelMotion, wheelPixels, fineWheel, approach } from "./wheel.js";
import { lensRange, orbitHits, orbitSteps, stepZoom } from "./orbit-focus.js";
import {
  modelNotice,
  showModelNotice,
  textureNotice,
} from "./model-loading.js";
import { closeView, zoomLimit } from "./close-view.js";
import { Globes, drawMiniature } from "./globes.js";
import { objects } from "./cosmic-objects.js";
import {
  drawSmall,
  smallModel,
  retrySmall,
  smallDetailStatus,
} from "./model-view.js";
import { drawOrbitGuide } from "./orbit-guides.js";
import { zoomTarget, approachGeometry, coversPoint, frontDisk } from "./explorer-zoom.js";
import { splitOrbit } from "./deep-projection.js";
import { StellarDisc, drawStellarMini } from "./stellar-disc.js";
import {
  satelliteTracks,
  systemCamera,
  systemPose,
  bodyPose,
  systemFromBody,
  hostFromMoon,
  spinYaw,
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
    this.modelNotice = modelNotice(el, () => this.retryModel(false));
    this.textureNotice = textureNotice(
      el.querySelector("#hero"),
      () => this.retryModel(true),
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
    this.zoomIn = el.querySelector("#zoom-in");
    this.showApproach = closeView(el, el.querySelector("#earth-atmosphere"));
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
    new ResizeObserver(() => {
      // The observer runs after animation callbacks, before compositing.
      // Resize and repaint all three layers together even at reduced motion.
      if (this.size() && this.w > 1 && this.h > 1 && !document.hidden)
        this.paintFrame(performance.now(), 0, false);
    }).observe(el);
    document.fonts.ready.then(() => { this.toolBounds = null; });
    this.bind();
    requestAnimationFrame((now) => this.frame(now));
  }
  retryModel(detail) {
    if (smallModel(this.body)) retrySmall(this.body, detail);
    else this.globes.retry(this.body.body || this.body, detail);
  }
  size() {
    const box = this.el.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1,
      box.width < 600 ? 1.75 : 2, 2200 / Math.max(1, box.width));
    if (this.w === box.width && this.h === box.height && this.ratio === ratio) return false;
    this.wheel?.cancel();
    this.toolBounds = null;
    if (this.approachPoint && this.w && this.h) {
      this.approachPoint = {
        x: this.approachPoint.x * box.width / this.w,
        y: this.approachPoint.y * box.height / this.h,
      };
    }
    this.w = Math.max(1, box.width);
    this.h = Math.max(1, box.height);
    this.ratio = ratio;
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
    return true;
  }
  setView(system, body, isMap, profile, shower = null) {
    this.clearPreview?.();
    this.wheel?.cancel();
    this.pull = 0;
    const different = system.id !== this.system.id;
    const changed = body.id !== this.body.id || different;
    const wasMap = this.target >= 0.53;
    const epoch = this.simulation.now();
    const initial = systemPose(system);
    const fieldStar = body.starType && body.parent !== system.id;
    const fromMap = !different && wasMap && !isMap && !shower && !fieldStar;
    const previous = this.body;
    const previousEpoch = this.moonEpoch;
    this.moonEpoch = body.satellite ? epoch : undefined;
    this.flyIn = null;
    this.mapExit = fromMap
      ? { ...this.mapGeometry(), scale: this.close, shift: this.shift }
      : null;
    if (different) this.mapPose = initial;
    else if (!wasMap && isMap) this.alignSystem();
    if (fromMap || (different && isMap)) {
      Object.assign(this, bodyPose(body.id, this.mapPose, initial, epoch));
    } else if (
      changed &&
      !isMap &&
      !different &&
      previous.id === body.parent &&
      body.satellite
    ) {
      const track = this.tracks?.find((t) => t.id === body.id);
      if (track) {
        this.flyIn = {
          ...track,
          r: track.radius,
          host: previous,
          parentGeometry: this.localGeometry(),
          pose: { yaw: this.yaw, lat: this.lat, roll: this.roll },
        };
        Object.assign(this, track.pose);
      } else Object.assign(this, homePose(body.id));
    } else if (
      changed &&
      previous.satellite &&
      previous.parent === body.id &&
      !isMap
    ) {
      const from = this.localGeometry();
      Object.assign(
        this,
        hostFromMoon(previous.id, this, previousEpoch ?? epoch),
      );
      this.flyIn = { reverse: true, ...from, moon: previous };
    } else if (changed) {
      const hit = this.centers?.find((h) => h.id === body.id);
      if (hit && !isMap && (previous.starType || body.starType))
        this.flyIn = { x: hit.x, y: hit.y, r: hit.r };
      Object.assign(
        this,
        previous.starType && hit
          ? bodyPose(
              body.id,
              systemFromBody(previous.id, this, initial, epoch),
              initial,
              epoch,
            )
          : homePose(body.id),
      );
    }
    this.zoomIntent = null;
    this.zoomLock = performance.now() + (this.reduced.matches ? 0 : 360);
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
    // Route changes must repaint the model and hit areas with the new title,
    // even when reduced motion has put an otherwise static scene at 5 Hz.
    this.viewChanged = true;
    this.profile = profile;
    this.shower = shower;
    this.target = isMap ? 1 : 0;
    if (changed) {
      this.entry = this.reduced.matches || fromMap ? 1 : 0;
      this.meteors = [];
    }
  }

  alignSystem() {
    this.mapPose = systemFromBody(
      this.body.id,
      this,
      systemPose(this.system),
      this.simulation?.now(),
    );
  }
  centerLens() {
    this.wheel?.cancel();
    this.pull = 0;
    this.zoomIntent = null;
    this.approachPoint = null;
    this.close = this.targetClose = 1;
    this.shift = { x: 0, y: 0 };
    this.pan = { x: 0, y: 0 };
  }
  zoom(delta, anchor = null, pointed = "", allowExit = true) {
    if (this.inLibrary) return;
    if (!anchor) this.wheel?.cancel();
    if (delta >= 0) this.zoomIntent = null;
    const map = this.target >= 0.53;
    if (
      anchor &&
      performance.now() < this.zoomLock &&
      (this.flyIn || this.mapExit) &&
      delta < 0
    )
      return;
    if (allowExit && this.targetClose <= 1.001 && delta > 0) {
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
      this.wheel?.cancel();
      if (map) {
        this.onZoom(2);
        return;
      }
      if (this.shower) {
        this.onZoom(0);
        return;
      }
      if (this.body.satellite) {
        this.onZoom(0, this.body.parent);
        return;
      }
      if (this.body.starType && this.body.parent !== this.system.id) {
        this.onZoom(2, "star-chart");
        return;
      }
      this.mapExit = null;
      this.flyIn = null;
      this.swing = null;
      this.alignSystem();
      this.centerLens();
      this.toolBounds = null;
      this.target = 1;
      this.mapEnteredAt = now;
      this.onZoom(1);
      return;
    }
    this.pull = 0;
    const z = this.targetClose;
    const node = objects.get(map ? this.system.id : this.body.id);
    const reference = zoomLimit(node);
    const maxZoom = this.shower ? 6 : lensRange(node, this.w, reference);
    const next = stepZoom(z, limit(z * Math.exp(-delta * 1.06), 1, maxZoom),
      reference, !anchor && !map);
    if (delta < 0 && !this.shower && this.centers && (map || anchor)) {
      const prior = this.zoomIntent;
      const held =
        prior &&
        anchor &&
        performance.now() - prior.time < 450 &&
        Math.hypot(anchor.x - prior.x, anchor.y - prior.y) < 24;
      const favorite = held
        ? prior.id
        : pointed || (!anchor && (this.highlightId || (!this.approachPoint && this.body.id)));
      const path = anchor && !favorite && !held && !frontDisk(this.centers, anchor)
        && this.pathHits(anchor, 6)[0];
      const onPath = held ? prior.path : !!path;
      const snap = held ? prior.snap : path && !this.pointers.size
        ? { x: anchor.x + path.dx, y: anchor.y + path.dy } : null;
      const focus = !onPath && zoomTarget(
        this.centers,
        anchor,
        favorite,
        map,
        next,
        this.body.id,
      );
      this.zoomIntent =
        (focus || onPath) && anchor
          ? { ...anchor, id: focus?.id, path: onPath, snap, time: performance.now() }
          : null;
      if (snap && !this.pointers.size) anchor = snap;
      const gate = focus && anchor ? 1.68 : 2.5;
      if (focus && next >= gate) {
        this.onZoom(0, focus.id);
        return;
      }
    }
    if (z === next) return;
    if (!anchor && this.approachPoint && z > 1) anchor = this.approachPoint;
    const center = map ? this.mapGeometry() : this.localGeometry();
    for (const k of ["x", "y"]) {
      const base = center[k] - this.shift[k];
      const relative = anchor ? anchor[k] - base : 0;
      this.pan[k] = relative + ((this.pan[k] - relative) * next) / z;
    }
    this.approachPoint = next === 1 ? null : anchor;
    this.targetClose = next;
    this.boundPan();
  }
  boundPan() {
    const base =
      this.target >= 0.53 ? this.mapGeometry() : this.localGeometry();
    // The orbit of an outer satellite can extend well beyond the primary.
    const extent = Math.max(1.6, ...(this.tracks || []).map(t =>
      Math.hypot(t.x - base.x, t.y - base.y) / (base.r || base.radius)));
    const distance =
      ((base.radius || base.r) / this.close) * (this.target >= 0.53 ? 1.2 : extent);
    const max = distance * (this.targetClose - 1);
    for (const k of ["x", "y"]) this.pan[k] = limit(this.pan[k], -max, max);
  }
  rotate(dx, dy) {
    this.stopAuto?.();
    this.swing = null;
    if (this.target >= 0.53) this.mapPose = turn(this.mapPose, dx, dy);
    else Object.assign(this, turn(this, dx, dy));
  }
  reset(isMap) {
    this.target = isMap ? 1 : 0;
    this.flyIn = this.mapExit = null;
    this.swing = null;
    Object.assign(this, homePose(this.body.id));
    this.mapPose = systemPose(this.system);
    this.centerLens();
  }
  viewRings(mode) {
    this.wheel?.cancel();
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
  // A pinch or already eased wheel step follows the pointer on this frame.
  // Applying the keyboard animation again here would lag behind by ~600 ms.
  followLens() {
    this.close = this.targetClose;
    this.shift.x = this.pan.x;
    this.shift.y = this.pan.y;
    this.viewChanged = true;
  }
  bind() {
    const el = this.el;
    const skip = (e) =>
      this.inLibrary ||
      e.target.closest(
        ".zoom-choice,.hero-frame.can-scroll,.hero button,.hero .object-scale,.hero .intro,#angle,#system-crumb,.scene-footer,.view-tools,.profile-extra,.library,.hero a,.orbit-actions,.model-notice",
      );
    const point = (e) => {
      const b = el.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    this.wheel = wheelMotion((pixels, { at, id, outward }) => {
      if (this.inLibrary || document.querySelector("dialog:modal")) {
        this.wheel.cancel();
        return;
      }
      // The last fraction of a notch returning to 1× is still part of
      // that notch. Only new input at the boundary may change levels.
      this.zoom(pixels * 0.0018, at, id, outward);
      this.followLens();
    }, { scene: true });
    const interruptWheel = () => this.wheel.cancel();
    document.addEventListener("pointerdown", interruptWheel, true);
    document.addEventListener("keydown", interruptWheel, true);
    onGestureInterruption(() => {
      interruptWheel();
      this.pointers.clear();
      this.dragged = false;
      this.pinch = 0;
    });
    el.addEventListener(
      "wheel",
      (e) => {
        const pixels = wheelPixels(e, this.h);
        if (!pixels || skip(e) || this.pointers.size) return;
        e.preventDefault();
        this.swing = null;
        // Hand over from a key or button zoom at the visible pose.
        this.targetClose = this.close;
        this.pan.x = this.shift.x;
        this.pan.y = this.shift.y;
        const at = point(e);
        this.wheel.push(limit(pixels, -180, 180), {
          at, id: this.zoomPick(e.target, at), outward: this.close <= 1.001,
        }, fineWheel(e));
      },
      { passive: false },
    );
    el.addEventListener("pointerdown", (e) => {
      if (skip(e) || e.button !== 0 || this.pointers.size >= 2) return;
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
      if (this.dragged) {
        this.pinch = this.pinchDistance();
        this.targetClose = this.close;
        Object.assign(this.pan, this.shift);
      }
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
        if (d > 0 && this.pinch > 0) {
          this.zoom(Math.log(this.pinch / d) / 1.06, {
            x: (a.x + b.x - dx) / 2,
            y: (a.y + b.y - dy) / 2,
          });
        }
        this.pan.x += dx / 2;
        this.pan.y += dy / 2;
        this.boundPan();
        this.followLens();
        this.pinch = d;
        return;
      }
      if (Math.hypot(at.x - p.here.x, at.y - p.here.y) > 4) this.dragged = true;
      if (!this.dragged) return;
      if (p.pan) {
        this.pan.x += dx;
        this.pan.y += dy;
        this.boundPan();
        this.followLens();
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
          coversPoint(d, p.here),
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
  pathHits(at, tolerance) {
    if (!this.orbits || this.shower || this.inLibrary || this.flyIn || this.mapExit) return [];
    return orbitHits(this.target >= 0.53 ? this.mapPaths : this.tracks, at, tolerance);
  }
  zoomPick(target, at) {
    const label = target.closest(".body-tag")?.dataset.planet;
    if (label) return label;
    const disk = frontDisk(this.centers || [], at);
    if (disk) return disk.id;
    if (this.pathHits(at, 6).length) return "";
    return this.pickObject(target, at);
  }
  previewAt(at, tolerance) {
    if (this.flyIn || this.mapExit || this.inLibrary || this.shower) return;
    const disk = frontDisk(this.centers || [], at);
    if (disk) return { ids: [disk.id] };
    const paths = this.pathHits(at, tolerance);
    if (paths.length) return { ids: paths.map(p => p.id), orbit: true };
  }
  canApproach(id) {
    return this.target >= 0.53
      ? this.system.planets.some(p => p.id === id) || id === (this.system.id === "sol" ? "sun" : this.system.id + "-star")
      : this.tracks?.some(p => p.id === id);
  }
  approach(id) {
    if (this.canApproach(id)) this.onZoom(0, id);
  }
  pickObject(target, at) {
    const label = target.closest(".body-tag")?.dataset.planet;
    if (label) return label;
    const disk = frontDisk(this.centers || [], at);
    if (disk) return disk.id;
    // Prefer the closest drawn disk to oversized touch padding.
    let best,
      score = Infinity;
    for (const hit of this.centers || []) {
      const d = Math.hypot(at.x - hit.x, at.y - hit.y);
      if (d > hit.area) continue;
      const s = (hit.sky ? 200 : 0) + d / (hit.r || 1);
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
        // On short phones the heading begins above the midpoint of the stage.
        y: this.h * (mobile ? (this.h < 440 ? 0.35 : 0.37) : 0.695) + this.shift.y,
        r:
          Math.min(
            this.w * (mobile ? 0.16 : 0.145),
            this.h * (mobile ? (this.h < 440 ? 0.09 : 0.105) : 0.208),
          ) * this.close,
      };
    const r = mobile
      ? Math.min(this.w * 0.235, this.h * 0.185)
      : compact
        ? Math.min(this.w * 0.226, this.h * 0.32)
        : Math.min(this.w * 0.197, this.h * 0.367);
    const { outer } = figure(this.body.id);
    // A short phone puts the toolbar across the top 51px. Fit a
    // full-size disk between the rail and the start of the description.
    const disk = mobile && this.h <= 460
      ? Math.min(r, Math.max(this.h * 0.12, this.h * 0.252 - 54))
      : r;
    const shortWide = !mobile && this.h < 380 && this.w / this.h > 1.6;
    // Reserve room for the full ring ellipse, even at polar inclinations.
    const span = mobile
      ? Math.min(1.52 * r, this.h * 0.235)
      : Math.min(1.52 * r, this.h * 0.46);
    let y = this.h * (mobile
      ? this.h <= 535 && !outer ? 0.252 : outer ? 0.303 : 0.285
      : shortWide ? 0.48 : compact ? 0.432 : 0.495);
    let radius = this.body.starType ? r * 0.64 : outer ? span / outer : disk;
    const rail = this.toolBounds;
    if (mobile && this.h <= 535 && !this.target && !this.profile && !outer && rail) {
      // Captions and action rows can wrap on narrow phones. Fit the home
      // disk between the tools and that caption before applying pan or zoom.
      const bottom = this.captionTop - 5;
      if (bottom > 0 && y + radius > bottom) {
        const top = rail.w > rail.h ? rail.y + rail.h : 42;
        radius = Math.min(radius, Math.max(22, (bottom - top) / 2));
        y = bottom - radius;
      }
    }
    return {
      x: this.w * (mobile ? 0.465 : shortWide ? 0.663 : compact ? 0.63 : 0.602) + this.shift.x,
      y: y + this.shift.y,
      r: radius * this.close *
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
  hostTracks({ x, y, r }, epoch) {
    const initial = systemPose(this.system);
    const camera = systemFromBody(this.body.id, this, initial, epoch);
    const project = systemCamera(this.system, camera, {
      x,
      y,
      r: r * 2.7,
      inner: 0.5,
    });
    const positions = this.positions(epoch);
    return this.system.planets.map((planet, i) => {
      const pose = bodyPose(planet.id, camera, initial, epoch);
      const at = (v) => project(v, planet.distanceAU);
      return {
        id: planet.id,
        ...at(positions[i]),
        pose,
        radius: Math.max(
          4,
          r * (0.055 + 0.024 * Math.sqrt(planet.diameterKm / 12756)),
        ),
        path: this.orbits ? this.pathFor(planet, epoch).map(at) : [],
      };
    });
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
    if (!front) {
      this.tracks =
        this.body.starType && this.body.parent === this.system.id
          ? this.hostTracks(geom, epoch)
          : satelliteTracks(this.body.id, this, geom, epoch, orbitSteps(this.close, 96));
      // Keep label priority stable when two moons trade places in depth.
      this.paintOrder = this.tracks.slice().sort((a, b) => a.depth - b.depth);
      if (this.orbits)
        for (const tr of this.tracks) tr.arcs = splitOrbit(tr.path);
    }
    ctx.save();
    ctx.globalAlpha = amp;
    const { x, y, r } = geom;
    if (this.orbits && !front)
      drawOrbitGuide(
        ctx,
        this.body.id,
        this,
        x,
        y,
        r,
        this.moonEpoch ?? epoch,
        this.labels,
      );
    if (this.orbits) {
      for (const track of this.tracks) {
        const highlight = this.highlightId === track.id || this.previewIds?.includes(track.id);
        ctx.lineWidth = highlight ? 1.8 : 0.95;
        ctx.strokeStyle = highlight
          ? "#ffcf88"
          : front
            ? "#ffd49c88"
            : "#e8c49d50";
        ctx.beginPath();
        for (const arc of track.arcs[front ? "front" : "back"]) {
          ctx.moveTo(arc[0].x, arc[0].y);
          for (let i = 1; i < arc.length; i++) ctx.lineTo(arc[i].x, arc[i].y);
        }
        ctx.stroke();
      }
    }
    const innerRadius = r / Math.sqrt(1 + figure(this.body.id).q);
    for (const track of this.paintOrder) {
      const { id, depth, radius } = track,
        body = objects.get(id);
      if (depth >= 0 !== front) continue;
      const dist = Math.hypot(track.x - x, track.y - y);
      const behind = !front && dist + radius * (figure(id).outer || 1) < innerRadius;
      if (this.flyIn?.reverse && this.flyIn.moon.id === id) continue;
      if (!behind) {
        const pose = track.pose;
        if (this.orbits)
          drawOrbitGuide(
            ctx,
            id,
            pose,
            track.x,
            track.y,
            radius,
            epoch,
            false,
            false,
          );
        // Both passes use the corresponding camera. The foreground canvas
        // lets a textured satellite pass in front of the larger WebGL globe.
        if (!body.satellite)
          drawMiniature(ctx, body.body, track.x, track.y, radius, {
            ...pose,
            yaw: pose.yaw + spinYaw(id, epoch - this.startEpoch),
          });
        else if (id === "moon")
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
        this.hit(body, track.x, track.y, radius, false, front ? 5 : 2, depth, track.pose);
    }
    ctx.restore();
    if (front && this.labels && amp > 0.7 && !this.inLibrary)
      this.moonLabels(geom);
  }
  inBounds(q, r = 0) {
    return q.x > -r && q.y > -r && q.x < this.w + r && q.y < this.h + r;
  }
  measureTools() {
    // The monospaced readout is positioned outside the rail. Only measure
    // when it appears, disappears or changes width, never per wheel frame.
    const digits = this.zoomLabel.hidden ? 0 : this.zoomLabel.textContent.length;
    if (!this.toolBounds || this.readoutLength !== digits) {
      this.readoutLength = digits;
      const scene = this.el.getBoundingClientRect();
      const bounds = (el) => {
        const box = el?.getBoundingClientRect();
        if (!box?.width) return;
        return {
          x: box.x - scene.x - 5, y: box.y - scene.y - 5,
          w: box.width + 10, h: box.height + 10,
        };
      };
      this.toolBounds = bounds(this.el.querySelector(".view-tools"));
      // offsetTop excludes the nine-pixel entrance animation.
      const hero = this.el.querySelector("#hero");
      this.captionTop = hero?.offsetParent === this.el ? hero.offsetTop : undefined;
      this.extraControls = [
        bounds(this.el.querySelector("#angle")),
        digits && bounds(this.zoomLabel),
      ].filter(Boolean);
      this.copyBounds = [];
      if (this.w <= 540 || this.h < 380) {
        for (const selector of ["#hero-kicker","#hero-scale summary","#hero-title","#hero-copy"]) {
          const el = this.el.querySelector(selector);
          if (!el) continue;
          const range = document.createRange();
          range.selectNodeContents(el);
          const box = bounds(range);
          if (box) this.copyBounds.push(box);
        }
      }
    }
    return this.toolBounds;
  }
  moonLabels(g) {
    if (!this.tracks.length) return;
    const rail = this.measureTools();
    const obstacles = [...this.extraControls, ...this.copyBounds];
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
      const invisible = m.depth < 0 && Number.isFinite(
        intersections(this.body.id, this.lat, this.roll, dx / g.r, -dy / g.r).surface,
      );
      if (invisible) {
        x = g.x + (dx < 0 ? -g.r - width - 5 : g.r + 5);
      }
      const mobile = this.w <= 540;
      const minX = mobile ? 7 : Math.max(this.w * 0.34, 8);
      x = limit(x, minX, this.w - width - 9);
      // Reserve the top controls and the left-hand copy on small screens.
      const top = mobile && x + width > this.w - 118 && rail.y < 8 ? 102 : 54;
      const bottom = mobile ? this.h * (x < 163 ? 0.405 : 0.49) : this.h - 42;
      y = limit(y, top, bottom);
      // The rail changes layout at short heights. Use its actual rectangle.
      const underRail = (row) =>
        x + width > rail.x &&
        x < rail.x + rail.w &&
        row + 12 > rail.y &&
        row - 12 < rail.y + rail.h;
      if (underRail(y)) x = Math.max(minX, rail.x - width - 3);
      // Find a nearby row clear of other labels and the visible moons.
      const initialY = y;
      let placed = false;
      for (let i = 0; i <= Math.ceil((bottom - 38) / 20) + 2; i++) {
        const candidate =
          i === 0
            ? initialY
            : initialY + i * 21 <= bottom
              ? initialY + i * 21
              : initialY - (i - Math.floor((bottom - initialY) / 21)) * 21;
        if (candidate < top) break;
        if (underRail(candidate)) continue;
        if (obstacles.some(box => x + width > box.x && x < box.x + box.w &&
            candidate + 12 > box.y && candidate - 12 < box.y + box.h)) continue;
        if (mobile && Math.hypot(limit(g.x, x, x + width) - g.x,
            Math.max(0, Math.abs(candidate - g.y) - 10)) < g.r) continue;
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
        placed = true;
        break;
      }
      // Crowded phone views retain selectable disks and the object index.
      if (!placed && (mobile || this.h < 380)) continue;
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
  pathFor(p, now) {
    const day = Math.floor(now / 86400000);
    const steps = orbitSteps(this.mapExit?.scale ?? this.close, 120);
    const cached = this.orbitCache.get(p.id);
    if (cached?.day !== day || cached.steps !== steps) {
      const path =
        this.system.id === "sol"
          ? orbitPath(p.id, steps, now)
          : Array.from({ length: steps + 1 }, (_, k) => ({
              x: Math.cos((k * TAU) / steps) * p.distanceAU,
              y: Math.sin((k * TAU) / steps) * p.distanceAU,
              z: 0,
            }));
      this.orbitCache.set(p.id, { day, steps, path });
    }
    return this.orbitCache.get(p.id).path;
  }
  drawMapLines(project, t, now) {
    this.mapPaths = null;
    if (t < 0.001 || !this.orbits) return;
    this.mapPaths = [];
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.lineWidth = 0.8;
    this.system.planets.forEach((p, i) => {
      const highlighted = p.id === this.highlightId || this.previewIds?.includes(p.id);
      ctx.lineWidth = highlighted ? 2 : 0.8;
      ctx.strokeStyle = highlighted
        ? "#ffd19b"
        : p.id === this.body.id
          ? "#c89f6c99"
          : "#a7b0bd54";
      ctx.beginPath();
      const path = this.pathFor(p, now).map(v => project(v, p.distanceAU));
      this.mapPaths.push({ id:p.id, path });
      path.forEach((q, j) => {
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
    occupied.push(this.measureTools(), ...this.extraControls);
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
  hit(body, x, y, r, sky = false, order = 3, depth = 0, pose = null) {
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
    this.centers.push({ id: body.id, x, y, r, area, sky, order, depth, pose });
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
    const wheeled = this.wheel?.advance(now);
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
    this.syncMotion?.();
    const orbiting = this.autoOrbit && !this.inLibrary && !this.target && this.z < .001 &&
      this.entry === 1 && !this.pointers.size && !this.previewIds && !this.swing &&
      this.simulation.rate === 1 && !document.querySelector("dialog[open]");
    if (orbiting) Object.assign(this, orbitStep(this, now - this.prevFrame));
    const moving = !!(
      orbiting || wheeled || this.swing ||
      Math.abs(this.z - this.target) > 0.001 ||
      (this.pointers.size && this.dragged) ||
      Math.abs(this.shift.x - this.pan.x) > .1 ||
      Math.abs(this.shift.y - this.pan.y) > .1 ||
      Math.abs(this.close - this.targetClose) > 0.001 ||
      this.entry < 1);
    // Keep flights and drags synchronized with high-refresh displays.
    if (
      !moving && !this.viewChanged && now - this.prevFrame <
      (this.inLibrary ? 180 : this.reduced.matches ? 185 : 32)
    )
      return;
    const dt = Math.min(90, now - this.prevFrame);
    this.viewChanged = false;
    this.prevFrame = now;
    this.paintFrame(now, dt, moving);
  }
  paintFrame(now, dt, moving) {
    const factor = this.reduced.matches ? 1 : 1 - Math.exp(-dt * 0.0073);
    const flight = this.reduced.matches ? 1 : 1 - Math.exp(-dt * 0.0048);
    this.z = approach(this.z, this.target, flight, this.w);
    this.close = approach(this.close, this.targetClose, factor, this.w);
    for (const k of ["x", "y"])
      this.shift[k] = approach(this.shift[k], this.pan[k], factor);
    const digital = this.target === 0 && this.close > zoomLimit(objects.get(this.body.id)) + 0.01;
    const scale = this.close.toFixed(1) + (digital ? "× · digital" : "×");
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
    // Read cached layout before painting. Camera math also runs before a
    // new route has mounted its controls and must remain independent of DOM.
    if (this.w <= 540 && this.h <= 535 && !this.target && !this.profile && !this.inLibrary)
      this.measureTools();
    const t = smooth(this.z),
      l = this.localGeometry(),
      m = this.mapExit && t > 0.001 ? this.mapExit : this.mapGeometry(),
      ctx = this.ctx,
      epoch = this.simulation.now();
    const phase = smooth(this.entry);
    if (this.entry === 1) this.flyIn = null;
    if (t <= 0.001) this.mapExit = null;
    if (!this.flyIn) l.r *= 0.93 + 0.07 * phase;
    const entryOpacity =
      this.flyIn && !this.flyIn.reverse ? 1 : 0.2 + 0.8 * phase;
    this.used = new Set();
    ctx.clearRect(0, 0, this.w, this.h);
    this.globes.start(this.w, this.h, this.ratio, moving);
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
    const mapScale = m.scale ?? this.close;
    const host = objects.get(
      this.system.id === "sol" ? "sun" : this.system.id + "-star",
    );
    const hostRadius = Math.max(
      8,
      Math.min(m.radius * 0.064, 28 * Math.sqrt(mapScale)) *
        Math.pow(hostStyle(this.system).radius, 0.31),
    );
    const radiusFor = (body) =>
      body.starType
        ? hostRadius
        : (3.3 + Math.sqrt(body.diameterKm / 12756) * 2.14) *
          Math.pow(mapScale, 0.6);
    const destination =
      mapPositions && activeIndex >= 0
        ? project(mapPositions[activeIndex], this.body.distanceAU)
        : m;
    let { x, y, r } = approachGeometry(
      l,
      { ...destination, r: radiusFor(this.body) || l.r },
      t,
    );
    if (this.flyIn && !this.flyIn.reverse) {
      const from = this.flyIn;
      ({ x, y, r } = approachGeometry(from, l, phase));
      if (from.host) {
        const parent = from.parentGeometry;
        const ratio = r / from.r;
        const pose = {
          ...from.pose,
          yaw: from.pose.yaw + spinYaw(from.host.id, epoch - this.startEpoch),
        };
        drawMiniature(
          ctx,
          from.host,
          x + (parent.x - from.x) * ratio,
          y + (parent.y - from.y) * ratio,
          parent.r * ratio,
          pose,
          1 - phase,
        );
      }
    }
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
        this.encounters.draw(ctx, epoch, project, t, mapScale);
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
        const pose = bodyPose(body.id, this.mapPose, initial, epoch);
        if (this.orbits && t > 0.75 && (!current || t > 0.965))
          drawOrbitGuide(
            ctx,
            body.id,
            pose,
            q.x,
            q.y,
            radius,
            epoch,
            false,
            false,
          );
        if (body === host && (!current || t > 0.965))
          drawStellarMini(
            ctx,
            objects.get(host.id),
            q.x,
            q.y,
            hostRadius * t,
            {
              ...pose,
              yaw: pose.yaw + spinYaw(body.id, epoch - this.startEpoch),
            },
            this.skyTime / 1000,
          );
        else if (!current || t > 0.965) {
          pose.yaw += spinYaw(body.id, epoch - this.startEpoch);
          drawMiniature(ctx, body, q.x, q.y, radius * (0.5 + t * 0.5), pose, t);
        }
        if (t > 0.75 && !this.inLibrary && this.inBounds(q)) {
          if (!current || t > 0.965)
            this.hit(body, q.x, q.y, radius, false, 3, q.depth, pose);
          labels.push({ body, q, radius });
        }
      }
      if (this.labels && t > 0.75 && !this.inLibrary)
        this.placeMapLabels(labels, m);
    }
    const rotation = spinYaw(
      this.body.id,
      epoch - (this.moonEpoch ?? this.startEpoch),
    );
    const subject = this.body.body || this.body;
    let modelState = "ready";
    if (t <= 0.965 && focusedVisible) {
      if (this.body.starType) {
        this.stellar ??= new StellarDisc();
        this.stellar.draw(
          ctx,
          this.body,
          x,
          y,
          r,
          this.skyTime / 1000,
          this.yaw + rotation,
          this.lat,
          this.roll,
          moving,
        );
      } else if (smallModel(this.body)) {
        modelState = drawSmall(
          ctx,
          this.body,
          x,
          y,
          r,
          { yaw: this.yaw + rotation, lat: this.lat, roll: this.roll },
          this.skyTime / 1000,
          true,
          moving,
        );
      } else {
        modelState = this.globes.render(
          ctx,
          subject,
          x,
          y,
          r,
          this.yaw + rotation,
          this.lat,
          entryOpacity,
          this.roll,
          t < 0.1,
        );
      }
      if (!this.inLibrary && modelState === "ready") {
        this.hit(this.body, x, y, r, false, 3, 0, { lat: this.lat, roll: this.roll });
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
            !(this.shower && tight && this.h < 440) &&
            yLabel < (tight ? this.h * 0.5 : this.h - 34) &&
            yLabel > 0 &&
            right < this.w - 35
          )
            this.tag(this.body.id, this.body.name, right, yLabel, true, false);
        }
      }
    }
    this.drawLocal({ x, y, r }, t, epoch, true);
    if (this.flyIn?.reverse) {
      const moon = this.flyIn.moon;
      const dst = this.tracks.find((tr) => tr.id === moon.id);
      if (dst) {
        const p = approachGeometry(
          this.flyIn,
          { ...dst, r: dst.radius },
          phase,
        );
        if (smallModel(moon))
          drawSmall(
            this.front,
            moon,
            p.x,
            p.y,
            p.r,
            dst.pose,
            this.skyTime / 1000,
          );
        else drawMiniature(this.front, moon.body, p.x, p.y, p.r, dst.pose);
      }
    }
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
        ? this.body.starType
          ? "ready"
          : smallModel(this.body)
            ? smallDetailStatus(this.body)
            : this.globes.detailStatus(subject)
        : "ready",
      "HD textures",
    );
    for (const [key, el] of this.tagNodes)
      if (!this.used.has(key)) el.hidden = true;
    const local = !this.inLibrary && !this.shower && this.target===0 && this.z<.01;
    const node = objects.get(this.target >= 0.53 ? this.system.id : this.body.id);
    this.zoomIn.disabled=this.targetClose >= (this.shower ? 6 : lensRange(node, this.w, zoomLimit(node)));
    this.showApproach(
      local && this.body.id, this.close, this.globes.earthView,
      this.approachPoint || {x:l.x-this.shift.x,y:l.y-this.shift.y}, false, digital,
    );
    this.onDraw?.(now);
  }
}
