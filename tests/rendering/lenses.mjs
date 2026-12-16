import assert from "node:assert/strict";
import { serve } from "./server.mjs";
import { launch, configure } from "./browsers.mjs";
import { mkdir } from "node:fs/promises";
import { PNG } from "pngjs";
const { url, close } = process.env.PAGES === "1"
  ? { url: "https://abhranilp1998.github.io/Planetory", close() {} }
  : await serve();
const out = process.env.RESULTS || "test-results";
await mkdir(out, { recursive: true });
const software = process.env.SOFTWARE === "1";
const engines = process.argv.slice(2);
function difference(a, b) {
  // Exclude changing labels, the archive suggestion and the footer.
  let sum = 0;
  for (let y = 200; y < 510; y++)
    for (let x = 510; x < 820; x++) {
      const p = 4 * (y * a.width + x);
      for (let c = 0; c < 3; c++) sum += Math.abs(a.data[p+c] - b.data[p+c]);
    }
  return sum / (310 * 310 * 3);
}
try {
  for (const engine of engines.length ? engines : ["chrome"]) {
    const browser = await launch(engine, software);
    try {
      const page = await browser.newPage({
        viewport: { width: 1024, height: 760 },
        reducedMotion: "reduce",
      });
      if (process.env.PAGES === "1") page.setDefaultNavigationTimeout(60000);
      const errors = await configure(page, engine, software, url);
      const label = engine + (software ? "-software" : "");
      const shot = async (id) => PNG.sync.read(
        await page.screenshot({ path: out + "/lens-" + label + "-" + id + ".png" }),
      );
      await page.goto(url + "/cosmos.html#sgr-a");
      const shots = await page.evaluate(async () => {
        const { gpuLens } = await import("./lens-gl.js");
        const { lensPixels } = await import("./volume-lensing.js");
        const { volumeCamera } = await import("./volume-raster.js");
        const { sideViews } = await import("./blast.js");
        const renderer = gpuLens();
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d", { willReadFrequently: true });
        const results = [];
        const n = (canvas.width = canvas.height = 448);
        for (const id of ["m87-star", "sgr-a"])
          for (const pose of [undefined, sideViews[id], { yaw: 0.5, lat: 0.73, roll: 0.22 }]) {
            const m = volumeCamera(id, pose);
            const cpu = lensPixels(
              id,
              m,
              n,
              new Uint8ClampedArray(n * n * 4),
              3.6,
            );
            ctx.clearRect(0, 0, n, n);
            if (renderer && !renderer.draw(ctx, id, m, n / 2, n / 2, n, 3.6))
              throw Error("Lens renderer failed");
            const display = renderer ? ctx.getImageData(0, 0, n, n).data : cpu;
            let diff = 0,
              lit = 0;
            for (let i = 0; i < cpu.length; i += 4) {
              for (let c = 0; c < 3; c++)
                diff += Math.abs(
                  (cpu[i + c] * cpu[i + 3]) / 255 -
                    (display[i + c] * display[i + 3]) / 255,
                );
              if (display[i] > 140 && display[i + 3] > 140) lit++;
            }
            results.push([
              id,
              renderer ? diff / (n * n * 3) : null,
              lit,
              display[4 * ((n * n) / 2 + n / 2) + 3],
            ]);
          }
        return results;
      });
      console.log(label, JSON.stringify(shots));
      assert.equal(shots.length, 6);
      if (shots[0][1] === null) console.log("CPU only. GPU comparison unavailable.");
      if (software) assert.ok(shots.every((s) => s[1] === null));
      if (process.env.REQUIRE_GPU === "1") assert.ok(shots.every((s) => s[1] !== null));
      for (const [id, diff, lit, alpha] of shots) {
        if (diff !== null) assert.ok(diff < 2, id);
        assert.ok(lit > 600 && alpha === 255, id + " dark or transparent");
      }
      const opening = [];
      for (const id of ["sgr-a", "m87-star"]) {
        await page.goto(url + "/cosmos.html#" + id);
        await page
          .getByRole("heading", {
            name: id === "sgr-a" ? "Sagittarius A*" : "M87*",
            exact: true,
          })
          .waitFor({ timeout: 6000 });
        await page.waitForLoadState("networkidle");
        const home = await shot(id);
        opening.push(home);
        // The reduced-motion scene paints at 90 ms intervals and its
        // software raster settles 115 ms after the camera stops.
        const click = async (name) => {
          await page.locator("#" + name).click();
          await page.waitForTimeout(250);
        };
        await click("event-view");
        const side = await shot(id + "-edge");
        await click("event-view");
        const reset = await shot(id + "-reset");
        await click("inspect");
        await page.locator("#restore").waitFor();
        await page.waitForLoadState("networkidle");
        await page.waitForFunction(() => !document.querySelector(".model-notice:not([hidden])"));
        const archive = await shot(id + "-eht");
        let bright = 0;
        for (let i = 0; i < archive.data.length; i += 4)
          if (archive.data[i] > 130 && archive.data[i + 2] < 90) bright++;
        assert.ok(bright > 10000, "EHT image not visible");
        await click("restore");
        const restored = await shot(id + "-return");
        const compare = (frame) => Number(difference(home, frame).toFixed(2));
        console.log(label, id, "side/reset/EHT/return", [side, reset, archive, restored].map(compare));
        assert.ok(compare(side) > 12 && compare(archive) > 15, id);
        assert.ok(compare(reset) < 5 && compare(restored) < 5, id);
        for (let i = 0; i < 5; i++) await page.locator("#closer").click();
        await page.mouse.move(664, 330);
        await page.mouse.down();
        await page.mouse.move(570, 445, { steps: 12 });
        await page.mouse.up();
        await page.mouse.move(738, 14);
        const zoom = await shot(id + "-zoom");
        assert.ok(compare(zoom) > 12, id + " zoom");
      }
      assert.ok(difference(...opening) > 12, "Indistinguishable starting views");
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  close();
}
