import { figure, turn, homePose, ringTarget } from "./orientation.js";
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
import { orbitalPosition, orbitPath, exoplanetPosition } from "./astronomy.js";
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
  andromeda: [[-0.1, -0.105]],
  triangulum: [[0.09, -0.12]],
  lmc: [[0.134, 0.034]],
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
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.pins = stage.querySelector("#sky-pins");
    this.photos = new SkyPhotos();
    this.background = new SkyBackground(this.photos);
    this.points = new Map();
    this.pinsById = new Map();
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.epoch = 1;
    this.depth = 0;
    this.tick = 0;
    this.clock = 0;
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
    Object.assign(this, homePose(this.node?.id));
    this.wheelTarget = null;
    this.lastWheel = 0;
    this.zoomState(1);
  }
  resize() {
    const { width: w, height: h } = this.stage.getBoundingClientRect();
    if (!w || !h) return;
    this.labelWidthsDirty = true;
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
      this.layout();
      this.draw(performance.now());
    }
  }
  prepare(n) {
    if (n.image) this.photos.object(n, true);
    if (n.body && !this.glLoading)
      this.glLoading = import("./globes.js")
        .then(({ Globes }) => {
          this.globes = new Globes(this.glCanvas);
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
    }
    this.inspecting = false;
    this.hovered = null;
    this.node = n;
    this.night = n.id === "night-sky";
    this.polar = this.night || n.id === "star-chart";
    this.stage.classList.toggle("night", this.night);
    this.stage.classList.toggle("polar", this.polar);
    this.chartPages ??= new Map();
    this.center();
    this.orbits = null;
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
      const dest = back || this.focus;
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
        this.node.system && obj.starType && obj.id !== "sun"
          ? "Host star"
          : shortName(obj);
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
    if (chartFor(n.id)) {
      this.focus = { x: w * 0.5, y: h * 0.46, width: Math.min(w, h * 1.5) };
      const projected = this.night
        ? horizonMap(this.sky?.targets || [], w, h)
        : projectChart(n.id, w, h, this.chartPages.get(n.id) || 0);
      for (const p of projected) this.points.set(p.id, p);
    } else if (n.system) {
      this.focus = { x: cx, y: cy, width: span * 0.94 };
      this.orbits = null;
      this.computeOrbits();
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
      // Moon targets are a navigation layout. They stay clear of the body
      // and its rings as the user turns the camera.
      if (n.body && n.id !== "earth" && n.children.length) {
        this.focus.width *= 0.77;
        const rowCount = Math.ceil(n.children.length / 2);
        n.children.forEach((id, i) => {
          const col = i % 2 === 0 ? -1 : 1,
            row = Math.floor(i / 2);
          const radius = Math.min(
            span * 0.408,
            w * 0.29 + (portrait ? w * 0.099 : 0),
          );
          this.points.set(id, {
            x: cx + radius * col,
            y:
              cy +
              (row - (rowCount - 1) * 0.5) *
                Math.min(h * (widePhone ? 0.15 : 0.125), span * 0.275) -
              (widePhone ? 5 : 12) +
              (rowCount === 1 ? col * span * 0.12 : 0),
            width: Math.min(75, span * 0.135),
            depth: 1,
          });
        });
      }
      if (n.id === "earth") {
        const d = this.focus.width;
        this.points.set("moon", {
          x: cx + d * 0.703,
          y: cy - d * 0.33,
          width: d * 0.205,
          depth: 1,
        });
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
  computeOrbits() {
    const n = this.node,
      now = Date.now(),
      bodies = n.system.planets;
    const { x: cx, y: cy, width } = this.focus;
    this.orbitStamp = now;
    this.orbits = bodies.map((p, i) => {
      const solar = n.id === "sol",
        point = solar ? orbitalPosition(p.id, now) : exoplanetPosition(p, now);
      const path = solar
        ? orbitPath(p.id, 128, now)
        : Array.from({ length: 97 }, (_, j) => ({
            x: p.distanceAU * Math.cos((j * TAU) / 96),
            y: p.distanceAU * Math.sin((j * TAU) / 96),
            z: 0,
          }));
      const scale =
        ((0.11 + (0.86 * (i + 1)) / bodies.length) * width * 0.503) /
        p.distanceAU;
      const project = (q) => [
        cx + (q.x * 0.97 - q.y * 0.22) * scale,
        cy + (q.y * 0.97 + q.x * 0.22 - q.z * 0.65) * scale * 0.63,
      ];
      const [x, y] = project(point);
      this.points.set(p.id, {
        x,
        y,
        width: clamp(width * 0.037, 22, 41),
        depth: 1,
      });
      return path.map(project);
    });
    this.points.set(n.starId, {
      x: cx,
      y: cy,
      width: clamp(width * 0.06, 28, 52),
      depth: 1,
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
    return {
      ...frame,
      zoom: this.zoom,
      panX: this.panX,
      panY: this.panY,
      depth: this.depth,
    };
  }
  draw(t) {
    const { ctx: c, node: n, w, h, dpr, clock } = this;
    if (!n || !w || !h) return;
    if (n.system && Date.now() - this.orbitStamp > 60000) this.computeOrbits();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = this.camera(t),
      f = this.flight;
    if (this.inspecting) {
      const pic = this.photos.get(n.image);
      if (pic) {
        const s = Math.min(w / pic.width, h / pic.height) * this.zoom;
        const excessX = Math.max(0, (pic.width * s - w) / 2),
          excessY = Math.max(0, (pic.height * s - h) / 2);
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
    const drift = this.reduced.matches || this.polar ? 0 : 1;
    const driftX = drift * (Math.sin(clock * 0.16) * 2.2 + this.driftX * 8),
      driftY = drift * (Math.cos(clock * 0.13) * 1.5 + this.driftY * 6);
    const breathe =
      1 + drift * (this.touring ? 0.025 : 0.006) * Math.sin(clock * 0.19);
    const zoom = cam.scale * this.zoom * breathe;
    const x = cam.tx + cam.scale * (base.x + this.panX + driftX),
      y = cam.ty + cam.scale * (base.y + this.panY + driftY);
    this.x = x;
    this.y = y;
    this.width = base.width * zoom;
    c.save();
    c.globalAlpha = cam.alpha;
    if (this.night) drawHorizon(c, w, h, x, y, zoom, this.sky?.light);
    else if (this.polar) drawGrid(c, w, h, x, y, zoom);
    else if (n.body) this.renderPlanet(c, cam.alpha);
    else if (n.starType) this.drawStar(c, n, x, y, this.width * 0.5, clock);
    else if (n.image) this.photos.paint(c, n, x, y, this.width, true);
    else if (n.scaleFactor) this.drawExpansion(c, zoom);
    else if (n.system) this.drawOrbits(c, zoom);
    const labels = [];
    for (const [id, point] of this.points) {
      const obj = objects.get(id),
        depth = point.depth;
      const z = zoom / (1 + (1 - depth) * (this.zoom - 1) * 0.49);
      const px = x + (point.x - base.x) * z + driftX * (depth - 1) * 3,
        py = y + (point.y - base.y) * z + driftY * (depth - 1) * 3;
      const size = point.width * z;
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
      } else if (chartFor(n.id)) this.drawTarget(c, obj, px, py, size, clock);
      else if (obj.satellite && obj.image)
        this.photos.paint(c, obj, px, py, size);
      else if (n.system || obj.satellite)
        this.drawOrbiter(c, obj, px, py, size);
      else {
        glow(c, px, py, 14, "#ffdfa1", 0.68);
        c.strokeStyle = "#ffe3ab";
        c.lineWidth = 0.9;
        c.beginPath();
        c.arc(px, py, 6, 0, TAU);
        c.stroke();
      }
      if (!f) labels.push({ id, x: px, y: py, size });
    }
    c.restore();
    if (!f) {
      if (this.polar) this.placeStars(labels, zoom);
      else this.placePins(labels);
      if (!this.subjectTarget.hidden) {
        const wide = n.companion ? 1.92 : 1;
        const high = n.system ? 0.64 : n.image ? 0.78 : 1;
        const tw = Math.round(this.width * wide),
          th = Math.round(this.width * high);
        ringTarget(this.subjectTarget, n.id, this.lat, this.roll, tw > 56);
        const style = this.subjectTarget.style;
        style.width = tw + "px";
        style.height = th + "px";
        style.transform = `translate3d(${x - tw / 2}px,${y - th / 2}px,0)`;
      }
    }
  }
  drawTarget(c, obj, x, y, size, t) {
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
      c.save();
      c.translate(x, y);
      c.rotate(-0.29);
      c.lineWidth = 1;
      obj.system.planets.forEach((p, i) => {
        const r = size * (0.085 + (0.44 * (i + 1)) / obj.system.planets.length),
          angle = TAU * (i * 0.383 + 0.45);
        c.strokeStyle = "#b8cbe266";
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.49, 0, 0, TAU);
        c.stroke();
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(
          Math.cos(angle) * r,
          Math.sin(angle) * r * 0.49,
          clamp(size * 0.012, 1.4, 3.8),
          0,
          TAU,
        );
        c.fill();
      });
      c.restore();
      flare(c, x, y, size * 0.69, obj.system.color);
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
        (obj.id === "whirlpool" && this.node.id === "universe") ||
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
      c.rotate(-0.42 + 0.26 * Math.sin(t * 1.67 + this.yaw));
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
    if (n.companion) {
      const a = t * 0.08 + 0.28;
      const px = x + r * 1.66 * Math.cos(a),
        py = y - r * 1.12 * Math.sin(a);
      if (Math.hypot(px - x, py - y) > r) {
        glow(
          c,
          px,
          py,
          r * n.companion.ratio * 2.2,
          n.companion.color,
          0.92,
          0.4,
        );
        flare(c, px, py, r * n.companion.ratio * 6, n.companion.color);
      }
    }
  }
  renderPlanet(c, alpha) {
    if (this.globes) {
      this.globes.start(this.w, this.h, this.dpr);
      this.globes.render(
        c,
        this.node.body,
        this.x,
        this.y,
        this.width / 2,
        this.yaw +
          this.clock * 0.022 * (this.node.body.rotationHours < 0 ? -1 : 1),
        this.lat,
        alpha,
        this.roll,
      );
    } else glow(c, this.x, this.y, this.width * 0.36, this.node.body.color);
  }
  drawOrbits(c, zoom) {
    const { focus } = this;
    for (const path of this.orbits) {
      c.beginPath();
      for (const [x, y] of path)
        c.lineTo(this.x + (x - focus.x) * zoom, this.y + (y - focus.y) * zoom);
      c.strokeStyle = "#c6d7ee61";
      c.lineWidth = 0.85;
      c.stroke();
    }
  }
  drawOrbiter(c, obj, x, y, size) {
    if (obj.starType) {
      flare(c, x, y, size * 2.8, obj.color);
      return;
    }
    const r = clamp(size * 0.285, 3, 34);
    const thumb =
      !obj.body.letter &&
      this.photos.get("./assets/textures/thumbs/" + obj.id + ".webp");
    if (thumb) {
      const d = obj.id === "saturn" ? r * 3.8 : r * 2.35;
      c.drawImage(thumb, x - d / 2, y - d / 2, d, d);
    } else {
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.42, obj.body.color);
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
    for (const p of skyParticles) {
      const a = (p.x * s) / p.z,
        b = (p.y * s) / p.z;
      if (Math.abs(a) > this.w || Math.abs(b) > this.h) continue;
      c.fillStyle = p.lum > 0.78 ? "#ffdfaa" : "#c5dcff";
      c.globalAlpha = alpha * (0.18 + 0.6 * p.lum);
      const w = (0.4 + p.lum * 1.5) / p.z;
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
    const left = x - separation / 2,
      right = x + separation / 2;
    c.save();
    c.strokeStyle = "#ffe2ab9c";
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(left, y);
    c.lineTo(right, y);
    c.stroke();
    c.restore();
    flare(c, left, y, 65 * zoom, "#ffcd82");
    flare(c, right, y, 65 * zoom, "#ffcd82");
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
    const orbit = this.node.system;
    // Long names and tightly spaced planet pairs need their own clearance.
    // Measure once per layout, before writing the new positions.
    if (this.labelWidthsDirty) {
      for (const el of this.pinsById.values())
        el.labelWidth = el.firstElementChild.firstElementChild.offsetWidth;
      this.labelWidthsDirty = false;
    }
    for (const { id, x, y, size } of items) {
      const el = this.pinsById.get(id),
        n = objects.get(id);
      const w =
        el.labelWidth ||
        Math.min(
          small ? 103 : 200,
          shortName(n).length * (small ? 6 : 7.4) + 19,
        );
      const shown = x > 4 && x < this.w - 4 && y > 3 && y < this.h - 3;
      if (!shown) {
        el.hidden = true;
        continue;
      }
      el.hidden = false;
      const target = chartFor(this.node.id);
      const d = clamp(
        size * (target ? 0.66 : 1),
        small ? 44 : 46,
        this.w * 0.247,
      );
      const tightMap = target && this.w >= 550 && this.h < 560;
      const dy = tightMap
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
      const candidates = [
        [0, dy],
        [0, -dy],
      ];
      if (orbit) {
        const side = w / 2 + dy * 0.82;
        candidates.push(
          [side, 0],
          [-side, 0],
          [side, dy],
          [-side, -dy],
          [side, -dy],
          [-side, dy],
        );
      }
      candidates.push([0, dy + 30], [0, -dy - 30], [0, dy + 60], [0, -dy - 60]);
      for (const [dx, offset] of candidates) {
        const ly = y + offset,
          l = fitX(x + dx);
        if (ly > this.h - 75 || ly < 65) continue;
        if (
          used.some(
            (u) =>
              Math.abs(u.y - ly) < 29 && l < u.right + 5 && l + w > u.left - 5,
          )
        )
          continue;
        if (
          orbit &&
          items.some(
            (p) =>
              p.id !== id &&
              Math.abs(p.y - ly) < p.size * 0.3 + 12 &&
              p.x > l - p.size * 0.3 - 4 &&
              p.x < l + w + p.size * 0.3 + 4,
          )
        )
          continue;
        left = l;
        labelY = ly;
        break;
      }
      if (orbit && Math.hypot(left + w / 2 - x, labelY - y) > dy + 5) {
        const c = this.ctx;
        c.save();
        c.strokeStyle = "#ffe4ac8a";
        c.lineWidth = 0.8;
        c.beginPath();
        const endX = clamp(x, left, left + w),
          endY = clamp(y, labelY - 9, labelY + 9);
        const distance = Math.hypot(endX - x, endY - y),
          start = size * 0.36;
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
      used.push({ left, right: left + w, y: labelY });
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
  changeZoom(
    factor,
    px = this.inspecting ? this.w / 2 : this.focus.x,
    py = this.inspecting ? this.h / 2 : this.focus.y,
    cross = true,
  ) {
    if (this.flight && cross) return;
    const inward = factor > 1;
    const root = this.node.id === "universe",
      inspection = this.inspecting;
    const before = this.goalZoom;
    const limit =
      inspection || this.polar
        ? 6
        : (!this.node.body && this.node.children.length) ||
            chartFor(this.node.id)
          ? 1.85
          : 3.5;
    this.goalZoom = clamp(
      before * factor,
      inspection || root || this.polar ? 1 : 0.6,
      limit,
    );
    this.zoomState(this.goalZoom, limit);
    const ratio = this.goalZoom / before;
    if (!this.node.body && !this.node.starType) {
      const center = inspection ? { x: this.w / 2, y: this.h / 2 } : this.focus;
      this.goalX = clamp(
        (this.goalX + center.x - px) * ratio + px - center.x,
        -this.w * 2.5,
        this.w * 2.5,
      );
      this.goalY = clamp(
        (this.goalY + center.y - py) * ratio + py - center.y,
        -this.h * 2.5,
        this.h * 2.5,
      );
    }
    if ((root || inspection || this.polar) && this.goalZoom === 1 && before > 1)
      this.goalX = this.goalY = 0;
    if (inspection || this.polar || !cross) return;
    const now = performance.now();
    if (inward && (now - this.lastWheel > 330 || !this.wheelTarget))
      this.wheelTarget = this.nearest(px, py) || this.hovered;
    if (!inward) this.wheelTarget = null;
    this.lastWheel = now;
    if (
      this.goalZoom > 1.51 &&
      this.points.size &&
      (!this.node.body || this.wheelTarget)
    )
      this.travel(1, this.wheelTarget || this.nearest(px, py));
    else if (this.goalZoom < 0.77 && !root) this.travel(-1);
  }
  bindGestures() {
    const stage = this.stage,
      fingers = new Map();
    let span = 0,
      start,
      dragged = false;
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
      if (onUI(e) || e.button !== 0) return;
      this.interrupt();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 1) {
        start = [e.clientX, e.clientY];
        dragged = false;
      }
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        span = Math.hypot(a[0] - b[0], a[1] - b[1]);
        dragged = true;
      }
    });
    stage.addEventListener("pointermove", (e) => {
      this.pointerX = e.clientX / this.w - 0.5;
      this.pointerY = e.clientY / this.h - 0.5;
      const prev = fingers.get(e.pointerId);
      if (!prev) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (span > 2 && d > 2)
          this.changeZoom(d / span, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        span = d;
        return;
      }
      if (
        !dragged &&
        Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5
      )
        return;
      if (!dragged) stage.setPointerCapture(e.pointerId);
      this.dragging = dragged = true;
      const dx = e.clientX - prev[0],
        dy = e.clientY - prev[1];
      if (this.node.body || this.node.starType) {
        const scale = 1 / Math.max(90, this.width / 2);
        Object.assign(this, turn(this, dx * scale, dy * scale));
      } else {
        const bound = Math.max(0.54, this.zoom * 0.53);
        this.panX = this.goalX = clamp(
          this.goalX + dx,
          -this.w * bound,
          this.w * bound,
        );
        this.panY = this.goalY = clamp(
          this.goalY + dy,
          -this.h * bound,
          this.h * bound,
        );
      }
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      stage.addEventListener(type, (e) => {
        fingers.delete(e.pointerId);
        if (!fingers.size) this.dragging = false;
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
