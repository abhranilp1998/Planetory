// Run in a same-origin test document. No mock textures or shader stubs.
export async function sample({ ids, size, software, starsOnly = false }) {
  const { objects } = await import("./cosmic-objects.js");
  const { Globes } = await import("./globes.js");
  const { StellarDisc } = await import("./stellar-disc.js");
  const { homePose, figure, turn } = await import("./orientation.js");
  const { prepareSmall, drawSmall, smallDetailStatus } = await import(
    "./model-view.js"
  );
  const { MeshPass } = await import("./moon-shader.js");
  const { moonRadii } = await import("./moon-geometry.js");
  const drawn = new Set();
  const draw = MeshPass.prototype.draw;
  MeshPass.prototype.draw = function (id, ...args) {
    const ok = draw.call(this, id, ...args);
    if (ok) drawn.add(id);
    return ok;
  };
  const canvas = document.createElement("canvas"),
    overlay = document.createElement("canvas");
  canvas.width = canvas.height = size;
  overlay.width = overlay.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const globe = new Globes(overlay),
    star = new StellarDisc();
  if (Boolean(globe.gl) === software || Boolean(star.gl) === software)
    throw Error(
      "Unexpected rendering path: globe GL=" +
        !!globe.gl +
        ", star GL=" +
        !!star.gl,
    );
  const half = size / 2,
    results = [];
  for (const id of ids) {
    const n = objects.get(id);
    let factor = n.starType
      ? 1.51
      : Math.max(1.16, (figure(id).outer || 1) + 0.06);
    if (n.body) {
      const { small, rings } = globe.prepare(n.body);
      await Promise.all(
        [small, rings, ...globe.detailAssets(n.body)].map((a) => a?.ready),
      );
      if (globe.detailStatus(n.body) !== "ready")
        throw Error(id + " texture failed");
    } else if (!n.starType) {
      if ((await prepareSmall(n, true)) !== "ready")
        throw Error(id + " mesh failed");
      const start = performance.now();
      while (
        smallDetailStatus(n) === "loading" &&
        performance.now() - start < 15000
      )
        await new Promise((resolve) => requestAnimationFrame(resolve));
      if (smallDetailStatus(n) !== "ready")
        throw Error(id + " HD texture failed");
    }
    const r = half / factor,
      pose = homePose(id);
    const poses = [pose, turn(pose, 1.02, -0.51)];
    if (id === "miranda") poses.push({ lat: 1.3, yaw: 0.4, roll: 0 });
    if (id === "earth") poses.push({ lat: 1.45, yaw: 0, roll: 0.4 });
    const frames = [];
    for (const p of poses) {
      ctx.clearRect(0, 0, size, size);
      if (n.body) {
        globe.start(size, size, 1);
        const state = globe.render(
          ctx,
          n.body,
          half,
          half,
          r,
          p.yaw,
          p.lat,
          1,
          p.roll,
          true,
        );
        if (state !== "ready") throw Error(id + " " + state);
        if (globe.gl) {
          if (!globe.maps.has(id)) throw Error(id + " no WebGL texture");
          ctx.drawImage(overlay, 0, 0);
        }
      } else if (n.starType) {
        star.draw(ctx, n, half, half, r, 0, p.yaw, p.lat, p.roll);
      } else {
        const state = drawSmall(ctx, n, half, half, r, p, 0, true);
        if (state !== "ready" || (moonRadii[id] && drawn.has(id) === software))
          throw Error(id + " failed mesh draw or unexpected backend");
      }
      frames.push(canvas.toDataURL("image/png").split(",")[1]);
    }
    results.push({
      id,
      frames,
      r,
      kind: n.starType ? "star" : n.satellite ? "moon" : "planet",
    });
  }
  if (starsOnly) return results;
  // Keep the real transparent WebGL canvas in the compositor. Screenshot tests
  // compare what the browser displays against the decoded samples above.
  const earth = objects.get("earth").body,
    p = homePose("earth");
  globe.prepare(earth);
  await Promise.all(globe.detailAssets(earth).map((a) => a.ready));
  const h = 160;
  canvas.width = canvas.height = 2 * h;
  const output = globe.gl ? overlay : canvas;
  document.body.replaceChildren(output);
  globe.start(2 * h, 2 * h, 1);
  globe.render(ctx, earth, h, h, 128, p.yaw, p.lat, 1, p.roll, true);
  return results;
}
