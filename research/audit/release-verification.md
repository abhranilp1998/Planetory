# Release verification · 17 December 2026 IST

[Changes since v1.2.0](release-changes.md) · [Issue register](README.md) · [Model register](model-quality.csv) · [Open limitations](model-quality.md)

The comparison starts at the public build [07ceea9](https://github.com/abhranilp1998/Planetory/commit/07ceea9). That build included the earlier navigation and rendering work. This review covers the subsequent fixes.

## Factual corrections

* [SOL-01–03](release-solar.md) align sidereal years, the epoch for orbital distances, planetary diameter definitions and the Sun's age. Mercury's reference figure now includes flattening. The source review covers all eight planets, satellite orbital elements, pole directions and rotation conventions.
* [STEL-11 and COS-01](release-deepsky.md) correct both Alpha Centauri chart directions using a published orbital solution and explain the time required for radiation-only expansion. The release review covers 101 raw stellar rows, 74 transiting planets, the 18 reconciled orbit estimates, four expansion curves and selected galaxy and black hole measurements.
* Each review distinguishes source data, derived values and illustrative elements. A matched catalog value does not establish that a subsequent measurement agrees with it.

## SCROLL-13 · Motion

Explorer and Deep Sky previously checked elapsed time even during active motion. Deep Sky also treated continuous automatic rotation like an idle screen. Both now paint active changes on browser animation callbacks. The time-based camera still respects reduced motion, while deliberate rotation remains available. Passive updates keep a slower cadence. Software planets, moons, stars and volumes bound the number of moving pixels. They restore the higher detail budget when motion ends.

[Raw measurements](motion-cadence.csv) from a 1280 × 800 desktop. Each cell gives **scene draws per second** during a 1.55-second auto-rotation sample after 200 ms of warm-up. The timing probe verifies changes in yaw and then exercises a separate mouse drag. It measures JavaScript calls, not GPU completion or monitor presentation. Browser identification comes from a WebGL context probe. A scene may use CPU rendering even when the browser supports WebGL.

| View | Chrome Metal before → local | Chrome without WebGL before → local | WebKit local | Firefox local |
| --- | ---: | ---: | ---: | ---: |
| Earth | 30 → 60 | 21.1 → 42.5 | 59.9 | 59.3 |
| Saturn | 30 → 60 | 30 → 49.9 | 60 | 57.4 |
| Sun | 30 → 60 | 30 → 47.7 | 60 | 45 |
| Mimas | 30 → 60 | 24 → 54 | 60 | 56.1 |
| Vesta | 30 → 60 | 30 → 51.1 | 60 | 39.9 |
| Andromeda | 30 → 59.9 | 25.1 → 36.3 | 60 | 36.4 |
| M87* | 30 → 60 | 30 → 52.3 | 60.1 | 54.2 |
| Crab pulsar | 30 → 59.9 | 30 → 59 | 60 | 47 |
| Solar System | 30 → 60 | 30 → 60 | 60 | 42.2 |

None of these short local samples recorded a gap above 50 ms. The earlier Chrome software Andromeda sample had seven. A concurrent WebKit trial under load ran Andromeda at 29.7 draws per second. A fast isolated result cannot guarantee the same rate under load. The local Explorer wheel test recorded nine position changes in 147–171 ms across the three engines with and without WebGL. In a separate software test, rotating Earth and Saturn used 272 and 384 pixel rasters respectively. Settled pixels matched fresh projections in all three engines. WebKit simulates missing WebGL by rejecting context creation.

## Compact screens and input

* **UX-07.** On a 320 × 640 phone the Sun's action row wrapped. [The previous layout](evidence/compact-sun-before.png) put the subtitle on the bright disk. [Revised layout](evidence/compact-sun-after.png) uses the available width. A cached text measurement keeps labels clear of copy, camera controls and each other. Crowded scenes can omit labels while retaining selectable disks and the index. The short-phone disk fits below the top controls. Tested six camera bearings at 320 × 640, 390 × 844 and 844 × 390 in Chrome, WebKit and Firefox.
* **UX-08.** [Stretched Mercury](evidence/resize-mercury-before.png) and [corrected first landscape view](evidence/resize-mercury-after.png). An idle delay could leave a portrait buffer on screen. Canvas resizing and painting now share the same observer delivery. Landscape controls move beside the disk. The regression measures aspect ratio before a later draw can hide the problem.
* **SCROLL-14.** At 667 × 375 the Solar System label needed 63 px in a 53 px link. Links now keep their content width and the path scrolls horizontally. One early concurrent test recorded no movement within 420 ms of the wheel probe. The instrumented rerun moved 25 px before the change, so the cause remains open. [Chrome after the fix](evidence/scale-rail-667.png) moved 62 px. Chrome, WebKit and Firefox passed the clipping, intermediate step and End-key checks. A second Chrome pass reached 62 px again.
* **Gestures.** Chrome device emulation exercised pinch, hold, dismiss, open and return on Earth and the Moon in both viewers at 360 × 740, 820 × 1180 and 1024 × 768. Pinch, rotation and reset also covered the twelve outer moons, the six dedicated asteroids, Phobos, Deimos and five belt inspectors. Desktop mouse tests followed actual projected paths through magnification, preview and flight. Reverse travel included Moon → Earth → Solar System and M87* → M87.
* **Reading and descent.** Tests included the planet strip, Contents, Quick Jump, credits, short descriptions and atmosphere pages. Paused tile requests tested navigation during loading. A local calibration image exercises panorama zoom. Meteor and belt inspectors were exercised with ordinary and reduced motion.
* **Recovery.** All three engines exercised missing, delayed and retried Titan images in the local failure suite. Chrome also recovered after a failed Mars relief download. These tests establish recovery paths. The original transient Titan loss and a separate stylesheet 503 have no established root cause.

## Model checks

All 262 Node tests passed locally. The Chrome Metal and no-WebGL [route captures](model-quality.csv) covered 292 entries, including 14 charts. Only Sun, Solar System, Mercury and Star Chart rows changed from the prior register. Each catalog frame run used a fixed date and reduced motion. In-page methods put the models at repeatable poses. Additional wheel tests used real browser input over 23 representative destinations and compared pixels on return. The [488 rock presentations](rock-quality.csv) matched the previous register byte for byte. The 480 belt objects overlap four dedicated routes.

The [scientific limits](release-changes.md#open-issues-and-release-limits) remain relevant. This work verifies the listed corrections and interactions. It cannot establish photorealism for unobserved surfaces, guarantee a particular frame rate, certify every angle on every screen or substitute for physical-device and assistive-technology tests.

## Reproduction

Run the syntax and Node checks from the repository root. Use the [browser setup](../../README.md#run-locally) and run the following in tests/rendering. Give each capture its own RESULTS directory. Set PAGES=1 for the public version where supported. Failure injection and fresh software projection checks use the local site. Run timing probes separately from other work.

```sh
node motion-cadence.mjs chrome
CPU=1 node motion-cadence.mjs chrome
node motion-cadence.mjs webkit
node motion-cadence.mjs firefox
for suite in release-solar release-deepsky compact-orbits orbit-focus scroll-explorer scroll-deep panels-scroll scroll-raster scroll-flight moon-loading
do
  node "$suite.mjs" chrome webkit firefox || exit 1
done
for suite in orbit-touch moon-touch rock-touch rock-quality rock-views planet-quality scroll-levels
do
  node "$suite.mjs" chrome || exit 1
done
node quality.mjs chrome
CPU=1 node quality.mjs chrome
```

## Public verification

GitHub Actions [49919703532](https://github.com/abhranilp1998/Planetory/actions/runs/49919703532) built and deployed [3c5818f](https://github.com/abhranilp1998/Planetory/commit/3c5818f03d3c8d2ecf7e051b5ec9b3b11c0ac122) to [Pages](https://abhranilp1998.github.io/Planetory/). The published directory has Git tree ID `3b066ec6f48b26410dea9f8762ed88bcd547035f`. Deployment 8615241249 reported success on 16 December 2026 at 22:22 UTC. The comparison fetched 1,063 files plus the root and versioned URLs. All 1,185 responses matched the checkout byte for byte. This measures what the test machine retrieved, without cache-busting parameters.

* **Rotation.** The [public Chrome timing rows](motion-cadence.csv) for 3c5818f cover all nine scenes. On this machine Chrome Metal drew 60.0–60.2 times per second, within sampling variation around 60 Hz. With WebGL disabled, Andromeda reached 39.7, Earth 41.3 and the Solar System 60.0. No interval in either nine-scene sample exceeded 50 ms.
* **Rendering.** Both full public runs passed. All 876 sample hashes per renderer matched the local captures, including the repeated chart samples. The hashes summarize luminance over a model crop, independent of the navigation overlay. The 488-row public rock report matched the local CSV. Inspectors passed on four desktop or emulated viewport configurations.
* **Science.** The three browsers checked Mercury, Neptune, the Sun, the Moon and both Alpha Centauri profiles on Pages. The two markers on the radiation-only screen moved from 81.03–81.25 px separation to 163.18–163.76 px in the screen capture test. Swapping between the four model curves preserved their shared reference value.
* **Interaction.** All three engines passed the public panel, path targeting, compact layout, flight and reverse navigation checks. Explorer wheel tests across the three engines and two rendering configurations settled in 147–193 ms with eight or nine changes. A Deep Sky wheel sample produced nine visible changes in Chrome and WebKit and five in Firefox. Its measured cursor drift stayed below 0.13 px. The three scale bars moved and fit their labels. Chrome passed the 23-route wheel screen comparison and the phone and tablet gestures listed above. The touch input was emulated.
* **Recovery.** Both public Titan routes fetched one preview and one detailed map per visit in each browser. The 1024-pixel map reached the ready state in all six visits. The public Mars test withheld the initial relief response in the browser, then restored it. The production server was never modified to simulate a fault.

To compare the same browser, renderer and date, capture local and public results in different directories. The comparison is read-only. It rejects incomplete catalog order, failed samples, a renderer or environment mismatch, and differing hashes. A disagreement calls for screenshot review. It can also result from changing GPU drivers or browser versions.

```sh
LOCAL=$(mktemp -d)
PUBLIC=$(mktemp -d)
RESULTS="$LOCAL" node tests/rendering/quality.mjs chrome
RESULTS="$LOCAL" CPU=1 node tests/rendering/quality.mjs chrome
RESULTS="$PUBLIC" PAGES=1 node tests/rendering/quality.mjs chrome
RESULTS="$PUBLIC" PAGES=1 CPU=1 node tests/rendering/quality.mjs chrome
node scripts/model-quality.mjs --compare-live "$LOCAL/chrome-gl" "$LOCAL/chrome-cpu" "$PUBLIC/chrome-gl" "$PUBLIC/chrome-cpu"
```
