import { PNG } from "pngjs";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { objects } from "../../dist/cosmic-objects.js";

const out = resolve(process.env.RESULTS || "test-results");
// Pages checks the stellar module through the shipped Deep Sky document.
// Preserve the local full-catalog compositor fixture as the default.
const pages = process.env.PAGES === "1";
const starsOnly = pages || process.env.STARS_ONLY === "1";
const fail = [];
const catalog = [...objects.values()].filter(
  (n) => starsOnly ? n.starType : n.body || n.starType || n.satellite,
);
const decode = (s) => PNG.sync.read(Buffer.from(s, "base64"));
const read = (file) => readFileSync(resolve(out, file));
const requireOk = (ok, label) => {
  if (!ok) fail.push(label);
};

function compare(a, b, r) {
  const { width: w, height: h } = a;
  let alpha = 0,
    rgb = 0,
    size = 0,
    light = 0,
    scatter = 0,
    peak = 0,
    border = 0,
    blue = 0,
    visible = 0,
    hot = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = 4 * (i + j * w),
        d = Math.hypot(i + 0.5 - w / 2, j + 0.5 - h / 2) / r;
      const opacity = a.data[k + 3] / 255,
        other = b.data[k + 3] / 255;
      const y = ((a.data[k] + a.data[k + 1] + a.data[k + 2]) * opacity) / 3;
      alpha += Math.abs(opacity - other);
      for (let t = 0; t < 3; t++)
        rgb += Math.abs(a.data[k + t] * opacity - b.data[k + t] * other) / 3;
      if (d < 0.75) {
        light += y;
        scatter += y * y;
        peak = Math.max(peak, y);
        size++;
        visible += opacity;
      }
      if (d > 1.025 && d < 1.064) {
        border++;
        blue += opacity;
        hot += opacity > 0.35;
      }
    }
  const area = Math.PI * r * r;
  return {
    rgb: rgb / area,
    alpha: alpha / area,
    light: light / size,
    sd: Math.sqrt(Math.max(0, scatter / size - (light / size) ** 2)),
    peak,
    coverage: visible / size,
    edge: blue / border,
    hot: hot / border,
  };
}
const round = (o) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === "number" ? +v.toFixed(3) : v,
    ]),
  );
// Composite screenshots catch alpha bugs that do not show up in readPixels.
// In particular, a non-premultiplied blue annulus used to appear around Earth.
function checkEarth(engine) {
  const [gl, cpu] = ["gl", "cpu"].map((mode) =>
    PNG.sync.read(read(engine + "-" + mode + ".png")),
  );
  for (const [mode, img] of [
    ["gl", gl],
    ["cpu", cpu],
  ]) {
    let sum = 0,
      count = 0,
      peak = 0,
      lit = 0,
      dark = 0;
    requireOk(
      img.width === 320 && img.height === 320,
      engine + " invalid screenshot resolution",
    );
    for (let i = 0; i < 320 * 320; i++) {
      const x = (i % 320) - 159.5,
        y = Math.floor(i / 320) - 159.5;
      const d = Math.hypot(x, y) / 128;
      const blue = img.data[4 * i + 2] - 19;
      if (d > 1.025 && d < 1.07) {
        sum += Math.abs(blue);
        count++;
        peak = Math.max(peak, blue);
      }
      if (d < 0.85) {
        lit += blue > 64;
        dark += blue < 10;
      }
    }
    requireOk(
      peak < 60 && sum / count < 12,
      engine + " " + mode + " solid blue limb",
    );
    requireOk(
      lit > 8000 && dark > 1500,
      engine + " " + mode + " lost day/night contrast",
    );
  }
  const diff = compare(gl, cpu, 128);
  requireOk(diff.rgb < 16, engine + " composited Earth mismatch " + diff.rgb);
}
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chrome", "webkit", "firefox");
for (const engine of engines) {
  const [gl, cpu] = ["gl", "cpu"].map((mode) =>
    JSON.parse(read(engine + "-" + mode + ".json")),
  );
  if (!starsOnly) checkEarth(engine);
  for (const run of [gl, cpu]) {
    requireOk(!!run.pages === pages && !!run.starsOnly === starsOnly, engine + " wrong capture environment");
    requireOk(
      run.frames.length === catalog.length,
      engine + " incomplete capture",
    );
    requireOk(
      new Set(run.frames.map((f) => f.frames[0])).size === catalog.length,
      engine + " duplicate initial frames",
    );
  }
  const rows = [];
  const sheet = new PNG({
    width: 108 * 10,
    height: 108 * 2 * Math.ceil(catalog.length / 10),
  });
  for (let i = 0; i < catalog.length; i++) {
    const a = gl.frames[i],
      b = cpu.frames[i];
    if (
      a.id !== catalog[i].id ||
      a.id !== b.id ||
      a.frames.length !== b.frames.length
    )
      throw Error("missing or mismatched model " + catalog[i].id);
    a.frames.forEach((f, j) => {
      const x = decode(f),
        y = decode(b.frames[j]);
      const p = compare(x, y, a.r),
        q = compare(y, x, a.r);
      const id = a.id + "#" + j;
      if (j === 0)
        [x, y].forEach((img, index) =>
          PNG.bitblt(
            img,
            sheet,
            0,
            0,
            108,
            108,
            (i % 10) * 108,
            (Math.floor(i / 10) * 2 + index) * 108,
          ),
        );
      for (const [mode, stats] of [
        ["gl", p],
        ["cpu", q],
      ]) {
        const where = engine + " " + mode + " " + id;
        // Deimos and Phobos are irregular meshes with noncircular silhouettes.
        const minCoverage =
          a.id === "deimos" ? 0.7 : a.id === "phobos" ? 0.86 : 0.98;
        requireOk(
          stats.coverage > minCoverage &&
            stats.light > 10 &&
            stats.peak > 32 &&
            stats.sd > 2,
          where + " blank or incomplete",
        );
        if (j === 1) {
          const src = mode === "gl" ? a : b;
          const movement = compare(
            decode(src.frames[0]),
            decode(src.frames[1]),
            src.r,
          );
          requireOk(movement.rgb > 0.25, where + " unchanged after rotation");
        }
        if (a.id === "earth")
          requireOk(
            stats.hot < 0.01 && stats.edge < 0.1,
            where + " opaque halo",
          );
      }
      // Units are mean premultiplied channel error per nominal disk pixel.
      // Stellar convection has intentionally finer detail in the shader.
      const [color, alpha] = {
        moon: [18, 0.03],
        planet: [21, 0.105],
        // STEL-04. Previously 46 allowed missing spot regions to pass.
        star: [["proxima-centauri", "trappist-1-star", "barnards-star"].includes(a.id) ? 26 : 35, 0.16],
      }[a.kind];
      requireOk(
        p.rgb < color && p.alpha < alpha && Math.abs(p.light - q.light) < 13,
        engine + " renderer discrepancy " + id,
      );
      if (a.id === "miranda" || a.id === "triton") {
        for (const image of [x, y]) {
          let grid = 0;
          for (let k = 0; k < image.data.length; k += 4) {
            if (
              image.data[k + 3] > 240 &&
              image.data[k + 2] - image.data[k] > 35
            )
              grid++;
          }
          requireOk(
            grid < 0.015 * a.r * a.r,
            engine + " polar grid " + id + " " + grid,
          );
        }
      }
      rows.push(round({ id, kind: a.kind, ...p, sw: q.light, sdSW: q.sd }));
    });
  }
  writeFileSync(resolve(out, engine + "-sheet.png"), PNG.sync.write(sheet));
  writeFileSync(
    resolve(out, engine + "-metrics.json"),
    JSON.stringify(rows, null, 2),
  );
  for (const kind of starsOnly ? ["star"] : ["planet", "moon", "star"]) {
    const set = rows.filter((x) => x.kind === kind);
    console.log(
      engine,
      kind,
      ...["rgb", "alpha", "light", "sd", "sdSW"].map(
        (k) =>
          k +
          " " +
          set
            .sort(
              (a, b) => (a[k] - b[k]) * (["rgb", "alpha"].includes(k) ? -1 : 1),
            )
            .slice(0, 2)
            .map((x) => x.id + "=" + x[k])
            .join(","),
      ),
    );
  }
}
if (fail.length) {
  console.error(fail.length + " failures", fail.slice(0, 12));
  process.exitCode = 1;
}
