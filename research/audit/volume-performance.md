# Deep Sky volume motion and close views

These measurements compare an isolated local copy of `5de4b6f` with the same copy plus the changes in `volumes.js` and `volume-raster.js`. The [galaxy audit](galaxies.md) describes the observational constraints and illustrative features of each model. This pass changed the rendering of existing particles. The source images, particle positions, depth and camera projection are unchanged.

## Findings

| ID | Priority | Impact and cause | Expected behavior and implementation | Verification and remaining limits |
|---|---|---|---|---|
| GAL-06 | P1 | Deep Sky. At high zoom a horizontal or vertical pan redrew the settled raster on each move. The detector watched rotation and changes in width above 0.8 pixels. It missed the changing crop. | Keep input responsive during a pan or fine zoom. Track both center coordinates and width alongside the view matrix. Refine after 115 ms of stability. Reuse the density buffers independently of output size and exclude particles beyond the five-cell reach of the broadest filter. | Implemented. The four local browser runs below restored full detail. Full-resolution refinement still costs a frame on slower devices. Auto-rotation remains sensitive to CPU load. |
| GAL-07 | P1 | All 15 galaxies. Enlarging the diffuse emission grid left weak point sources against soft clouds. | Keep compact lights visible. Raise the contribution of existing luminous samples gradually as output sampling increases. Use a continuous two-pixel halo around bright points. Keep projection and image synthesis in separate functions to control browser execution cost. | Implemented and tested at three scales for every galaxy. The gain is illustrative. It does not resolve observed stars or measure their luminosities. Extreme crops still expose diffuse, soft structure. |

## Wheel and pan measurements

Playwright opened Andromeda at 1280 × 800 with motion enabled. Four wheel events magnified the scene. A Shift-drag moved the image 140 × 60 CSS pixels in 20 steps. The test measured time inside `Volumes.draw` for frames whose center moved. These are CPU-side draw times, excluding presentation and other scene work. The galaxy raster runs on the CPU even when WebGL is available.

| Local browser | Baseline median | Revised median | Revised maximum | Revised moving frames |
|---|---:|---:|---:|---:|
| Chrome | 63.4 ms | 11.5 ms | 12.1 ms | 19 |
| Chrome with WebGL disabled | 57.3 ms | 12.2 ms | 12.8 ms | 19 |
| Firefox | 56 ms | 16 ms | 24 ms | 19 |
| WebKit | 35 ms | 14 ms | 31 ms | 19 |

The table above was measured before GAL-08. In the final repeat, median pan times were 14.7 ms in Chrome, 11.5 ms without WebGL, 14 ms in Firefox and 18 ms in WebKit. Maximums were 15.5, 11.8, 18 and 19 ms respectively.

The peak moving raster fell from 1,024,000 to 153,600 pixels in each run. The stationary raster returned to 1,024,000 pixels. Mean absolute RGBA differences between the pre-pan and post-pan screenshots exceeded 22 on a 0–255 scale in all four runs. An intermediate implementation took 44 ms in WebKit on two passes. Separating particle projection from output sampling reduced that cost while preserving all tested output bytes.

Settled Chrome crops show the [previous](evidence/andromeda-pan-before.png) and [revised](evidence/andromeda-pan-after.png) point detail. The browser also animates bright foreground glints. The deterministic model tests below isolate the rendering change.

### Initial motion limit

Automatic rotation moves the whole scene continuously. Separate 1.55-second samples of Andromeda, Whirlpool and Centaurus A measured 60–60.1 scene draws per second in Chrome and 40–42.1 without WebGL. Firefox recorded 25.8–36.2 and WebKit 41.3–100. Andromeda had four gaps above 50 ms in Firefox and eight in WebKit. Other tests were active on the host. This does not establish isolated browser throughput or a sustained refresh target. Repeat on an idle host and physical devices before signing off motion quality.

## First-view stalls · GAL-08

**P1, fixed locally.** In a separate isolated WebKit pass the first automatic rotation of Andromeda averaged 20.2 draws/s. The longest inter-draw gap was 76 ms. On a second launch the first pass gave 50.9, then 98.1 after leaving and returning. A slow first pass was reproducible without other browser tests. Moving the composition loop into a scanline function left four gaps above 50 ms on one trial. That change was discarded.

The accepted renderer projects 256 particles per function call in original order. It still accounts for every particle and does no extra network work. The shorter loop is called many times in the first frame. No browser-specific branch or hidden render pass is required. Changes in runtime optimization are a possible explanation for the timing difference. No browser-internal profiling established a cause.

* Three new WebKit processes drew Andromeda at 94.4, 100 and 94.4 draws/s on first visit, with gaps up to 16 ms. The integrated run gave 93.5. The [scene draw record](motion-18.csv) covers all four configurations.
* The comparison against the pre-batch projection matched all 81,663,444 RGBA channel values in 216 test views. Small particle sets and the last partial range are retained.
* Browser rates vary. A timing improvement on one desktop cannot establish phone or tablet performance.

## Pixel and interaction checks

- With the new galaxy gain disabled, the baseline and optimized projection matched across eight views each of 23 generated volumes and four loaded remnants. These 216 local comparisons covered 81,663,444 RGBA channel values. An additional comparison checked that extracting the projection function preserved the enhanced output.
- Each galaxy retained identical full-view pixels at 420 × 420. Two rotated crops per galaxy increased mean adjacent horizontal contrast in the green channel, weighted by alpha. The mean channel value changed by less than one level out of 255 in each crop. This checks local contrast and exposure, with no inference about photometric accuracy.
- The galaxy journey exercised drag, touch reset, the Sources tab and Escape for all 15 destinations in Chrome at 390 × 844, WebKit at 768 × 1024 and Firefox at 1366 × 850. These are touch-enabled desktop browser contexts. Physical-device gesture and display testing remain open.

## Reproduction

Run the focused checks from the repository root with the rendering test dependencies installed. `BASELINE=1` records pre-fix behavior without asserting the new raster budget. `PAGES=1` targets the public site once published.

```sh
node --test tests/volume-motion.test.mjs tests/volumes.test.mjs tests/remnants.test.mjs tests/galaxy-morphology.test.mjs tests/galaxy-guide.test.mjs
cd tests/rendering
node volume-motion.mjs chrome webkit firefox
CPU=1 node volume-motion.mjs chrome
node galaxy-journey.mjs chrome webkit firefox
MODELS=andromeda,whirlpool,centaurus-a node motion-cadence.mjs firefox
```
