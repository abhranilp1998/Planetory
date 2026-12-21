import { remnantAsset } from "./remnant-view.js";
import { remnantIds } from "./supernovae.js";
import { redshiftAsset, redshiftCount } from "./redshift-field.js";
import { makeVolume, volumeIds } from "./volume-models.js";
import { volumeCamera, volumePixels, volumePoint, volumeSteps } from "./volume-raster.js";
import { rasterWindow } from "./raster-window.js";
import { gpuGalaxy } from "./galaxy-gl.js";
import { gpuLens } from "./lens-gl.js";
import { lensPixels } from "./volume-lensing.js";

const hole = (id) => id === "m87-star" || id === "sgr-a";
const galaxyNotes = {
  "milky-way": "This illustration follows Spitzer’s artist concept. Two bright stellar arms flank the bar. Fainter segments and the Sun’s local spur are schematic.",
  andromeda: "M31’s optical disk starts at 77°. The outer band illustrates a fit to the neutral hydrogen warp. Star positions and brightness are modeled.",
  triangulum: "Hand traces follow the blue patches in GALEX’s ultraviolet view. The model illustrates their depth and the location of NGC 604.",
  lmc: "Look for the Tarantula Nebula beside the offset bar. The model illustrates stellar concentrations, not the outline of Swift’s mosaic.",
  whirlpool: "The arms follow hand traces of Hubble’s mosaic. A dusty lane crosses in front of NGC 5195. The model illustrates depth and spacing.",
  sombrero: "The modeled disk opens just 6° to our line of sight. Rotate the dust lane to reveal its illustrated ring shape.",
  pinwheel: "Hand traces of the Hubble mosaic guide the unequal arm segments. Their depth and the distribution of stars are illustrative.",
  "centaurus-a": "The warped disk follows published ring fits from 9 to 150 arcseconds. The dust density, stellar halo and blue jet are illustrative.",
  m87: "Hubble shows a bright jet on one side of the nucleus. The model illustrates its depth, width and knots in the glow of the galaxy.",
  sculptor: "Hand traces follow the arcs in VISTA’s infrared view. The disk tilt, dust depth and stars between the arcs are illustrative.",
  cigar: "The southern wind follows the proportions of a published two-cone model. Both plumes are enlarged. The northern shape and individual filaments are illustrative.",
  bodes: "Curved lanes follow hand traces of M81’s Hubble mosaic. The old stellar bulge, disk thickness and individual stars are modeled.",
  cartwheel: "Webb reveals two rings and dusty spokes left by a collision. Their depth, the number of filaments and companion spacing are illustrative.",
  "stephans-quintet": "NGC 7320 lies far in front of the group. Its distance is greatly compressed here. The modeled southern member, NGC 7317, is elliptical.",
  "ngc-1300": "The main arms follow hand traces from the ends of the bar in Hubble’s mosaic. Depth is illustrative. Open Full image for the tiny nuclear spiral.",
};
export function hasVolume(node) {
  return remnantIds.has(node?.id) || hole(node?.id) || volumeIds.has(node?.id);
}
export function volumeNote(node) {
  if (!hasVolume(node)) return "";
  if (remnantIds.has(node.id))
    return "NASA geometry sampled in three dimensions. Colors and brightness are modeled and change with the projected density";
  if (node.id === "veil")
    return "Illustrated depth in one patch of the Cygnus Loop. Full image shows the Hubble observation";
  if (node.id === "sgr-a")
    return "This Schwarzschild model uses a tilted, patchy disk. Its tilt, colors and rapid changes are illustrative. The EHT image averages many reconstructions.";
  if (node.id === "m87-star")
    return "The bright southern arc recalls the 2017 EHT image. The Schwarzschild model illustrates a slower flow. It omits the jet and does not measure the spin.";
  if (redshiftCount(node.id))
    return (
      redshiftCount(node.id) +
      " spectroscopic sources. Depth uses redshift and a cosmology model. Field width is exaggerated. Dots mark apparent sky positions."
    );
  if (galaxyNotes[node.id]) return galaxyNotes[node.id];
  return "3D study based on the reference image · depth and colors illustrated";
}

// Spend a short slice on optional work, yielding the browser between slices.
async function runSlices(steps, current) {
  while (current()) {
    const until = performance.now() + 4;
    do {
      const result = steps.next();
      if (result.done) return result.value;
    } while (performance.now() < until);
    // A boosted scheduler.yield continuation can run ahead of the next
    // touch for the whole refinement on Android. Queue new background
    // work instead, with a task boundary on browsers without postTask.
    if (globalThis.scheduler?.postTask)
      await scheduler.postTask(() => {}, {priority:"background"});
    else await new Promise(resolve => setTimeout(resolve, 0));
  }
}

// Combine diffuse samples in small 3D cells for slow moving views. Use a
// light-weighted centroid, preserve the summed channels and never combine
// dust with light or move the resolved stars. No per-frame random sampling.
export function* motionGalaxy(model, drag = false) {
  // Signed grid indices fit in ten bits per axis for these unit models.
  function cell(x,y,z,dust) {
    return Math.floor(x)*1048576 + Math.floor(y)*1024 + Math.floor(z) +
      (dust ? 1073741824 : 0);
  }
  const src = model.data, data = new Float32Array(src.length);
  // A direct manipulation on a slow device has a shorter response budget
  // than continuous rotation. Build its coarser 3D field from the original
  // samples so aggregation never compounds or changes a resolved star.
  const scale = (drag ? 93 : 144) / 15;
  const coreScale = drag ? 70 : 360;
  const cellLimit = drag ? 7 : 3;
  const cells = new Map(), cores = new Map();
  let count = 0;
  for (let i = 0; i < src.length; i += 7) {
    if (i % (7 * 4096) === 0) yield;
    const dust = src[i+3] < 0;
    // View-aligned cells cause visible horizontal bands in bright cores.
    // Rotate the grouping grid only. These orthogonal axes have length 15,
    // keeping the grid isotropic. Centroids stay in the original space.
    const x = src[i], y = src[i+1], z = src[i+2];
    let key = cell((2*x - 10*y + 11*z) * scale, (14*x + 5*y + 2*z) * scale,
      (-5*x + 10*y + 10*z) * scale, dust);
    let grid = cells;
    const glint = src[i+6] > 0;
    let j = glint ? undefined : cells.get(key);
    // Keep the finer sampling in the bright bulge at both speeds.
    if (j !== undefined && Math.abs(data[j+3]) > cellLimit) {
      grid = cores;
      // A second oblique basis (axis length 3) keeps the drag grid
      // from lining up in rows through the zoomed nucleus.
      key = drag
        ? cell((2*x+2*y+z)*coreScale, (x-2*y+2*z)*coreScale, (2*x-y-2*z)*coreScale, dust)
        : cell(x*coreScale, y*coreScale, z*coreScale, dust);
      j = grid.get(key);
    }
    if (j === undefined) {
      if (!glint) grid.set(key, count);
      for (let c = 0; c < 7; c++) data[count++] = src[i+c];
      continue;
    }
    const before = dust ? -data[j+3] : data[j+3] + data[j+4] + data[j+5];
    const added = dust ? -src[i+3] : src[i+3] + src[i+4] + src[i+5];
    const weight = added / (added + before || 1);
    for (let c = 0; c < 3; c++) {
      data[j+c] += (src[i+c] - data[j+c]) * weight;
      data[j+c+3] += src[i+c+3];
    }
  }
  return {...model, data:data.slice(0,count)};
}

export class Volumes {
  constructor() {
    this.id = null;
    this.thumbs = new Map();
    this.smallModels = new Map();
    this.nextPreview = 0;
    this.previewGrid = {};
    this.previewFrames = new Map();
    this.previewLens = {};
  }
  load(id, supplied) {
    if (id === this.id) return;
    this.cancelDetail();
    this.id = id;
    this.model = supplied || makeVolume(id);
    this.cache = {};
    this.motionBudget = 144000;
    this.slowDraws = 0;
    this.preparing = false;
    this.motionModel = this.dragModel = null;
    this.dragFrame = null;
    this.dragCache = {};
    this.steering = false;
    if (this.accelerated) this.frame = null;
    this.accelerated = false;
    this.compact = false;
    this.lastPose = this.lastKey = null;
    this.lights = [];
    if (this.model) {
      const data = this.model.data;
      for (let i = 0; i < data.length; i += 35) {
        if (data[i + 6] > 4.81 && data[i + 3] > 0)
          this.lights.push(data.subarray(i, i + 7));
      }
    }
  }
  project(node, childId, width, pose) {
    if (redshiftCount(node.id) && !redshiftAsset().value) return { x: 0, y: 0, depth: 0 };
    this.load(node.id);
    const mark = this.model?.anchors.get(childId) || [0, 0, 0];
    return volumePoint(volumeCamera(node.id, pose), mark, width);
  }
  preview(ctx, node, x, y, width, pose) {
    if (!hasVolume(node) || !(width > 0)) return false;
    const id = node.id;
    if (redshiftCount(id) && !redshiftAsset().value) return false;
    const remote = node.remnant && remnantAsset(id, true);
    if (remote && !remote.value) return false;
    let thumb = this.thumbs.get(id);
    // Keep the sharper tier after a resize or hover. Never write a 368px
    // raster into a shared 218px ImageData (or vice versa).
    const n = Math.max(thumb?.layer.width || 0, width > 145 ? 368 : 218);
    if (thumb && thumb.layer.width < n) {
      thumb.layer.width = thumb.layer.height = n;
      thumb.key = null;
      thumb.home = false;
    }
    if (!pose && thumb?.home) {
      ctx.drawImage(thumb.layer, x - width / 2, y - width / 2, width, width);
      return true;
    }
    const m = volumeCamera(id, pose),
      key = m.join(",");
    // Populate one missing thumbnail at a time. Reuse the previous frame of
    // an existing model while the active hover turns it through the new pose.
    if (
      thumb?.key !== key &&
      (thumb || performance.now() >= this.nextPreview)
    ) {
      if (!thumb) {
        const layer = document.createElement("canvas");
        layer.width = layer.height = n;
        const paint = layer.getContext("2d");
        thumb = { layer, paint };
        this.thumbs.set(id, thumb);
        this.nextPreview = performance.now() + 9;
      }
      if (!this.previewFrames.has(n))
        this.previewFrames.set(n, thumb.paint.createImageData(n, n));
      const image = this.previewFrames.get(n);
      if (hole(id)) lensPixels(id, m, n, image.data, 0, this.previewLens);
      else {
        // The Local Group rotates three small galaxies together on hover.
        let mini = this.smallModels.get(id);
        if (!mini) {
          mini = remote?.value || makeVolume(id, 14);
          if (this.smallModels.size >= 3)
            this.smallModels.delete(this.smallModels.keys().next().value);
          this.smallModels.set(id, mini);
        }
        volumePixels(mini, m, n, image.data, this.previewGrid);
      }
      thumb.paint.putImageData(image, 0, 0);
      thumb.key = key;
    }
    if (!thumb) return false;
    thumb.home = !pose;
    ctx.drawImage(thumb.layer, x - width / 2, y - width / 2, width, width);
    return true;
  }
  glints(ctx, m, x, y, width, clock) {
    if (!this.lights.length) return;
    if (!this.glint) {
      const layer = document.createElement("canvas");
      layer.width = layer.height = 64;
      const paint = layer.getContext("2d");
      const glow = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.09, "#e4f3ffff");
      glow.addColorStop(0.14, "#bddbff83");
      glow.addColorStop(0.38, "#8bbdff24");
      glow.addColorStop(1, "#5c98ff00");
      paint.fillStyle = glow;
      paint.fillRect(0, 0, 64, 64);
      this.glint = layer;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const alpha = ctx.globalAlpha;
    for (const light of this.lights) {
      const p = volumePoint(m, light, width);
      const edge = (0.5 - Math.max(Math.abs(p.x), Math.abs(p.y)) / width) * 24;
      if (edge <= 0) continue;
      const radius = Math.min(
        19,
        Math.sqrt(width) * (0.17 + (light[6] - 4.81) * 0.43),
      );
      ctx.globalAlpha =
        alpha *
        Math.min(1, edge) *
        (0.54 + 0.17 * Math.sin(light[0] * 600 + clock * 1.9));
      ctx.drawImage(
        this.glint,
        x + p.x - radius,
        y + p.y - radius,
        2 * radius,
        2 * radius,
      );
    }
    ctx.restore();
  }
  cancelDetail() {
    this.detail = null;
  }
  // Keep the last complete frame visible. A new pose invalidates the job
  // before its next slice and only draw() can commit completed pixels.
  async refine(job, m, area) {
    const image = this.paint.createImageData(area.width, area.height);
    const steps = volumeSteps(this.model, m, area.width, image.data, this.detailCache ??= {}, area);
    if (await runSlices(steps, () => this.detail === job)) job.image = image;
  }
  async prepareMotion(model) {
    this.preparing = true;
    const current = () => this.model === model;
    const compact = await runSlices(motionGalaxy(model), current);
    if (!current()) return;
    this.motionModel = compact;
    const drag = await runSlices(motionGalaxy(model, true), current);
    if (!current()) return;
    this.dragModel = drag;
    if (this.galaxyGPU === undefined && (this.id === "andromeda" || this.id === "milky-way"))
      this.galaxyGPU = gpuGalaxy();
    this.preparing = false;
  }
  draw(ctx, node, x, y, width, pose, clock = 0) {
    if (!hasVolume(node) || !(width > 0) || !Number.isFinite(width))
      return false;
    if (redshiftCount(node.id) && !redshiftAsset().value) return false;
    const loaded = node.remnant && remnantAsset(node.id);
    if (loaded && !loaded.value) return false;
    this.load(node.id, loaded?.value);
    const animated = hole(node.id);
    const m = volumeCamera(node.id, pose);
    const poseKey = m.join(",");
    // A pan changes the visible crop even at constant angle and zoom.
    // Wait for a pause before restoring the expensive full-resolution pass.
    const now = performance.now();
    const changed = this.lastPose !== poseKey || x !== this.lastX ||
      y !== this.lastY || width !== this.lastWidth;
    if (changed) {
      this.moved = now;
      // Keep a single sampling density through the drag. Releasing a
      // finger should not trigger a synchronous intermediate raster.
      this.steering = !!pose.dragging && !!this.dragModel;
    }
    this.lastX = x;
    this.lastY = y;
    this.lastWidth = width;
    // A held pointer can be still between moves. Avoid sharpening and
    // immediately switching back to the coarser image under that finger.
    const moving = now - this.moved < 115 || (this.steering && pose.dragging);
    if (animated) {
      if (this.lens === undefined) this.lens = gpuLens();
      if (this.lens?.draw(ctx, node.id, m, x, y, width, clock)) return true;
    }
    // Keep one projection and one resident buffer across orbit, rest and
    // touch. Restarting a drag should not upload the entire sky again.
    const gpuReady = this.galaxyGPU && this.motionModel &&
      (node.id === "andromeda" || node.id === "milky-way");
    const budget = animated
      ? moving
        ? 118000
        : 745000
      : moving
        ? (gpuReady ? 65536 : this.steering ? 32768 : this.motionBudget)
        : 1850000;
    const area = rasterWindow(ctx, x, y, width / 2, width / 2, budget);
    if (!area) {
      this.cancelDetail();
      return true;
    }
    if (!this.layer) {
      this.layer = document.createElement("canvas");
      this.paint = this.layer.getContext("2d");
    }
    // Supersample static gas filaments even on a 1× monitor, while
    // retaining the same upper allocation bound on large displays.
    if (!animated && !moving && (node.remnant || node.id === "veil")) {
      const scale = Math.min(2, Math.sqrt(budget / (area.w * area.h)));
      area.width = Math.max(area.width, Math.round(area.w * scale));
      area.height = Math.max(area.height, Math.round(area.h * scale));
    }
    // Quantized scratch sizes prevent allocation on each frame of a dolly.
    const bucket = (v) => Math.ceil(v / 32) * 32;
    const n = (area.width = bucket(area.width)),
      h = (area.height = bucket(area.height));
    // A lost GPU buffer cannot serve a held pose, even when the key matches.
    const lost = this.accelerated && this.galaxyGPU.lost;
    const resized = lost || !this.frame || this.frame.width !== n || this.frame.height !== h;
    const key = [poseKey, area.u, area.v, area.du, area.dv].join(",");
    const tick = animated ? Math.floor(clock * (moving ? 26 : 18)) : 0;
    const refine = !lost && !animated && !moving && (resized || this.compact) && this.lastKey === key;
    if (this.detail && (!refine || this.detail.width !== n || this.detail.height !== h))
      this.cancelDetail();
    if (refine) {
      if (!this.detail) {
        this.detail = {width:n, height:h};
        area.galaxy = node.category === "galaxies";
        this.refine(this.detail, m, area);
      }
      if (this.detail.image) {
        this.layer.width = n;
        this.layer.height = h;
        this.accelerated = false;
        this.frame = this.detail.image;
        this.compact = false;
        this.paint.putImageData(this.frame, 0, 0);
        this.cancelDetail();
      }
    } else if (resized || this.lastKey !== key || this.tick !== tick) {
      // Use the same compact 3D particles for either renderer. Avoid a
      // synchronous pixel readback. The settled frame still uses all data.
      area.galaxy = node.category === "galaxies";
      const preview = this.steering ? this.dragModel : this.motionModel;
      const useGPU = gpuReady && moving && 2*n/area.du <= 1600;
      const hardware = useGPU && this.galaxyGPU.draw(this.motionModel, m, area);
      if (useGPU && !hardware) this.galaxyGPU = null;
      if (hardware) {
        this.frame = hardware;
        this.accelerated = this.compact = true;
      } else {
        if (resized || this.accelerated) {
          this.accelerated = false;
          this.layer.width = n;
          this.layer.height = h;
          // A completed refinement can replace the displayed frame while
          // the small CPU drag buffer stays available for the next press.
          const spare = this.steering && this.dragFrame;
          this.frame = spare && spare.width === n && spare.height === h
            ? spare : this.paint.createImageData(n, h);
          if (this.steering) this.dragFrame = this.frame;
        }
        if (animated)
          lensPixels(node.id, m, n, this.frame.data, clock, this.cache, area);
        else {
          this.compact = moving && !!preview;
          volumePixels(this.compact ? preview : this.model, m, n, this.frame.data,
            this.steering ? this.dragCache : this.cache, area);
        }
        // Avoid sustained long frames when continuously orbiting dense fields.
        // Lower the pixel budget first. Only dense galaxies that still miss
        // the frame budget at the lowest tier need a compact motion model.
        const dense = node.id === "andromeda" || node.id === "milky-way";
        if (area.galaxy && moving && !this.motionModel && !this.preparing &&
            this.model.data.length >= 700000 &&
            (dense ? performance.now() - now > 24 : !pose.autoOrbit && performance.now() - now > 40)) {
          // Reduced motion may never orbit long enough to sample four frames.
          this.prepareMotion(this.model);
        }
        if (!animated && moving && (pose.autoOrbit || pose.dragging)) {
          const slow = performance.now() - now > (area.galaxy ? 20 : 28);
          this.slowDraws = slow ? this.slowDraws + 1 : 0;
          if (this.slowDraws >= 4) {
            if (area.galaxy && this.motionBudget === 65536 &&
                !this.motionModel && !this.preparing && this.model.data.length >= 700000)
              this.prepareMotion(this.model);
            this.motionBudget = Math.max(65536, Math.floor(this.motionBudget * .65));
            this.slowDraws = 0;
          }
        }
        this.paint.putImageData(this.frame, 0, 0);
      }
      this.lastPose = poseKey;
      this.lastKey = key;
      this.tick = tick;
    }
    ctx.drawImage(this.accelerated ? this.frame : this.layer, area.left, area.top, area.w, area.h);
    if (!animated) this.glints(ctx, m, x, y, width, clock);
    return true;
  }
}
