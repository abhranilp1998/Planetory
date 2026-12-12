import { objects } from "./cosmic-objects.js";
import { orbitalPosition, orbitPath, exoplanetPosition } from "./astronomy.js";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function randomSequence(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = randomSequence(198906);
const stars = Array.from({ length: 1150 }, () => ({
  x: random(),
  y: random(),
  r: 0.25 + random() ** 3 * 1.15,
  a: 0.15 + random() * 0.64,
  phase: random() * TAU,
}));
const knots = Array.from({ length: 72 }, () => [
  random() * 2.8 - 1.4,
  random() * 2 - 1,
]);
const filaments = [];
for (let i = 0; i < knots.length; i++) {
  const [x, y] = knots[i];
  const near = knots
    .map(([a, b], j) => ({ j, d: Math.hypot(x - a, y - b) }))
    .filter((k) => k.j !== i)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  for (const { j } of near) {
    if (j < i) continue;
    const [a, b] = knots[j];
    for (let n = 0; n < 49; n++) {
      const t = random(),
        s = Math.sin(t * Math.PI) * 0.045,
        blur = (random() + random() - 1) * 0.056;
      filaments.push([
        x + (a - x) * t + s + blur,
        y + (b - y) * t - s + (random() + random() - 1) * 0.048,
        0.3 + random() * 0.85,
        random() * 0.55 + 0.1,
      ]);
    }
  }
}
const galleries = {
  "local-group": [
    [0.04, -0.22],
    [-0.47, 0.14],
    [0.39, 0.19],
    [-0.09, 0.42],
  ],
  universe: [
    [0.13, -0.16],
    [-0.38, 0.21],
    [0.41, 0.28],
  ],
  "solar-neighborhood": [
    [-0.24, 0.03],
    [0.32, -0.27],
    [0.37, 0.32],
  ],
};

export class CosmicScene {
  constructor(stage, travel) {
    this.stage = stage;
    this.travel = travel;
    this.canvas = stage.querySelector("#sky-canvas");
    this.glCanvas = stage.querySelector("#globe-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.pins = stage.querySelector("#sky-pins");
    this.images = new Map();
    this.points = new Map();
    this.epoch = 1;
    this.stamp = 0;
    this.tick = 0;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.center();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(stage);
    this.bindGestures();
    this.frame = this.frame.bind(this);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(this.frameId);
        this.frameId = 0;
      } else this.resume();
    });
    window.addEventListener("pageshow", () => this.resume());
    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    });
    this.resume();
  }
  resume() {
    if (!this.frameId && !document.hidden)
      this.frameId = requestAnimationFrame(this.frame);
  }
  center() {
    this.panX = 0;
    this.panY = 0;
    this.zoom = 1;
    this.yaw = 0.22;
    this.latitude = 0.09;
    this.wheelTotal = 0;
  }
  resize() {
    const rect = this.stage.getBoundingClientRect();
    this.w = rect.width;
    this.h = rect.height;
    this.dpr = Math.min(devicePixelRatio || 1, 1.6);
    this.canvas.width = Math.max(1, Math.round(this.w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * this.dpr));
    this.background = document.createElement("canvas");
    this.background.width = Math.round(this.w * 1.2 * this.dpr);
    this.background.height = Math.round(this.h * 1.2 * this.dpr);
    const ctx = this.background.getContext("2d");
    ctx.scale(this.dpr, this.dpr);
    for (const star of stars) {
      ctx.fillStyle = "rgba(202,207,241," + star.a + ")";
      ctx.fillRect(
        star.x * this.w * 1.2,
        star.y * this.h * 1.2,
        star.r,
        star.r,
      );
    }
  }
  set(node) {
    this.node = node;
    this.center();
    this.epoch = 1;
    this.orbits = null;
    this.orbitStamp = 0;
    this.points.clear();
    this.pins.replaceChildren();
    this.glCanvas.hidden = !node.body;
    for (const id of node.children) {
      const pin = document.createElement("a");
      pin.className = "map-pin";
      pin.href = "#" + id;
      const label = document.createElement("span");
      label.textContent = objects.get(id).name;
      pin.append(label);
      pin.setAttribute("aria-label", "Travel to " + label.textContent);
      this.points.set(id, pin);
      this.pins.append(pin);
    }
    if (node.body && !this.glLoading) {
      this.glLoading = import("./globes.js")
        .then(({ Globes }) => {
          this.globes = new Globes(this.glCanvas);
        })
        .catch(() => {});
    }
    if (node.image) this.image(node.image, true);
    this.tick = 0;
    if (this.w) this.draw(performance.now());
  }
  image(url, mask) {
    if (this.images.has(url)) return this.images.get(url);
    const entry = { ready: null };
    this.images.set(url, entry);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (!mask) {
        entry.ready = img;
        return;
      }
      const surface = document.createElement("canvas"),
        factor = Math.min(1, 1500 / img.naturalWidth);
      surface.width = Math.round(img.naturalWidth * factor);
      surface.height = Math.round(img.naturalHeight * factor);
      const c = surface.getContext("2d");
      c.drawImage(img, 0, 0, surface.width, surface.height);
      c.globalCompositeOperation = "destination-in";
      c.scale(surface.width / 2, surface.height / 2);
      const fade = c.createRadialGradient(1, 1, 0.54, 1, 1, 1.12);
      fade.addColorStop(0, "#000");
      fade.addColorStop(0.66, "#000e");
      fade.addColorStop(1, "#0000");
      c.fillStyle = fade;
      c.fillRect(0, 0, 2, 2);
      entry.ready = surface;
    };
    img.src = url;
    return entry;
  }
  frame(t) {
    this.frameId = 0;
    if (document.hidden) return;
    if (
      this.w &&
      this.node &&
      t - this.tick > (this.reduced.matches ? 92 : 32)
    ) {
      this.draw(t);
      this.tick = t;
    }
    this.resume();
  }
  draw(t) {
    const { ctx: c, w, h, node } = this;
    if (!w || !h || !node) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    this.usedLabels = [];
    const tall = w / h < 1.1;
    this.cx = w * (tall ? 0.52 : 0.65) + this.panX;
    this.cy = h * (tall ? 0.38 : 0.48) + this.panY;
    this.span =
      Math.min(w * (tall ? 0.95 : 0.7), h * (tall ? 0.68 : 1.08)) * this.zoom;
    const anim = this.reduced.matches ? 0 : t * 0.00009;
    const ox = this.panX * 0.15 + Math.sin(anim) * 2,
      oy = this.panY * 0.15 + Math.cos(anim) * 1.5;
    c.drawImage(
      this.background,
      -w * 0.1 + ox,
      -h * 0.1 + oy,
      w * 1.2,
      h * 1.2,
    );
    if (node.body) {
      const r = Math.min(this.span * 0.3, h * 0.34 * this.zoom);
      this.compass(r * 1.26, t);
      if (this.globes) {
        this.globes.start(w, h, this.dpr);
        this.globes.render(
          c,
          node.body,
          this.cx,
          this.cy,
          r,
          this.yaw + anim * 0.23,
          this.latitude,
        );
      } else this.glow(this.cx, this.cy, r * 0.75, node.body.color);
    } else if (node.system) this.drawSystem(t);
    else if (node.scaleFactor) this.drawUniverse(t, true);
    else if (node.id === "universe") this.drawUniverse(t, false);
    else if (node.id === "local-group" || node.id === "solar-neighborhood")
      this.drawGroup(t);
    else this.drawImageScene(t);
  }
  glow(x, y, r, color) {
    const c = this.ctx;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.08, color);
    g.addColorStop(0.32, color + "70");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  compass(r, t) {
    const c = this.ctx;
    c.save();
    c.translate(this.cx, this.cy);
    c.rotate(-0.23);
    c.strokeStyle = "rgba(197,182,236,.22)";
    c.lineWidth = 0.7;
    c.beginPath();
    for (const [a, b] of [
      [0.1, 1.2],
      [2, 2.74],
      [3.2, 4.05],
      [4.6, 5.7],
    ]) {
      c.moveTo(r * Math.cos(a), r * Math.sin(a) * 0.8);
      c.ellipse(0, 0, r, r * 0.8, 0, a, b);
    }
    c.stroke();
    for (let i = 0; i < 96; i++) {
      const a = (i * TAU) / 96,
        k = i % 8 === 0 ? 6 : 2;
      c.beginPath();
      c.moveTo(r * Math.cos(a), r * 0.8 * Math.sin(a));
      c.lineTo((r + k) * Math.cos(a), (r * 0.8 + k) * Math.sin(a));
      c.stroke();
    }
    c.restore();
  }
  photo(img, x, y, width, height, angle = 0) {
    if (!img) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalCompositeOperation = "screen";
    c.drawImage(img, -width / 2, -height / 2, width, height);
    c.restore();
  }
  drawImageScene(t) {
    const n = this.node,
      record = n;
    if (!record.image) return;
    const bitmap = this.image(record.image, true).ready;
    const spiral = record.id === "milky-way";
    const width = this.span * (spiral ? 1.22 : 1.08),
      aspect = bitmap ? bitmap.height / bitmap.width : 1,
      height = width * aspect * (spiral ? 0.75 : 1);
    if (bitmap)
      this.photo(bitmap, this.cx, this.cy, width, height, spiral ? -0.26 : 0);
    if (n.children.length) this.compass(this.span * 0.49, t);
    n.children.forEach((id, i) => {
      const pos =
        n.id === "milky-way"
          ? i === 0
            ? [0.235, 0.087]
            : [0, 0]
          : [0.08, -0.08];
      this.pin(id, this.cx + pos[0] * this.span, this.cy + pos[1] * this.span);
    });
  }
  drawGroup(t) {
    const local = this.node.id === "local-group";
    this.compass(this.span * 0.51, t);
    this.node.children.forEach((id, i) => {
      const [px, py] = galleries[this.node.id][i];
      const x = this.cx + px * this.span * 0.85,
        y = this.cy + py * this.span * 0.83;
      const obj = objects.get(id);
      if (local) {
        const pic = this.image(
          "./assets/deep-sky/" + id + "-thumb.webp",
          true,
        ).ready;
        const w = this.span * [0.3, 0.24, 0.16, 0.13][i];
        if (pic)
          this.photo(
            pic,
            x,
            y,
            w,
            ((w * pic.height) / pic.width) * (i === 0 ? 0.7 : 1),
            i === 0 ? -0.2 : 0,
          );
        this.pin(id, x, y + w * 0.14);
      } else {
        this.glow(
          x,
          y,
          Math.max(11, this.span * [0.067, 0.04, 0.046][i]),
          obj.system.color,
        );
        this.pin(id, x, y + 12);
      }
    });
  }
  drawUniverse(t, model) {
    const c = this.ctx,
      f = model ? this.node.scaleFactor(this.epoch) : 1,
      s = this.span * 0.72 * f;
    c.save();
    c.translate(this.cx, this.cy);
    if (!this.web) {
      const web = document.createElement("canvas");
      const k = 650;
      web.width = 3 * k;
      web.height = 2.2 * k;
      const wc = web.getContext("2d");
      wc.translate(web.width / 2, web.height / 2);
      for (const [x, y, r, a] of filaments) {
        wc.fillStyle = "rgba(181,160,234," + a + ")";
        wc.fillRect(x * k, y * k, r * 1.35, r * 1.1);
      }
      for (const [x, y] of knots) {
        wc.fillStyle = "#ede4ffcc";
        wc.beginPath();
        wc.arc(x * k, y * k, 1.6, 0, TAU);
        wc.fill();
      }
      this.web = web;
    }
    c.drawImage(this.web, -1.5 * s, -1.1 * s, 3 * s, 2.2 * s);
    c.restore();
    if (!model)
      this.node.children.forEach((id, i) => {
        const [x, y] = galleries.universe[i];
        this.pin(id, this.cx + x * this.span, this.cy + y * this.span);
      });
  }
  drawSystem(t) {
    const c = this.ctx,
      n = this.node,
      bodies = n.system.planets,
      solar = n.id === "sol",
      now = Date.now();
    if (!this.orbits || now - this.orbitStamp > 60000) {
      this.orbitStamp = now;
      this.orbits = bodies.map((p, i) => {
        const point = solar
          ? orbitalPosition(p.id, now)
          : exoplanetPosition(p, now);
        const path = solar
          ? orbitPath(p.id, 96, now)
          : Array.from({ length: 97 }, (_, j) => ({
              x: p.distanceAU * Math.cos((j * TAU) / 96),
              y: p.distanceAU * Math.sin((j * TAU) / 96),
              z: 0,
            }));
        return { p, point, path, rank: i + 1 };
      });
    }
    const positions = [],
      xscale = this.span * 0.56,
      yscale = xscale * 0.62;
    for (const { p, point, path, rank } of this.orbits) {
      const scale = (0.12 + (0.88 * rank) / bodies.length) / p.distanceAU;
      const project = (q) => [
        this.cx + (q.x * 0.97 - q.y * 0.22) * xscale * scale,
        this.cy + (q.y * 0.97 + q.x * 0.22 - q.z * 0.7) * yscale * scale,
      ];
      c.beginPath();
      for (let j = 0; j < path.length; j++) {
        const [x, y] = project(path[j]);
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.strokeStyle = "#a99bc247";
      c.lineWidth = 0.9;
      c.stroke();
      positions.push([p, ...project(point)]);
    }
    this.glow(this.cx, this.cy, Math.max(9, this.span * 0.046), n.system.color);
    for (const [p, x, y] of positions) {
      const r = clamp(this.span * 0.01, 3, 8);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      this.pin(p.id, x, y);
    }
  }
  pin(id, x, y) {
    const pin = this.points.get(id);
    if (!pin) return;
    const width = pin.offsetWidth || 95;
    const reverse = x + width > this.w - 12;
    pin.classList.toggle("reverse", reverse);
    let py = y;
    const left = reverse ? x - width : x;
    for (let n = 0; n < 9; n++) {
      if (
        !this.usedLabels.some(
          (p) =>
            Math.abs(p.y - py) < 24 &&
            left < p.left + p.w + 4 &&
            left + width + 4 > p.left,
        )
      )
        break;
      py += 23;
    }
    if (py !== y) {
      const c = this.ctx;
      c.strokeStyle = "#c7b7e683";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, py);
      c.stroke();
    }
    this.usedLabels.push({ left, y: py, w: width });
    pin.style.left = x.toFixed(1) + "px";
    pin.style.top = py.toFixed(1) + "px";
    pin.hidden = x < 0 || x > this.w || py < 0 || py > this.h;
  }
  changeZoom(factor, cross = true) {
    this.zoom = clamp(this.zoom * factor, 0.55, 2.75);
    if (!cross || performance.now() < (this.lockUntil || 0)) return;
    const inward = this.zoom > 1.59,
      outward = this.zoom < 0.76;
    if (
      (inward && this.node.children.length) ||
      (outward && this.node.parent)
    ) {
      this.lockUntil = performance.now() + 850;
      this.travel(inward ? 1 : -1);
    }
  }
  bindGestures() {
    const s = this.stage;
    const fingers = new Map();
    let span = 0;
    const onUI = (e) =>
      e.target.closest("a,button,input,section,#ancestry,dialog");
    s.addEventListener(
      "wheel",
      (e) => {
        if (onUI(e)) return;
        e.preventDefault();
        if (performance.now() < (this.lockUntil || 0)) return;
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.h : 1;
        this.changeZoom(Math.exp(-clamp(e.deltaY * unit, -250, 250) * 0.0022));
      },
      { passive: false },
    );
    s.addEventListener("pointerdown", (e) => {
      if (onUI(e) || e.button !== 0) return;
      s.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        span = Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
    });
    s.addEventListener("pointermove", (e) => {
      const prev = fingers.get(e.pointerId);
      if (!prev) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (span > 2 && d > 2) this.changeZoom(d / span);
        span = d;
        return;
      }
      const dx = e.clientX - prev[0],
        dy = e.clientY - prev[1];
      if (this.node.body) {
        this.yaw += dx * 0.008;
        this.latitude = clamp(this.latitude + dy * 0.005, -1.25, 1.25);
      } else {
        this.panX = clamp(this.panX + dx, -this.w * 0.5, this.w * 0.5);
        this.panY = clamp(this.panY + dy, -this.h * 0.48, this.h * 0.48);
      }
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      s.addEventListener(type, (e) => fingers.delete(e.pointerId));
  }
}
