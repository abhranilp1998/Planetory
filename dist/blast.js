import { rasterWindow } from "./raster-window.js";
import { icon } from "./icons.js";
import { homePose } from "./orientation.js";
import { volumeCamera, volumePixels } from "./volume-raster.js";
import { remnantAsset } from "./remnant-view.js";

// The frames illustrate the physical sequence. They do not place an observed
// remnant at an invented earlier date or run its geometry backwards.
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v, a, b) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const finalText = {
  "crab-nebula":
    "A spinning neutron star drives the disk and jets. The outer filaments appear in the telescope image.",
  "cassiopeia-a":
    "Streams of debris protrude beyond the broken shell. A compact neutron star survived the collapse.",
  "sn-1987a":
    "The shock catches up with a ring shed before the blast. This model shows the interaction three decades after discovery.",
  tycho:
    "The outer shock in blue runs ahead of the hot stellar debris. This Type Ia explosion destroyed the white dwarf.",
  veil: "The view narrows to one patch of the Cygnus Loop. Thin, folded shock fronts appear as luminous strands.",
};
export function phaseAt(id, t) {
  const ia = id === "tycho";
  if (t < 0.19)
    return [
      1,
      ia ? "White dwarf" : "Massive star",
      ia
        ? "A dense white dwarf in a binary system approaches runaway carbon burning. The exact trigger in Tycho’s system is uncertain."
        : "A massive star nears the end of its life. Fusion can no longer supply enough pressure to support its core.",
    ];
  if (t < 0.36)
    return [
      2,
      ia ? "Thermonuclear runaway" : "Core collapse",
      ia
        ? "Rapid nuclear burning tears through the white dwarf. The energy released unbinds the star."
        : "The stellar core collapses. A shock moves through the outer layers, hurling gas into space.",
    ];
  if (t < 0.59)
    return [
      3,
      "Expanding ejecta",
      "The fastest debris races ahead. Knots moving at different speeds build up a ragged shell.",
    ];
  if (t < 0.82)
    return [
      4,
      "Shock front",
      "The blast heats surrounding gas until it shines in X-rays. A reverse shock heats the stellar debris from within.",
    ];
  return [5, "Remnant", finalText[id]];
}

// Explicit viewing presets for the two tilted disks. These yield a line of
// sight roughly six degrees above the disk, not a measured inclination.
export const sideViews = {
  "sgr-a": { yaw: 0.33, lat: -0.43, roll: 0.19 },
  "m87-star": { yaw: 0.27, lat: -1.2, roll: -0.21 },
};
export function installBlast(scene) {
  const get = (id) => document.getElementById(id);
  const button = get("event-view"),
    panel = get("blast-panel"),
    play = get("blast-play"),
    bar = get("blast-time"),
    title = get("blast-stage"),
    description = get("sky-desc");
  let active = null,
    playing = false,
    time = 0,
    last = 0,
    stage = -1,
    original = "",
    run = 0;
  function pause(value) {
    playing = !value;
    scene.blast.playing = playing;
    play.innerHTML = icon(playing ? "pause" : "play");
    play.setAttribute(
      "aria-label",
      playing
        ? "Pause sequence"
        : time >= 1
          ? "Replay sequence"
          : "Play sequence",
    );
  }
  function position(value) {
    time = clamp(value);
    bar.value = String(Math.round(time * 1000));
    scene.blast.progress = time;
    const [i, name, copy] = phaseAt(active.id, time);
    if (stage !== i) {
      stage = i;
      title.textContent = i + " / 5 · " + name;
      bar.setAttribute("aria-valuetext", title.textContent);
      description.textContent = copy;
    }
    if (time >= 1 && playing) pause(true);
  }
  function stop(restore = false) {
    if (!active) return;
    active = null;
    panel.hidden = true;
    scene.blast = null;
    description.textContent = original;
    button.setAttribute("aria-expanded", "false");
    if (restore) button.focus({ preventScroll: true });
  }
  const close = () => stop(true);
  get("blast-close").onclick = close;
  panel.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      e.preventDefault();
      close();
    }
  };
  bar.oninput = () => {
    position(Number(bar.value) / 1000);
    pause(true);
    scene.draw(performance.now());
  };
  play.onclick = () => {
    if (time >= 1) position(0);
    last = performance.now();
    pause(playing);
  };
  function preset(id) {
    const token = ++run;
    const start = performance.now(),
      from = { yaw: scene.yaw, lat: scene.lat, roll: scene.roll };
    const toward = Object.entries(sideViews[id]).every(
      ([k, v]) => Math.abs(from[k] - v) < 0.001,
    )
      ? homePose(id)
      : sideViews[id];
    scene.stopAuto?.();
    function update(now) {
      if (
        token !== run ||
        scene.dragging ||
        scene.node.id !== id ||
        scene.inspecting
      )
        return;
      const t = scene.reduced.matches ? 1 : smooth(now - start, 0, 850);
      for (const k of Object.keys(from))
        scene[k] = from[k] + (toward[k] - from[k]) * t;
      if (t < 1) requestAnimationFrame(update);
      else scene.draw(now);
    }
    update(start);
  }
  return {
    stop,
    configure(node) {
      ++run;
      stop();
      const hole = node.category === "black-holes";
      button.hidden = !(hole || Object.hasOwn(finalText, node.id));
      button.removeAttribute("aria-expanded");
      if (button.hidden) return;
      button.innerHTML =
        icon(hole ? "orbit" : "play") +
        "<span>" +
        (hole ? "Disk angle" : "Explosion") +
        "</span>";
      if (!hole) button.setAttribute("aria-expanded", "false");
      button.title = hole
        ? "Switch between the starting and near-edge-on views"
        : "Explore the five stages of a supernova";
      button.onclick = () => {
        if (hole) return preset(node.id);
        if (active) return close();
        scene.center();
        active = node;
        original = description.textContent;
        stage = -1;
        panel.hidden = false;
        button.setAttribute("aria-expanded", "true");
        const ia = node.id === "tycho",
          blue = node.id === "sn-1987a";
        scene.blast = {
          progress: 0,
          star: {
            id: node.id + "-before",
            kind: ia ? "White dwarf" : "Massive star",
            starType: ia ? "dwarf" : "giant",
            color: ia ? "#d7eaff" : blue ? "#b3d6ff" : "#ffb771",
          },
        };
        position(0);
        last = performance.now();
        pause(
          scene.reduced.matches ||
            (node.remnant && remnantAsset(node.id).state !== "ready"),
        );
        play.focus({ preventScroll: true });
      };
    },
    advance(now) {
      if (!active) return;
      const elapsed = Math.min(120, Math.max(0, now - last));
      last = now;
      if (
        !playing ||
        scene.dragging ||
        document.querySelector("dialog[open]") ||
        scene.flight
      )
        return;
      if (active.remnant && remnantAsset(active.id).state !== "ready") return;
      position(time + elapsed / 17000);
    },
  };
}

// A deterministic cloud of ballistic ejecta and a decelerating shock. Dense
// knots, angular corridors and a second, cooler shell have distinct velocities.
function explosionCloud(id) {
  const count = 67000,
    data = new Float32Array(count * 7),
    speeds = new Float32Array(count * 4);
  let seed = [...id].reduce((a, b) => a * 17 + b.charCodeAt(0), 37) >>> 0;
  const r = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ia = id === "tycho";
  for (let i = 0; i < count; i++) {
    const az = r() * Math.PI * 2,
      z = r() * 2 - 1,
      rho = Math.sqrt(1 - z * z),
      x = rho * Math.cos(az),
      y = rho * Math.sin(az);
    const shock = i % 5 === 0;
    const turbulence =
      0.45 * Math.sin(7 * x + 5 * y) * Math.cos(9 * z - 2 * x) +
      0.32 * Math.sin(26 * z + 11 * y + 3 * Math.sin(18 * x)) +
      0.23 * Math.sin(50 * y + 32 * x + 19 * z);
    const speed = shock
      ? 0.39 + r() * 0.015 + 0.018 * turbulence
      : (0.29 + 0.059 * r() + turbulence * (ia ? 0.025 : 0.054)) *
        (i % 6 === 1 ? 0.28 + 0.67 * r() : 1);
    const power = (0.09 + r()) * (1 + turbulence) ** 3;
    // Broad plumes are more pronounced in the collapse illustration.
    const plume = ia
      ? 1
      : 1 +
        0.12 * Math.sin(5 * x + 2 * z) * Math.cos(5 * y) +
        0.045 * Math.sin(18 * x + 19 * y);

    speeds.set(
      [x * speed * plume, y * speed * plume, z * speed * plume, shock ? 1 : 0],
      4 * i,
    );
    data.set(
      shock
        ? [0.24 * power, 1.48 * power, 4 * power, 0]
        : [
            3.7 * power,
            (1.36 + turbulence) * power,
            0.32 * power,
            r() > 0.99 ? 2 : 0,
          ],
      7 * i + 3,
    );
  }
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d");

  return {
    data,
    speeds,
    density: 0.64,
    layer,
    ctx,

    cache: {},
  };
}
export function drawBlast(scene, c, n, x, y, w) {
  const state = scene.blast,
    t = state.progress,
    m = volumeCamera(n.id, scene),
    ia = n.id === "tycho";
  const flare = Math.exp(-(((t - 0.252) / 0.077) ** 2));
  const exposed = smooth(t, 0.72, 0.91);
  if (exposed > 0) {
    c.save();
    c.globalAlpha *= exposed;
    scene.volumes.draw(c, n, x, y, w, scene, scene.clock);
    c.restore();
  }
  if (t < 0.263) {
    c.save();
    c.globalAlpha *= 1 - smooth(t, 0.198, 0.263);
    scene.drawStar(
      c,
      state.star,
      x,
      y,
      w *
        (ia ? 0.094 : 0.154) *
        (1 - (ia ? 0 : 0.32) * smooth(t, 0.157, 0.202)),
      t * 3,
    );
    c.restore();
  }
  if (t > 0.21 && t < 0.91) {
    const cloud = (state.cloud ??= explosionCloud(n.id));
    const u = clamp((t - 0.21) / 0.65);
    const scale = 0.075 + 0.95 * u ** 0.72;
    const { data, speeds, layer, ctx, cache } = cloud;
    const radius = w * scale * 0.5;
    // Track the whole plume at a stable resolution while expanding. At rest,
    // resolve only the screen window, including off-center zoom and high DPI.
    const edge = w < 530 ? 512 : 672;
    const area = state.playing
      ? {
          left: x - radius,
          top: y - radius,
          w: 2 * radius,
          h: 2 * radius,
          width: edge,
          height: edge,
        }
      : rasterWindow(c, x, y, radius, radius, 1650000);
    if (area) {
      const key = [
        u,
        ...m,
        area.width,
        area.height,
        area.u,
        area.v,
        area.du,
        area.dv,
      ].join(",");
      if (key !== cloud.key) {
        if (
          !cloud.image ||
          layer.width !== area.width ||
          layer.height !== area.height
        ) {
          layer.width = area.width;
          layer.height = area.height;
          cloud.image = ctx.createImageData(area.width, area.height);
        }
        for (let i = 0, k = 0; i < data.length; i += 7, k += 4) {
          const s = speeds[k + 3] ? 1 : 0.64 + 0.36 * Math.sqrt(u);
          data[i] = s * speeds[k];
          data[i + 1] = s * speeds[k + 1];
          data[i + 2] = s * speeds[k + 2];
        }
        volumePixels(cloud, m, area.width, cloud.image.data, cache, area);
        ctx.putImageData(cloud.image, 0, 0);
        cloud.key = key;
      }
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha *= smooth(t, 0.21, 0.34) * (1 - exposed);
      c.drawImage(layer, area.left, area.top, area.w, area.h);
      c.restore();
    }
  }
  if (t > 0.12 && t < 0.73) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const radius = w * (0.15 + flare * 0.45);
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, "#fffefa");
    light.addColorStop(0.073, "#fff4d5");
    light.addColorStop(0.21, "#ffb67392");
    light.addColorStop(0.54, "#b455612b");
    light.addColorStop(1, "#c05a2800");
    c.globalAlpha *= Math.min(
      1,
      flare + 0.38 * smooth(t, 0.19, 0.31) * (1 - smooth(t, 0.34, 0.73)),
    );
    c.fillStyle = light;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    c.restore();
  }
}
