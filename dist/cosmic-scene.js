import {
  figure,
  turn,
  homePose,
  ringTarget,
  intersections,
} from "./orientation.js";
import {
  planetPose,
  satelliteTracks,
  systemCamera,
  systemPose,
  viewVector,
} from "./orbit-camera.js";
import { drawHost, paletteColor } from "./identities.js";
import {
  anchorPan,
  companionPosition,
  nearbyOrbiters,
  orbitLabel,
  projectOrbits,
  rotateOffset,
  sampleOrbits,
  splitOrbit,
} from "./deep-projection.js";
import {
  horizonMap,
  drawHorizon,
  drawBodyMarker,
  direction,
} from "./horizon.js";
import { drawGrid, nearbyTargets } from "./polar-sky.js";
import { icon } from "./icons.js";
import { groupOf, displayName } from "./object-details.js";
import { objects } from "./cosmic-objects.js";
import { chartFor, projectChart, shortName, measure } from "./sky-layout.js";
import {
  TAU,
  clamp,
  mix,
  randomSequence,
  glow,
  flare,
  SkyPhotos,
  SkyBackground,
} from "./cosmic-sky.js";

const smooth = (x) => x * x * (3 - 2 * x);
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const random = randomSequence(198906);
const landmarks = {
  "milky-way": [
    [0.235, 0.07],
    [0, 0],
    [-0.177, -0.189],
    [0.119, -0.24],
  ],
  andromeda: [[0.122, 0.194]],
  triangulum: [[-0.122, -0.111]],
  lmc: [[-0.238, -0.137]],
};
// A collection keeps its own link, count and hover record. The photograph
// or model is a visual index and never replaces the destination's identity.
const chapterSource = {
  galaxies: "whirlpool",
  stars: "sirius",
  "solar-neighborhood": "trappist-1",
  worlds: "saturn",
  moons: "moon",
  asteroids: "vesta",
  "black-holes": "m87-star",
  fields: "veil",
};
const chapterOffset = {
  galaxies: 0.328,
  stars: 0.27,
  "solar-neighborhood": 0.385,
  worlds: 0.27,
  moons: 0.34,
  asteroids: 0.385,
  "black-holes": 0.355,
  fields: 0.315,
};
const skyParticles = Array.from({ length: 900 }, () => ({
  x: random() * 2.4 - 1.2,
  y: random() * 1.6 - 0.8,
  z: 0.3 + random(),
  lum: random(),
}));

export class CosmicScene {
  constructor(stage, travel, interrupt, zoomState, showDetails) {
    this.showDetails = showDetails;
    this.subjectTarget = stage.querySelector("#focus-object");
    this.zoomState = zoomState;
    this.stage = stage;
    this.travel = travel;
    this.interrupt = interrupt;
    this.canvas = stage.querySelector("#sky-canvas");
    this.glCanvas = stage.querySelector("#globe-canvas");
    // Draw the front half of a moon's orbit on a transparent plane above
    // WebGL. This avoids a full-resolution GPU readback on every frame.
    const front = document.createElement("canvas");
    front.setAttribute("aria-hidden", "true");
    front.hidden = true;
    Object.assign(front.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
    });
    this.glCanvas.after(front);
    this.front = front.getContext("2d");
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.pins = stage.querySelector("#sky-pins");
    this.photos = new SkyPhotos();
    this.background = new SkyBackground(this.photos);
    this.points = new Map();
    this.previews = new Map();
    this.returnViews = new Map();
    this.pinsById = new Map();
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.epoch = 1;
    this.depth = 0;
    this.tick = 0;
    this.clock = 0;
    this.rotationEpoch = Date.now();
    this.driftX = 0;
    this.driftY = 0;
    this.pointerX = 0;
    this.pointerY = 0;
    this.center();
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(stage);
    document.fonts.ready.then(() => (this.labelWidthsDirty = true));
    this.bindGestures();
    this.frame = this.frame.bind(this);
    document.addEventListener("visibilitychange", () =>
      document.hidden ? this.stop() : this.resume(),
    );
    window.addEventListener("pagehide", () => this.stop());
    window.addEventListener("pageshow", () => this.resume());
    this.resume();
  }
  resume() {
    if (!this.frameId && !document.hidden)
      this.frameId = requestAnimationFrame(this.frame);
  }
  stop() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }
  center() {
    this.panX = this.panY = this.goalX = this.goalY = 0;
    this.zoom = this.goalZoom = 1;
    this.imageRoll = 0;
    this.guide = null;
    this.initialPose = this.node?.system
      ? systemPose(this.node.system)
      : homePose(this.node?.id);
    Object.assign(this, this.initialPose);
    this.orbitStamp = 0;
    this.wheelOut = 0;
    this.zoomState(1);
  }
  guideTo(u, v) {
    if (
      !this.inspecting ||
      !this.node.image ||
      !Number.isFinite(u) ||
      !Number.isFinite(v)
    )
      return;
    this.guide = { u: clamp(u), v: clamp(v) };
    this.goalZoom = 2.25;
    this.zoomState(this.goalZoom, 6);
  }
  resize() {
    const { width: w, height: h } = this.stage.getBoundingClientRect();
    if (!w || !h) return;
    if (this.w === w && this.h === h) return;
    this.labelWidthsDirty = true;
    if (this.w && this.h) {
      this.goalX *= w / this.w;
      this.goalY *= h / this.h;
      this.panX = this.goalX;
      this.panY = this.goalY;
    }
    this.w = w;
    this.h = h;
    this.dpr = Math.min(
      devicePixelRatio || 1,
      1.7,
      Math.sqrt(3700000 / (w * h)),
    );
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.background.resize(w, h, this.dpr);
    if (this.node) {
      this.flight = null;
      this.stage.classList.remove("flying");
      this.layout();
      if (this.node.id === "universe") this.updateChapters();
      this.draw(performance.now());
    }
  }
  prepare(n) {
    if (n.image) this.photos.object(n, true);
    if ((n.body || n.system) && !this.glLoading)
      this.glLoading = import("./globes.js")
        .then(({ Globes, drawMiniature }) => {
          this.globes = new Globes(this.glCanvas);
          this.drawMiniature = drawMiniature;
        })
        .catch(() => null);
    if (n.starType && !this.starLoading)
      this.starLoading = import("./stellar-disc.js")
        .then(({ StellarDisc }) => {
          this.star = new StellarDisc();
        })
        .catch(() => null);
  }
  // Capture only during a flight. The moving focus projects the outgoing view
  // onto the incoming object at the same screen position and apparent size.
  set(n) {
    const old = this.node,
      point = this.points.get(n.id);
    const prior = point && {
      x: point.px ?? point.x,
      y: point.py ?? point.y,
      width: point.size ?? point.width,
    };
    const fromFocus = old && { x: this.x, y: this.y, width: this.width };
    if (old && point && !this.inspecting && !this.touring && !this.polar) {
      this.returnViews.set(old.id, {
        child: n.id,
        yaw: this.yaw,
        lat: this.lat,
        roll: this.roll,
        imageRoll: this.imageRoll,
        zoom: this.zoom,
        x: this.panX / this.w,
        y: this.panY / this.h,
      });
    }
    const animate = !this.reduced.matches && old !== n;
    let snapshot;
    if (animate && old) {
      snapshot = document.createElement("canvas");
      snapshot.width = this.canvas.width;
      snapshot.height = this.canvas.height;
      const screen = snapshot.getContext("2d");
      screen.drawImage(this.canvas, 0, 0);
      if (old.body && this.globes?.gl) {
        this.renderPlanet(this.ctx, 1);
        screen.drawImage(this.glCanvas, 0, 0, snapshot.width, snapshot.height);
      }
      if (!this.front.canvas.hidden)
        screen.drawImage(
          this.front.canvas,
          0,
          0,
          snapshot.width,
          snapshot.height,
        );
    }
    this.inspecting = false;
    this.hovered = null;
    this.stage.style.cursor = "";
    this.node = n;
    this.night = n.id === "night-sky";
    this.polar = this.night || n.id === "star-chart";
    this.stage.classList.toggle("night", this.night);
    this.stage.classList.toggle("polar", this.polar);
    this.chartPages ??= new Map();
    this.center();
    // Returning from an individual satellite should keep the orbital plane
    // and magnification used to choose it. The same applies to map pages.
    const previous = this.returnViews.get(n.id);
    if (old && previous?.child === old.id && !this.touring) {
      this.yaw = previous.yaw;
      this.lat = previous.lat;
      this.roll = previous.roll;
      this.imageRoll = previous.imageRoll;
      this.panX = this.goalX = previous.x * this.w;
      this.panY = this.goalY = previous.y * this.h;
      this.zoom = this.goalZoom = previous.zoom;
      this.zoomState(this.zoom, 6);
      this.returnViews.delete(n.id);
    } else if (point?.pose && (n.body || n.starType)) {
      Object.assign(this, point.pose);
    }
    this.orbits = null;
    this.sample = null;
    this.previews.clear();
    this.orbitScene = !!(
      n.system ||
      n.companion ||
      (n.body && n.children.some((id) => objects.get(id)?.satellite))
    );
    this.rotatable = !!(n.body || n.starType || n.system || n.scaleFactor);
    this.overlay = !!n.body && this.orbitScene;
    this.front.canvas.hidden = !this.overlay;
    if (!this.overlay) this.front.canvas.width = this.front.canvas.height = 1;
    this.prepare(n);
    this.glCanvas.hidden = !n.body;

    this.subjectTarget.hidden = !(n.body || n.starType || n.image || n.system);
    this.subjectTarget.setAttribute(
      "aria-label",
      "Info about " + displayName(n),
    );
    this.stage.dataset.chart = String(!!chartFor(n.id));
    this.stage.dataset.model = String(!!n.scaleFactor);
    this.layout();
    this.buildPins();
    this.flight = null;
    if (animate) {
      const back = this.points.get(old?.id);
      const out = Boolean(back) || old?.parent === n.id;
      const origin = prior ||
        fromFocus || { x: this.w * 0.5, y: this.h * 0.47, width: this.w };
      const offset = back
        ? rotateOffset(
            (back.x - this.focus.x) * this.zoom,
            (back.y - this.focus.y) * this.zoom,
            this.imageRoll,
          )
        : { x: 0, y: 0 };
      const dest = {
        x: this.focus.x + this.panX + offset.x,
        y: this.focus.y + this.panY + offset.y,
        width: (back?.width || this.focus.width) * this.zoom,
      };
      const ratio =
        prior || back
          ? clamp(origin.width / dest.width, 0.055, 7.5)
          : out
            ? 2.3
            : old?.scaleFactor && n.scaleFactor
              ? 1
              : 0.49;
      this.flight = {
        start: performance.now(),
        duration: !old
          ? 1300
          : old.scaleFactor && n.scaleFactor
            ? 460
            : this.touring
              ? 1850
              : 1120,
        origin,
        dest,
        ratio,
        snapshot,
        depth: this.depth,
        sign: out ? -1 : 1,
      };
    }
    this.stage.classList.toggle("flying", !!this.flight);
    this.draw(performance.now());
    // Route controls finish updating after the first frame, including
    // reduced-motion views where no animated arrival delays pin layout.
    this.labelWidthsDirty = true;
  }
  changeSheet(index) {
    this.chartPages.set(this.node.id, index);
    this.hovered = null;
    this.set(this.node);
    if (!this.reduced.matches) {
      for (const el of [this.canvas, this.pins])
        el.animate(
          [
            { opacity: 0.3, transform: "scale(.982)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 360, easing: "ease-out" },
        );
    }
  }
  buildPins() {
    this.labelWidthsDirty = true;
    this.pinsById.clear();
    this.pins.replaceChildren();
    for (const [id] of this.points) {
      const obj = objects.get(id),
        pin = document.createElement("div");
      pin.className = "map-pin";
      pin.dataset.id = id;
      const link = document.createElement("a");
      link.className = "pin-link";
      link.href = "#" + id;
      link.draggable = false;
      link.setAttribute("aria-label", "Travel to " + obj.name);
      const label = document.createElement("span");
      label.className = "pin-label";
      label.textContent =
        this.node.companion && id === "eta-carinae-b"
          ? "Companion"
          : this.node.system && obj.starType && obj.id !== "sun"
            ? "Host star"
            : shortName(obj);
      if (this.node.id === "universe" && chapterSource[id]) {
        const count = document.createElement("span");
        count.className = "pin-count";
        count.textContent = String(chartFor(id).length);
        pin.count = count;
        label.append(count);
      }
      const info = document.createElement("span");
      info.className = "pin-info";
      info.textContent = this.night
        ? direction(this.points.get(id))
        : measure(obj);
      label.append(info);
      link.append(label);
      pin.append(link);
      if (!this.polar && groupOf(obj)) {
        const more = document.createElement("button");
        more.className = "pin-quick";
        more.innerHTML = icon("info");
        more.setAttribute("aria-label", "Info about " + displayName(obj));

        more.onclick = () => this.showDetails(id);
        pin.append(more);
      }
      const enter = () => {
        this.hovered = id;
        clearTimeout(this.warmup);
        this.warmup = setTimeout(() => {
          if (this.hovered === id) this.prepare(obj);
        }, 160);
      };
      const leave = () => {
        if (this.hovered === id) this.hovered = null;
      };
      pin.onmouseenter = pin.onfocusin = enter;
      pin.onmouseleave = pin.onfocusout = leave;
      this.pins.append(pin);
      this.pinsById.set(id, pin);
    }
    if (this.node.id === "universe") this.updateChapters();
  }
  updateChapters() {
    for (const [id, pin] of this.pinsById) {
      if (!pin.count) continue;
      pin.count.hidden = this.w < 980 || this.h < 620;
      const short =
        this.w < 760 &&
        { "solar-neighborhood": "Systems", fields: "Telescope" }[id];
      pin.count.parentNode.firstChild.nodeValue = short || objects.get(id).name;
    }
  }
  layout() {
    const { node: n, w, h } = this;
    if (!n) return;
    const portrait = w / h < 1.13,
      small = w < 600;
    // In a short landscape viewport, leave the left column to the summary
    // and keep the satellites inside the two navigation rails.
    const widePhone = w >= 550 && h < 560 && !portrait;
    const cx = w * (portrait ? 0.5 : widePhone ? 0.706 : 0.65),
      cy = h * (portrait ? 0.38 : widePhone ? 0.495 : 0.463);
    const span = Math.min(
      w * (portrait ? 0.95 : 0.69),
      h * (portrait ? 0.61 : widePhone ? 0.66 : 0.93),
    );
    this.focus = { x: cx, y: cy, width: span };
    this.points.clear();
    this.orbitStamp = 0;
    if (this.overlay) {
      this.front.canvas.width = this.canvas.width;
      this.front.canvas.height = this.canvas.height;
      this.front.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    if (chartFor(n.id)) {
      this.focus = { x: w * 0.5, y: h * 0.46, width: Math.min(w, h * 1.5) };
      const projected = this.night
        ? horizonMap(this.sky?.targets || [], w, h)
        : projectChart(n.id, w, h, this.chartPages.get(n.id) || 0);
      for (const p of projected) this.points.set(p.id, p);
    } else if (n.system) {
      this.focus = { x: cx, y: cy, width: span * 0.92 };
      this.updateOrbits();
    } else if (n.image) {
      const ratio =
        n.asteroid || n.satellite ? 0.83 : n.id === "milky-way" ? 1.24 : 1.12;
      this.focus.width = Math.min(
        span * ratio,
        w * (portrait ? 1.04 : widePhone ? 0.44 : 0.765),
      );
      n.children.forEach((id, i) => {
        const [dx, dy] = landmarks[n.id]?.[i] || [0, 0];
        this.points.set(id, {
          x: cx + dx * this.focus.width,
          y: cy + dy * this.focus.width,
          width: small ? 25 : 32,
          depth: 1,
        });
      });
    } else if (n.body || n.starType) {
      this.focus.width =
        span *
        (figure(n.id).outer
          ? 0.85 / figure(n.id).outer
          : n.starType === "pulsar"
            ? 0.21
            : n.companion
              ? 0.49
              : 0.635);
      if (this.orbitScene) {
        // Keep even the outer moon visible at the default angle.
        const outer = {
          earth: 1.64,
          mars: 1.95,
          jupiter: 2.65,
          saturn: 3.25,
          uranus: 2.52,
          neptune: 3.05,
        }[n.id];
        if (outer) this.focus.width = (span * 0.949) / outer;
        this.focus.extent = span * 0.51;
        this.updateOrbits();
      }
    } else if (n.scaleFactor) {
      this.focus = {
        x: w * (widePhone ? 0.237 : portrait ? 0.52 : 0.597),
        y: widePhone
          ? w <= 730
            ? 132
            : 116
          : portrait && h < 715
            ? 152
            : h * (portrait ? 0.306 : 0.394),
        width: widePhone ? Math.min(w * 0.36, span) : span,
      };
    }
  }
  updateOrbits() {
    if (!this.orbitScene) return;
    const n = this.node,
      now = Date.now();
    // Sample the orbit once per epoch; reproject on every camera move.
    if (
      now - this.orbitStamp < 1000 &&
      this.lastYaw === this.yaw &&
      this.lastLat === this.lat &&
      this.lastRoll === this.roll
    )
      return;
    this.lastYaw = this.yaw;
    this.lastLat = this.lat;
    this.lastRoll = this.roll;
    this.orbitStamp = now;
    const { x, y, width } = this.focus;
    const geometry = { x, y, r: width / 2 };
    if (n.companion) {
      const id = n.id + "-b";
      if (objects.has(id)) {
        const p = companionPosition(n.id, this, this.focus);
        this.points.set(id, {
          x: p.x,
          y: p.y,
          z: p.depth,
          width: Math.max(12, width * n.companion.ratio),
        });
      }
      return;
    }
    let tracks;
    if (n.system) {
      if (!this.sample || now - this.sample.stamp >= 1000) {
        this.sample = { stamp: now, tracks: sampleOrbits(n.system, now) };
      }
      tracks = projectOrbits(n.system, this, geometry, this.sample.tracks);
      this.points.set(n.starId, {
        x,
        y,
        z: 0,
        pose: { yaw: this.yaw, lat: this.lat, roll: this.roll },
        width:
          clamp(width * 0.058, 20, 44) *
          (0.74 + 0.26 * Math.sqrt(n.system.radius || 1)),
      });
    } else tracks = satelliteTracks(n.id, this, geometry, now);
    this.orbits = tracks.map(({ id, x, y, depth, path, radius }) => {
      const body = objects.get(id)?.body;
      const size = radius
        ? radius * 2
        : clamp(
            (7.2 + 4.2 * Math.sqrt(body.diameterKm / 12756)) *
              Math.pow(width / 460, 0.32),
            8,
            29,
          );
      this.points.set(id, {
        x,
        y,
        z: depth,
        width: size,
        pose: body ? planetPose(id, this, this.initialPose) : null,
      });
      return { id, ...splitOrbit(path) };
    });
  }
  frame(t) {
    this.frameId = 0;
    if (document.hidden) return;
    const dt = t - this.tick,
      active =
        this.flight ||
        this.dragging ||
        Math.abs(this.goalZoom - this.zoom) > 0.001;
    if (
      this.node &&
      this.w &&
      dt >= (active ? 12 : this.reduced.matches ? 90 : 32)
    ) {
      this.tick = t;
      if (!this.reduced.matches) this.clock += Math.min(dt * 0.001, 0.065);
      const blend = this.reduced.matches
        ? 1
        : 1 - Math.exp(-Math.min(dt, 80) * 0.012);
      this.zoom = mix(this.zoom, this.goalZoom, blend);
      this.panX = mix(this.panX, this.goalX, blend);
      this.panY = mix(this.panY, this.goalY, blend);
      this.driftX = mix(this.driftX, this.pointerX, blend * 0.4);
      this.driftY = mix(this.driftY, this.pointerY, blend * 0.4);
      this.draw(t);
      this.onDraw?.(t);
    }
    this.resume();
  }
  camera(t) {
    const f = this.flight,
      w = this.w,
      h = this.h;
    let frame = {
      focalX: w / 2,
      focalY: h / 2,
      velocity: 0,
      alpha: 1,
      scale: 1,
      tx: 0,
      ty: 0,
    };
    if (f) {
      const p = clamp((t - f.start) / f.duration),
        q = ease(p),
        scale = f.ratio ** (1 - q);
      const x = mix(f.origin.x, f.dest.x, q),
        y = mix(f.origin.y, f.dest.y, q);
      const velocity = Math.sin(p * Math.PI) ** 3;
      this.depth = f.depth + q * f.sign * 0.53;
      frame = {
        focalX: x,
        focalY: y,
        velocity,
        alpha: f.snapshot
          ? smooth(clamp((p - 0.16) / 0.52))
          : smooth(clamp(p * 2.3)),
        scale,
        tx: x - scale * f.dest.x,
        ty: y - scale * f.dest.y,
      };
      if (p >= 1) {
        this.flight = null;
        this.stage.classList.remove("flying");
      }
    }
    const move = this.reduced.matches ? 0 : 1;
    // Project the original line of sight instead of subtracting angles.
    // Longitude itself jumps by half a turn when crossing the pole.
    const { yaw, lat } = this.initialPose;
    const shift = viewVector(this, {
      x: Math.sin(yaw) * Math.cos(lat),
      y: -Math.cos(yaw) * Math.cos(lat),
      z: Math.sin(lat),
    });
    return {
      ...frame,
      zoom: this.zoom,
      panX: this.panX + move * (this.driftX * 36 + shift.x * 0.23 * w),
      panY: this.panY + move * (this.driftY * 26 + shift.y * 0.21 * h),
      depth: this.depth,
    };
  }
  draw(t) {
    const { ctx: c, node: n, w, h, dpr, clock } = this;
    if (!n || !w || !h) return;
    this.updateOrbits();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = this.camera(t),
      f = this.flight;
    if (this.inspecting) {
      const pic = this.photos.get(n.image);
      if (pic) {
        const fit = Math.min(w / pic.width, h / pic.height),
          s = fit * this.zoom;
        const feature = this.guide;
        if (feature) {
          this.goalX = (0.5 - feature.u) * pic.width * fit * this.goalZoom;
          this.goalY = (0.5 - feature.v) * pic.height * fit * this.goalZoom;
        }
        const excessX = Math.max(
            feature ? Math.abs(this.goalX) : 0,
            (pic.width * s - w) / 2,
          ),
          excessY = Math.max(
            feature ? Math.abs(this.goalY) : 0,
            (pic.height * s - h) / 2,
          );
        this.panX = clamp(this.panX, -excessX, excessX);
        this.panY = clamp(this.panY, -excessY, excessY);
        if (Math.abs(this.goalZoom - this.zoom) < 0.001) {
          this.goalX = clamp(this.goalX, -excessX, excessX);
          this.goalY = clamp(this.goalY, -excessY, excessY);
        }
        c.fillStyle = "#020305";
        c.fillRect(0, 0, w, h);
        c.drawImage(
          pic,
          w / 2 - (pic.width * s) / 2 + this.panX,
          h / 2 - (pic.height * s) / 2 + this.panY,
          pic.width * s,
          pic.height * s,
        );
        if (feature) {
          c.save();
          c.translate(
            w / 2 + this.panX + (feature.u - 0.5) * pic.width * s,
            h / 2 + this.panY + (feature.v - 0.5) * pic.height * s,
          );
          c.lineWidth = 1.3;
          c.strokeStyle = "#ffda96";
          c.shadowColor = "#0a0a0d";
          c.shadowBlur = 3;
          const r = clamp(Math.min(w, h) * 0.045, 16, 38);
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.arc(0, 0, r, -0.32, 0.32);
            c.stroke();
            c.rotate(Math.PI / 2);
          }
          c.restore();
        }
        return;
      }
    }
    if (this.polar) {
      c.fillStyle = "#02060c";
      c.fillRect(0, 0, w, h);
    } else this.background.draw(c, w, h, clock, cam, !!chartFor(n.id));
    if (f?.snapshot && cam.alpha < 1) {
      c.save();
      c.globalAlpha = 1 - cam.alpha;
      const oldScale = cam.scale / f.ratio;
      c.drawImage(
        f.snapshot,
        cam.focalX - f.origin.x * oldScale,
        cam.focalY - f.origin.y * oldScale,
        w * oldScale,
        h * oldScale,
      );
      c.restore();
    }
    const base = this.focus;
    // Moving the distant field gives depth while the point under a
    // stationary cursor stays anchored throughout a zoom.
    const wander = this.touring && !this.reduced.matches;
    const zoom =
      cam.scale * this.zoom * (wander ? 1 + 0.025 * Math.sin(clock * 0.19) : 1);
    const x = cam.tx + cam.scale * (base.x + this.panX);
    const y = cam.ty + cam.scale * (base.y + this.panY);
    this.x = x;
    this.y = y;
    this.width = base.width * zoom;
    c.save();
    c.globalAlpha = cam.alpha;
    const labels = [];
    if (this.orbitScene) this.drawOrbitScene(c, zoom, labels, cam.alpha);
    else {
      if (this.night) drawHorizon(c, w, h, x, y, zoom, this.sky?.light);
      else if (this.polar) drawGrid(c, w, h, x, y, zoom);
      else if (n.body) this.renderPlanet(c, cam.alpha);
      else if (n.starType) this.drawStar(c, n, x, y, this.width * 0.5, clock);
      else if (n.image)
        this.photos.paint(c, n, x, y, this.width, true, this.imageRoll);
      else if (n.scaleFactor) this.drawExpansion(c, zoom);
      for (const [id, point] of this.points) {
        const obj = objects.get(id);
        const p = rotateOffset(
          (point.x - base.x) * zoom,
          (point.y - base.y) * zoom,
          this.imageRoll,
        );
        const px = x + p.x,
          py = y + p.y;
        const size = point.width * zoom;
        point.px = px;
        point.py = py;
        point.size = size;
        if (this.polar) {
          const d =
            point.width * Math.sqrt(zoom) * (this.hovered === id ? 1.65 : 1);
          if (px > -d && px < w + d && py > -d && py < h + d)
            if (this.night && !obj.coordinates)
              drawBodyMarker(c, px, py, d, obj.color || obj.body.color);
            else flare(c, px, py, d, obj.color);
        } else if (chartFor(n.id)) {
          if (px + size > 0 && px - size < w && py + size > 0 && py - size < h)
            this.drawTarget(c, obj, px, py, size, clock);
        } else {
          glow(c, px, py, 14, "#ffdfa1", 0.68);
          c.strokeStyle = "#ffe3ab";
          c.lineWidth = 0.9;
          c.beginPath();
          c.arc(px, py, 6, 0, TAU);
          c.stroke();
        }
        if (!f) labels.push({ id, x: px, y: py, size });
      }
    }
    c.restore();
    if (!f) {
      if (this.polar) this.placeStars(labels, zoom);
      else this.placePins(labels);
      if (!this.subjectTarget.hidden) {
        const high = n.system ? 0.64 : n.image ? 0.78 : 1;
        const tw = Math.round(this.width),
          th = Math.round(this.width * high);
        ringTarget(this.subjectTarget, n.id, this.lat, this.roll, tw > 8);
        const style = this.subjectTarget.style;
        style.width = tw + "px";
        style.height = th + "px";
        style.transform =
          "translate3d(" +
          (x - tw / 2) +
          "px," +
          (y - th / 2) +
          "px,0) rotate(" +
          this.imageRoll +
          "rad)";
      }
    }
  }
  drawTarget(c, obj, x, y, size, t) {
    if (this.node.id === "universe" && chapterSource[obj.id]) {
      const example = objects.get(chapterSource[obj.id]);
      if (obj.id === "solar-neighborhood")
        this.drawSystemPreview(c, example.system, x, y, size, t);
      else if (obj.id === "stars") {
        const pulse = 1 + 0.045 * Math.sin(t * 0.8);
        glow(c, x, y, size * 0.7, example.color, 0.46, 0.08);
        flare(c, x, y, size * 1.53 * pulse, example.color);
        flare(
          c,
          x + size * 0.28,
          y - size * 0.11,
          size * 0.47,
          example.companion.color,
        );
      } else if (example.body) {
        this.drawOrbiter(
          c,
          example,
          x,
          y,
          size * (obj.id === "worlds" ? 0.99 : 1.13),
        );
      } else {
        this.photos.paint(
          c,
          example,
          x,
          y,
          size * (obj.id === "asteroids" ? 0.83 : 1),
          obj.id === "galaxies" || size > 215,
        );
      }
      return;
    }
    if (obj.body) {
      this.drawOrbiter(c, obj, x, y, size * 1.24);
      return;
    }
    if (obj.id === "local-group") {
      for (const [id, dx, dy, s] of [
        ["milky-way", -0.156, -0.09, 0.74],
        ["andromeda", 0.245, 0.02, 0.54],
        ["triangulum", 0.06, 0.22, 0.27],
      ])
        this.photos.paint(
          c,
          objects.get(id),
          x + dx * size,
          y + dy * size,
          size * s,
        );
    } else if (obj.system) {
      this.drawSystemPreview(c, obj.system, x, y, size, t);
    } else if (obj.starType) {
      const pulse =
        1 +
        0.047 *
          Math.sin(t * (obj.starType === "pulsar" ? 2.5 : 0.68) + size * 0.03);
      flare(c, x, y, Math.max(40, size * 1.74) * pulse, obj.color);
      if (obj.companion)
        flare(
          c,
          x + size * 0.29,
          y - size * 0.139,
          size * 0.47,
          obj.companion.color,
        );
    } else {
      const large =
        this.points.get(obj.id).width > Math.max(295, this.w * 0.15) ||
        (this.hovered === obj.id && size > 200);
      this.photos.paint(c, obj, x, y, size, large);
    }
  }
  // The stellar radius is enlarged relative to the debris. Project the
  // near and far halves separately so a drag moves the belts past the star.
  debris(c, n, x, y, r, front) {
    const outer = figure(n.id).outer;
    const axis = Math.sin(this.lat);
    c.save();
    c.translate(x, y);
    c.rotate(-this.roll);
    c.scale(r * outer, r * outer * Math.max(0.007, Math.abs(axis)));
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    const bands =
      n.id === "vega"
        ? [
            [0, 0],
            [0.37, 0],
            [0.52, 0.22],
            [0.59, 0.13],
            [0.74, 0.34],
            [0.9, 0.14],
            [1, 0],
          ]
        : [
            [0, 0],
            [0.38, 0],
            [0.48, 0.38],
            [0.54, 0.22],
            [0.56, 0.03],
            [0.62, 0.08],
            [0.67, 0.43],
            [0.72, 0.05],
            [0.835, 0.02],
            [0.875, 0.48],
            [0.91, 0.76],
            [0.955, 0.21],
            [1, 0],
          ];
    for (const [s, a] of bands)
      grad.addColorStop(
        s,
        "rgba(" +
          (n.id === "vega" ? "200,223,255" : "255,185,126") +
          "," +
          a +
          ")",
      );
    c.fillStyle = grad;
    c.fillRect(-1, axis >= 0 === front ? 0 : -1, 2, 1);
    c.restore();
  }
  drawStar(c, n, x, y, r, t) {
    const dusty = n.id === "fomalhaut" || n.id === "vega";
    if (dusty) this.debris(c, n, x, y, r, false);
    c.save();
    c.translate(x, y);
    c.rotate(-this.roll);
    c.translate(-x, -y);
    const pulse = n.starType === "variable" ? 1 + 0.044 * Math.sin(t * 1.6) : 1;
    r *= pulse;
    glow(c, x, y, r * 2.75, n.color, 0.47, 0.24);
    glow(c, x, y, r * 1.83, n.color, 0.79, 0.32);
    if (n.starType === "pulsar") {
      c.save();
      c.translate(x, y);
      // The beam co-rotates with the pole. Slow the sweep to show the
      // projected geometry without flashing at the true pulse frequency.
      const beamAxis = viewVector(
        { yaw: this.yaw, lat: this.lat, roll: 0 },
        {
          x: 0.39 * Math.cos(t * 1.67),
          y: 0.39 * Math.sin(t * 1.67),
          z: 0.92,
        },
      );
      c.rotate(Math.atan2(beamAxis.y, beamAxis.x) - Math.PI / 2);
      c.scale(1, Math.max(0.015, Math.hypot(beamAxis.x, beamAxis.y)));
      for (let i = 0; i < 2; i++) {
        const beam = c.createLinearGradient(0, 0, 0, r * 5);
        beam.addColorStop(0, "#c9f7ff");
        beam.addColorStop(0.3, "#60caff8a");
        beam.addColorStop(1, "#3faaff00");
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(-0.12 * r, 0);
        c.lineTo(-0.63 * r, 5 * r);
        c.lineTo(0.63 * r, 5 * r);
        c.lineTo(0.12 * r, 0);
        c.fill();
        c.rotate(Math.PI);
      }
      c.restore();
    }
    if (!this.star?.draw(c, n, x, y, r, t, this.yaw, this.lat)) {
      c.save();
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.clip();
      const tex = this.photos.get("./assets/textures/sun.webp");
      const g = c.createRadialGradient(x, y, r * 0.11, x, y, r);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.6, n.color);
      g.addColorStop(1, n.color + "a8");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (tex) {
        c.globalCompositeOperation = "luminosity";
        c.globalAlpha *= 0.65;
        const u = ((((this.yaw + t * 0.042) % TAU) + TAU) % TAU) / TAU;
        for (let i = 0; i < 2; i++)
          c.drawImage(tex, x - r + (i - u) * 4 * r, y - r, 4 * r, 2 * r);
      }
      c.restore();
    }
    c.restore();
    if (dusty) this.debris(c, n, x, y, r, true);
  }
  renderPlanet(c, alpha) {
    if (this.globes) {
      const period = this.node.satellite
        ? this.node.period * 24
        : this.node.body.rotationHours;
      const spin =
        period && !this.reduced.matches
          ? (TAU * (Date.now() - this.rotationEpoch)) / (period * 3600000)
          : 0;
      this.globes.start(this.w, this.h, this.dpr);
      this.globes.render(
        c,
        this.node.body,
        this.x,
        this.y,
        this.width / 2,
        this.yaw + spin,
        this.lat,
        alpha,
        this.roll,
        true,
      );
    } else glow(c, this.x, this.y, this.width * 0.36, this.node.body.color);
  }
  drawSystemPreview(c, system, x, y, size, t) {
    let sample = this.previews.get(system.id);
    const now = Date.now();
    if (!sample || now - sample.stamp > 60000) {
      const pose = systemPose(system);
      sample = {
        pose,
        stamp: now,
        tracks: projectOrbits(
          system,
          pose,
          { x: 0, y: 0, r: 0.47 },
          sampleOrbits(system, now, 48),
        ),
      };
      this.previews.set(system.id, sample);
    }
    c.save();
    c.lineWidth = 0.9;
    c.strokeStyle = "#c8d3e467";
    c.beginPath();
    for (const { path } of sample.tracks) {
      c.moveTo(x + path[0].x * size, y + path[0].y * size);
      for (const p of path) c.lineTo(x + p.x * size, y + p.y * size);
    }
    c.stroke();
    for (const p of sample.tracks) {
      const body = objects.get(p.id).body;
      const r = clamp(
        size * (0.01 + 0.007 * Math.sqrt(body.diameterKm / 12756)),
        1.3,
        7.5,
      );
      c.fillStyle = paletteColor(body);
      c.beginPath();
      c.arc(x + p.x * size, y + p.y * size, r, 0, TAU);
      c.fill();
    }
    drawHost(
      c,
      system,
      x,
      y,
      clamp(size * 0.044 * (0.6 + 0.4 * Math.sqrt(system.radius || 1)), 3, 21),
      t,
      sample.pose,
    );
    c.restore();
  }

  drawPaths(c, zoom, side) {
    if (!this.orbits) return;
    const { focus } = this;
    c.save();
    for (const orbit of this.orbits) {
      const active = this.hovered === orbit.id;
      c.beginPath();
      for (const arc of orbit[side]) {
        for (let i = 0; i < arc.length; i++) {
          const p = arc[i];
          const x = this.x + (p.x - focus.x) * zoom;
          const y = this.y + (p.y - focus.y) * zoom;
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
      }
      c.strokeStyle = active
        ? "#ffd79b"
        : side === "back"
          ? "#ced9f036"
          : "#e6d6ac73";
      c.lineWidth = active ? 1.55 : 0.85;
      c.stroke();
    }
    c.restore();
  }

  drawOrbitScene(c, zoom, labels, alpha) {
    const { focus, node: n, width, x, y } = this;
    const fore = this.overlay ? this.front : c;
    if (this.overlay) {
      fore.clearRect(0, 0, this.w, this.h);
      fore.globalAlpha = alpha;
    }
    this.drawPaths(c, zoom, "back");
    if (n.id === "sol" && this.encounters) {
      const project = systemCamera(n.system, this, { x, y, r: width * 0.5 });
      this.encounters.draw(c, Date.now(), project, alpha, zoom);
    }
    const center = n.system ? this.points.get(n.starId) : null;
    const r = center ? center.width * zoom * 0.5 : width * 0.5;
    const ordered = [...this.points].sort((a, b) => a[1].z - b[1].z);
    for (const [id, p] of ordered) {
      p.px = x + (p.x - focus.x) * zoom;
      p.py = y + (p.y - focus.y) * zoom;
      p.size = p.width * zoom;
      p.drawRadius = p.size * 0.5;
      const dx = p.px - x,
        dy = p.py - y;
      // A far moon never steals a tap on its host. Keep its callout
      // accessible and draw a dashed leader to the occulted position.
      p.hiddenByHost =
        p.z < 0 &&
        (n.body
          ? intersections(n.id, this.lat, this.roll, dx / r, -dy / r)
              .surface !== -Infinity
          : Math.hypot(dx, dy) < r);
      labels.push({ id, x: p.px, y: p.py, size: p.size });
    }
    const drawSide = (ctx, front) => {
      for (const [id, p] of ordered) {
        if (p === center || p.z >= 0 !== front) continue;
        const obj = objects.get(id);
        if (n.companion) {
          glow(ctx, p.px, p.py, p.size * 1.8, obj.color, 0.78, 0.29);
          flare(ctx, p.px, p.py, p.size * 3, obj.color);
        } else if (obj.satellite && obj.image) {
          this.drawSatellite(ctx, obj, p);
        } else if (this.drawMiniature) {
          this.drawMiniature(
            ctx,
            obj.body,
            p.px,
            p.py,
            p.drawRadius,
            p.pose || this,
          );
        } else this.drawOrbiter(ctx, obj, p.px, p.py, p.size * 1.75);
      }
    };
    drawSide(c, false);
    if (n.body) this.renderPlanet(c, alpha);
    else if (n.starType) this.drawStar(c, n, x, y, r, this.clock);
    else drawHost(c, n.system, x, y, r, this.clock, this);
    this.drawPaths(fore, zoom, "front");
    drawSide(fore, true);
    if (this.overlay) fore.globalAlpha = 1;
  }

  // Clip the spacecraft previews so their dark rectangular backgrounds
  // never cover a planet during a transit. The full observations are kept
  // intact in each moon's own view.
  drawSatellite(c, n, { px: x, py: y, drawRadius: r }) {
    const img = this.photos.object(n);
    if (!img) {
      glow(c, x, y, r * 2, "#b8c5ef", 0.8);
      return;
    }
    const crop = {
      iapetus: [0.755, 0.5, 0.39],
      dione: [0.47, 0.456, 0.52],
      mimas: [0.48, 0.5, 0.64],
      titan: [0.496, 0.52, 0.448],
      rhea: [0.508, 0.494, 0.68],
      deimos: [0.49, 0.51, 0.67],
      enceladus: [0.51, 0.51, 0.59],
    }[n.id] || [0.5, 0.5, 0.99];
    const size = img.width * crop[2];
    c.save();
    c.translate(x, y);
    c.rotate(-this.roll);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.clip();
    c.fillStyle = "#101728";
    c.fillRect(-r, -r, r * 2, r * 2);
    c.drawImage(
      img,
      img.width * crop[0] - size / 2,
      img.height * crop[1] - size / 2,
      size,
      size,
      -r,
      -r,
      r * 2,
      r * 2,
    );
    c.strokeStyle = "#e5f2ff75";
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }
  drawOrbiter(c, obj, x, y, size) {
    if (obj.starType) {
      flare(c, x, y, size * 2.8, obj.color);
      return;
    }
    const r = Math.max(3, size * 0.285);
    const thumb =
      !obj.body.letter &&
      this.photos.get("./assets/textures/thumbs/" + obj.id + ".webp");
    if (thumb) {
      const d = obj.id === "saturn" ? r * 3.8 : r * 2.35;
      c.drawImage(thumb, x - d / 2, y - d / 2, d, d);
    } else {
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.42, paletteColor(obj.body));
      g.addColorStop(1, "#0c0c12");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }
  drawExpansion(c, zoom) {
    const f = this.node.scaleFactor(this.epoch),
      s = this.width * f;
    const x = this.x,
      y = this.y;
    const alpha = c.globalAlpha;
    c.save();
    c.translate(x, y);
    const axis = viewVector(this, { x: 1, y: 0, z: 0 });
    const across = viewVector(this, { x: 0, y: 1, z: 0 });
    const up = viewVector(this, { x: 0, y: 0, z: 1 });
    for (const p of skyParticles) {
      const offset = p.z - 0.8;
      const distance = Math.max(
        0.3,
        1.15 -
          (p.x * axis.depth + p.y * across.depth + offset * up.depth) * 0.62,
      );
      const a =
        (s * (p.x * axis.x + p.y * across.x + offset * up.x)) / distance;
      const b =
        (s * (p.x * axis.y + p.y * across.y + offset * up.y)) / distance;
      if (Math.abs(a) > this.w || Math.abs(b) > this.h) continue;
      c.fillStyle = p.lum > 0.78 ? "#ffdfaa" : "#c5dcff";
      c.globalAlpha = alpha * (0.18 + 0.6 * p.lum);
      const w = (0.4 + p.lum * 1.5) / distance;
      if (w > 3.2)
        flare(c, a, b, w * 4, p.lum > 0.78 ? "#ffdfaa" : "#c5dcff", 0.75);
      else {
        c.beginPath();
        c.arc(a, b, w * 0.55, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    const separation = s * 0.228;
    const dx = (axis.x * separation) / 2,
      dy = (axis.y * separation) / 2;
    c.save();
    c.strokeStyle = "#ffe2ab9c";
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(x - dx, y - dy);
    c.lineTo(x + dx, y + dy);
    c.stroke();
    c.restore();
    flare(c, x - dx, y - dy, 65 * zoom, "#ffcd82");
    flare(c, x + dx, y + dy, 65 * zoom, "#ffcd82");
    c.fillStyle = "#ffe6b6";
    c.textAlign = "center";
    c.font = "13px Geist, sans-serif";
    c.fillText(f.toFixed(2) + " × spacing", x, y - 24);
  }
  placeStars(items, zoom) {
    const occupied = [];
    for (const { id, x, y } of items) {
      const el = this.pinsById.get(id);
      const visible = x >= 0 && y >= 0 && x <= this.w && y <= this.h;
      if (el.hidden === visible) el.hidden = !visible;
      if (!visible) continue;
      const point = this.points.get(id);
      const d = clamp(point.separation * zoom, 4, 44);
      const style = el.style;
      const box = Math.floor(d);
      if (el.size !== box) {
        el.size = box;
        style.width = style.height = box + "px";
      }
      style.transform =
        "translate3d(" +
        (x - box * 0.5).toFixed(1) +
        "px," +
        (y - box * 0.5).toFixed(1) +
        "px,0)";
      const half = objects.get(id).name.length * 3.35 + 4;
      const show =
        x > half + 4 &&
        x < this.w - half - 4 &&
        y > (this.h < 560 ? 84 : this.night ? 154 : 124) &&
        y < this.h - (this.h < 560 ? 95 : 184) &&
        occupied.length < (this.w < 600 ? 9 : 20) &&
        !occupied.some(
          (u) =>
            Math.abs(y - u.y) < 32 && Math.abs(x - u.x) < half + u.half + 8,
        ) &&
        !items.some(
          (p) =>
            p.id !== id &&
            Math.abs(p.x - x) < half + 3 &&
            Math.abs(p.y - y - 14) < 10,
        );
      if (show) occupied.push({ x, y, half });
      el.classList.toggle("named", show);
    }
  }
  placePins(items) {
    const used = [],
      small = this.w < 600;
    const orbit = this.orbitScene;
    // Long names and tightly spaced planet pairs need their own clearance.
    // Measure once per layout, before writing the new positions.
    if (this.labelWidthsDirty) {
      for (const el of this.pinsById.values())
        el.labelWidth = el.firstElementChild.firstElementChild.offsetWidth;
      if (orbit) {
        const mast = document
          .querySelector(".sky-mast")
          .getBoundingClientRect();
        const footer = document
          .querySelector(".scale-bar")
          .getBoundingClientRect();
        this.calloutFrame = {
          width: this.w,
          top: mast.bottom + 2,
          bottom: footer.top - 3,
        };
        this.boxes = [
          ...this.stage.querySelectorAll(
            "#ancestry,#siblings,#credits,#sky-title,#sky-desc,.object-actions",
          ),
        ]
          .map((el) => el.getBoundingClientRect())
          .filter((box) => box.width && box.height);
      }
      this.labelWidthsDirty = false;
    }
    if (orbit) used.push(...this.boxes);
    const host =
      orbit && !this.node.system
        ? { x: this.x, y: this.y, r: this.width / 2 }
        : null;
    for (const { id, x, y, size } of items) {
      const el = this.pinsById.get(id),
        n = objects.get(id);
      const w =
        el.labelWidth ||
        Math.min(
          small ? 103 : 200,
          shortName(n).length * (small ? 6 : 7.4) + 19,
        );
      const point = this.points.get(id);
      const shown = x > 4 && x < this.w - 4 && y > 3 && y < this.h - 3;
      if (!shown) {
        el.hidden = true;
        continue;
      }
      el.hidden = false;
      const target = chartFor(this.node.id);
      let d = clamp(
        size * (target ? 0.66 : 1),
        small ? 44 : 46,
        this.w * 0.247,
      );
      if (orbit) {
        // Keep hover targets on opposite sides of their midpoint. The
        // screen-space picker below still gives a finger its full tolerance.
        for (const p of items)
          if (p.id !== id) {
            d = Math.max(6, Math.min(d, Math.hypot(x - p.x, y - p.y) - 1));
          }
      }
      const tightMap = target && this.w >= 550 && this.h < 560;
      const dy =
        this.node.id === "universe" && chapterOffset[id]
          ? Math.max(18, size * chapterOffset[id] + (small ? 7 : 11))
          : tightMap
            ? Math.min(this.h * 0.073, Math.max(16, size * 0.45 + 7))
            : target && (n.asteroid || (n.satellite && n.image))
              ? size * 0.45 + 9
              : target && n.body
                ? Math.min(34, size * 0.36) + (small ? 12 : 16)
                : target
                  ? Math.max(
                      small ? 16 : 20,
                      size *
                        (n.starType
                          ? 0.34
                          : n.system
                            ? 0.335
                            : n.id === "sombrero" || n.id === "sculptor"
                              ? 0.159
                              : 0.285) +
                        (small ? 3 : 6),
                    )
                  : Math.max(19, d * 0.54 + 6);
      const fitX = (center) => clamp(center - w / 2, 6, this.w - w - 6);
      let left = fitX(x),
        labelY = y + dy;
      if (orbit) {
        const slot = orbitLabel(
          { x, y, size },
          w,
          this.calloutFrame,
          items,
          used,
          host,
        );
        left = slot.left;
        labelY = slot.y;
        used.push(slot);
        const blocked = point.hiddenByHost;
        if (el.blocked !== blocked) {
          el.blocked = blocked;
          el.style.pointerEvents = blocked ? "none" : "";
          el.firstElementChild.style.pointerEvents = blocked ? "none" : "";
          const label = el.firstElementChild.firstElementChild;
          label.style.color = blocked ? "#bdc3cc" : "";
          label.style.fontStyle = blocked ? "italic" : "";
          el.firstElementChild.title = blocked
            ? n.name + " · behind " + this.node.name
            : "";
        }
      } else {
        const candidates = [dy, -dy, dy + 30, -dy - 30, dy + 60, -dy - 60];
        for (const offset of candidates) {
          const ly = y + offset;
          if (ly > this.h - 75 || ly < 65) continue;
          if (
            used.some(
              (u) =>
                Math.abs(u.y - ly) < 29 &&
                left < u.right + 5 &&
                left + w > u.left - 5,
            )
          )
            continue;
          labelY = ly;
          break;
        }
        used.push({ left, right: left + w, y: labelY });
      }
      if (
        orbit &&
        (point.hiddenByHost ||
          Math.hypot(left + w / 2 - x, labelY - y) > size / 2 + 19) &&
        (this.stage.dataset.labels !== "off" || this.hovered === id)
      ) {
        const c = this.overlay ? this.front : this.ctx;
        c.save();
        if (point.hiddenByHost) c.setLineDash([2, 4]);
        c.strokeStyle = point.hiddenByHost ? "#ffdfac9e" : "#ffe4ac8a";
        c.lineWidth = 0.8;
        c.beginPath();
        const endX = clamp(x, left, left + w),
          endY = clamp(y, labelY - 9, labelY + 9);
        const distance = Math.hypot(endX - x, endY - y),
          start = point.hiddenByHost ? 0 : size * 0.54;
        if (distance > start + 2) {
          c.moveTo(
            x + ((endX - x) * start) / distance,
            y + ((endY - y) * start) / distance,
          );
          c.lineTo(endX, endY);
          c.stroke();
        }
        c.restore();
      }
      const box = Math.round(d);
      if (el.size !== box) {
        el.size = box;
        el.style.width = el.style.height = box + "px";
      }
      el.style.transform =
        "translate3d(" +
        (x - box / 2).toFixed(1) +
        "px," +
        (y - box / 2).toFixed(1) +
        "px,0)";
      const text = el.firstElementChild.firstElementChild;
      if (el.children.length > 1)
        el.lastElementChild.style.left = (box / 2 + left - x).toFixed(1) + "px";
      text.style.left = (box / 2 + left + w / 2 - x).toFixed(1) + "px";
      el.style.setProperty("--offset", (labelY - y).toFixed(1) + "px");
    }
  }
  nearest(px, py) {
    let hit = 0,
      chosen;
    for (const [id, p] of this.points) {
      const distance = Math.hypot(p.px - px, p.py - py);
      const score =
        1 - distance / (this.polar ? 21 : Math.max(37, p.size * 0.52));
      if (score > hit) {
        hit = score;
        chosen = id;
      }
    }
    return chosen;
  }
  constrainPan() {
    const z = this.goalZoom;
    const fit = this.inspecting ? { x: this.w / 2, y: this.h / 2 } : this.focus;
    const extent = this.rotatable
      ? (fit.extent ??
          0.5 * fit.width * Math.max(1, figure(this.node.id).outer)) * z
      : 0;
    const bound = (screen, center) =>
      this.rotatable
        ? [
            Math.min(0, screen * 0.1 - center - extent),
            Math.max(0, screen * 0.9 - center + extent),
          ]
        : [
            -(0.28 * screen + (screen - center) * Math.max(0, z - 1)),
            0.28 * screen + center * Math.max(0, z - 1),
          ];
    this.goalX = clamp(this.goalX, ...bound(this.w, fit.x));
    this.goalY = clamp(this.goalY, ...bound(this.h, fit.y));
  }
  changeZoom(factor, px, py, cross = true, to, angle = 0) {
    if ((this.flight && cross) || !this.node || !(factor > 0)) return;
    this.guide = null;
    const focus = this.inspecting
      ? { x: this.w / 2, y: this.h / 2 }
      : this.focus;
    const from = { x: px ?? focus.x, y: py ?? focus.y };
    const before = this.goalZoom;
    const limit = 6;
    this.goalZoom = clamp(before * factor, 1, limit);
    this.zoomState(this.goalZoom, limit);
    const turnBy =
      this.rotatable || (this.node.image && !this.inspecting) ? angle : 0;
    const p = anchorPan(
      focus,
      { x: this.goalX, y: this.goalY },
      from,
      to || from,
      this.goalZoom / before,
      turnBy,
    );
    this.goalX = p.x;
    this.goalY = p.y;
    if (this.rotatable) this.roll -= turnBy;
    else this.imageRoll += turnBy;
    if (this.goalZoom === 1 && before > 1 && !to) this.goalX = this.goalY = 0;
    this.constrainPan();
    if (to) {
      // Touch movement follows the fingers immediately, with no phase lag.
      this.panX = this.goalX;
      this.panY = this.goalY;
      this.zoom = this.goalZoom;
    }
    // Enter a destination only on activation. A wheel notch over a densely
    // labelled region should magnify it, never jump to a different object.
    if (
      cross &&
      factor < 1 &&
      before <= 1 &&
      !this.inspecting &&
      !this.polar &&
      this.node.parent
    ) {
      const now = performance.now();
      this.wheelOut =
        (now - this.lastWheel < 270 ? this.wheelOut : 0) - Math.log(factor);
      this.lastWheel = now;
      if (this.wheelOut > 0.22) {
        this.wheelOut = 0;
        this.travel(-1);
      }
    } else this.wheelOut = 0;
  }
  bindGestures() {
    const stage = this.stage,
      fingers = new Map();
    let start,
      dragged = false;
    const pinch = () => {
      const [a, b] = fingers.values();
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        span: Math.hypot(a.x - b.x, a.y - b.y),
        angle: Math.atan2(a.y - b.y, a.x - b.x),
      };
    };
    const onUI = (e) =>
      !e.target.closest("#focus-object") &&
      e.target.closest(
        "button,input,section,nav,dialog,#credits,#tour-controls,#siblings,#image-tools",
      );
    stage.addEventListener(
      "wheel",
      (e) => {
        if (onUI(e)) return;
        e.preventDefault();
        if (this.flight) return;
        this.interrupt();
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.h : 1;
        this.changeZoom(
          Math.exp(-clamp(e.deltaY * unit, -250, 250) * 0.0022),
          e.clientX,
          e.clientY,
        );
      },
      { passive: false },
    );
    stage.addEventListener("pointerdown", (e) => {
      if (onUI(e) || e.button !== 0 || fingers.size >= 2) return;
      this.interrupt();
      const p = { x: e.clientX, y: e.clientY };
      fingers.set(e.pointerId, p);
      if (fingers.size === 1) {
        start = p;
        dragged = false;
      } else {
        this.dragging = dragged = true;
        for (const id of fingers.keys()) {
          if (!stage.hasPointerCapture(id)) stage.setPointerCapture(id);
        }
      }
    });
    stage.addEventListener("pointermove", (e) => {
      this.pointerX = e.clientX / this.w - 0.5;
      this.pointerY = e.clientY / this.h - 0.5;
      const prev = fingers.get(e.pointerId);
      if (!prev) {
        if (
          !this.flight &&
          this.node?.id === "sol" &&
          this.encounters &&
          !this.dragging
        ) {
          const hit =
            !onUI(e) && !e.target.closest(".map-pin")
              ? this.encounters.hover(e.clientX, e.clientY, 9)
              : this.encounters.hover(-10000, -10000, 0);
          stage.style.cursor = hit ? "pointer" : "";
        }
        return;
      }
      const next = { x: e.clientX, y: e.clientY };
      if (fingers.size === 2) {
        const before = pinch();
        fingers.set(e.pointerId, next);
        const after = pinch();
        if (before.span > 3 && after.span > 3) {
          const twist = after.angle - before.angle;
          this.changeZoom(
            after.span / before.span,
            before.x,
            before.y,
            false,
            after,
            Math.atan2(Math.sin(twist), Math.cos(twist)),
          );
        }
        return;
      }
      if (!dragged && Math.hypot(next.x - start.x, next.y - start.y) < 5)
        return;
      if (!dragged) stage.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, next);
      this.dragging = dragged = true;
      const dx = next.x - prev.x,
        dy = next.y - prev.y;
      if (this.rotatable && !e.shiftKey) {
        const sensitivity = this.node.system
          ? 0.39
          : this.node.scaleFactor
            ? 0.62
            : 0.5;
        const scale = 1 / Math.max(84, this.width * sensitivity);
        Object.assign(this, turn(this, dx * scale, dy * scale));
      } else if (this.node.image && !this.inspecting && e.shiftKey) {
        this.imageRoll += dx / Math.max(95, this.width * 0.36);
      } else {
        this.guide = null;
        this.goalX += dx;
        this.goalY += dy;
        this.constrainPan();
        this.panX = this.goalX;
        this.panY = this.goalY;
      }
    });
    const release = (e) => {
      if (e.type === "lostpointercapture" && e.target !== stage) return;
      fingers.delete(e.pointerId);
      if (!fingers.size) this.dragging = false;
    };
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      stage.addEventListener(event, release);
    stage.addEventListener("pointerleave", () => {
      if (this.node?.id === "sol") this.encounters?.hover(-10000, -10000, 0);
      stage.style.cursor = "";
    });
    stage.addEventListener("click", (e) => {
      if (onUI(e)) return;
      const onObject = e.target.closest("#focus-object");
      if (e.detail === 0) {
        if (onObject) this.showDetails(this.node.id);
        return;
      }
      if (dragged) {
        e.preventDefault();
        dragged = false;
        return;
      }
      if (
        this.orbitScene &&
        !this.flight &&
        !this.touring &&
        !this.inspecting &&
        !e.defaultPrevented
      ) {
        // A label is an unambiguous link, even if its leader points behind
        // the planet. For overlapping disks use the final rendered geometry.
        if (
          e.target.closest(".pin-label") ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          e.shiftKey
        )
          return;
        const x = e.clientX,
          y = e.clientY;
        const direct = e.target.closest(".map-pin")?.dataset.id;
        if (
          this.node.id === "sol" &&
          !nearbyOrbiters(this.points, x, y, 0).length &&
          this.encounters?.pick(x, y, 4)
        ) {
          e.preventDefault();
          return;
        }
        const hits = nearbyOrbiters(
          this.points,
          x,
          y,
          e.pointerType === "touch" || this.w < 650 ? 22 : 16,
        );
        if (hits.length) {
          e.preventDefault();
          if (hits.length > 1) this.chooseStars(hits, x, y);
          else this.travel(1, hits[0]);
        } else if (this.node.id === "sol" && this.encounters?.pick(x, y, 14))
          e.preventDefault();
        else if (!direct && onObject) this.showDetails(this.node.id);
        return;
      }
      if (
        this.polar &&
        !this.flight &&
        !this.touring &&
        !e.defaultPrevented &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey &&
        (!e.target.closest("a") || e.target.closest(".pin-link"))
      ) {
        const direct = e.target.closest(".map-pin")?.dataset.id;
        const radius = e.pointerType === "touch" || this.w < 650 ? 25 : 16;
        const hits = nearbyTargets(
          this.points,
          e.clientX,
          e.clientY,
          this.w,
          this.h,
          radius,
          direct,
        );
        if (hits.length > 1) {
          e.preventDefault();
          this.chooseStars(hits, e.clientX, e.clientY);
        } else if (!direct && hits.length) this.travel(1, hits[0]);
        return;
      }
      if (
        e.target.closest("a") ||
        this.flight ||
        this.inspecting ||
        this.touring
      )
        return;
      const id = this.nearest(e.clientX, e.clientY);
      if (id && (!onObject || this.node.system)) this.travel(1, id);
      else if (onObject) this.showDetails(this.node.id);
    });
    stage.addEventListener("dblclick", (e) => {
      if (!onUI(e) && this.inspecting)
        this.changeZoom(
          this.goalZoom > 1.2 ? 1 / this.goalZoom : 2.3,
          e.clientX,
          e.clientY,
        );
    });
  }
}
