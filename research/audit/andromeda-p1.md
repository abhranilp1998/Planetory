# Andromeda on Android

21 December 2026 · Local development tests on one Xiaomi 2109119DI with Android 13 and Chrome 161. The phone was connected to USB power throughout. No public release was involved.

## Questions

1. Can a dense galaxy stay responsive while rotating or after Chrome has suspended or resized a tab?
2. How expensive is the first changed frame when the user takes over after a pause?

The [earlier review](interaction-review.md#slow-session-and-recovery) observed a median first draw of 115.2 ms after a forced lifecycle change and a viewport override. In that run even later draws in the drag took 103.6 ms. The same behavior did not recur on the unmodified baseline in this session. The underlying cause is still unconfirmed. The new rendering path reduces dependence on main-thread projection and shading whenever the device supports it.

## Implementation

- **05d9bdf** adds [WebGL 2 motion rendering](../../dist/galaxy-gl.js) for Andromeda and the Milky Way after expensive software draws. It projects the 3D field at the current camera angle. Dust attenuates light, the star map retains individual sources and the halo collects 64 partial sums to limit rounding error. A lost or unsuitable context falls back to the software path. Deep zoom beyond the supported sampling density uses software. The final settled view still uses all original samples.
- **fed0f77** keeps the camera orbit and drag on the same GPU model and texture size at a given zoom. Resting does not evict the motion data. The [software renderer](../../dist/volumes.js) also keeps a small drag image and scratch space for the selected galaxy. A costly first draw can start preparing the compact models immediately. The [Android probe](../../tests/rendering/phone-drags.mjs) reports group openers, later starts, press delivery and GPU use separately.
- **88d8522** addresses a startup gap found in the first accelerated run. It submits all shader links together and yields while waiting for the driver. The Xiaomi lacked the parallel compile extension. Instrumentation verified the zero-timeout fence checks before reading the link results. Desktop tests also cover cancellation. The first accelerated session had one 359 ms gap during startup. Later sessions used the driver’s existing caches, so the tests cannot establish the worst case on a device that has never loaded these shaders.

## Initial comparison

All four runs used the same five groups of eight alternating drags at 1.90×. The requested gaps were 0, 70, 130, 185 and 350 ms. Each group followed an additional pause. The median after the extra pause therefore has five observations per row. A later run changed the group order. Clean test tabs reduced shared page state. The runs were sequential, so device load, refresh rate and driver caches can also affect the results.

| Revision | Median first draw | Median after extra pause | Median later draw | Touch to first draw end | First draws above 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 7b6f981 | 35.25 ms | 41.4 ms | 15.1 ms | 89.8 ms | 1/40 |
| 05d9bdf | 3.05 ms | 8.6 ms | 1.4 ms | 56.6 ms | 0/40 |
| fed0f77 | 2.55 ms | 3.0 ms | 1.4 ms | 58.3 ms | 0/40 |
| 88d8522 with startup instrumentation | 2.70 ms | 3.6 ms | 1.4 ms | 60.6 ms | 0/40 |

The draw timer measures JavaScript through command submission. The touch interval includes input delivery and the distance threshold before the camera starts moving. Neither timer identifies the first visible pixel. Separately, SurfaceFlinger reported approximately 42.8 and 60.5 presentations per second on the Chrome surface during the first baseline and buffer-reuse rotation windows. The phone switched between 90 Hz and 60 Hz modes. A surface window includes other browser work and is not a per-gesture latency measurement.

## Interruptions

| Scenario | Build | First draws | Median | Maximum | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Switch to a second local Chrome tab and return | fed0f77 | 40 | 2.65 ms | 8.0 ms | 0 |
| Browser-requested landscape and portrait rotation | fed0f77 | 40 | 2.85 ms | 8.3 ms | 0 |
| Freeze a hidden tab, resume and return | fed0f77 | 40 | 2.65 ms | 7.5 ms | 0 |
| New tab with a different gap order | fed0f77 | 40 | 2.70 ms | 8.9 ms | 0 |
| Reduced motion, initially paused | 88d8522 | 40 | 3.00 ms | 9.3 ms | 0 |
| Longer pauses up to 1.8 seconds | 88d8522 | 16 | 4.55 ms | 6.7 ms | 0 |
| Viewport override and return | 88d8522 | 40 | 2.50 ms | 13.2 ms | 0 |
| Freeze, resize and reload | 7b6f981 | 40 | 34.15 ms | 49.0 ms | 0 |
| Freeze, resize and reload | 05d9bdf | 40 | 3.20 ms | 32.4 ms | 0 |
| Freeze, resize and reload | fed0f77 | 40 | 3.20 ms | 10.6 ms | 0 |
| Freeze, resize and reload | 88d8522 | 40 | 3.10 ms | 8.5 ms | 0 |

- The test recorded hidden, freeze, resume and visible events. In fullscreen, Chrome changed orientation to 90° at 1091 × 491 and returned to 491 × 914. This used the browser orientation API on the phone. Hand rotation and sensor handling remain untested.
- Clearing a separate emulated viewport initially restored 490 × 914. An exact width assertion timed out, including on the old build. The isolated rerun accepted one CSS pixel of rounding, required portrait orientation and checked the Andromeda route, wake lock, gesture release and zoom. A reload restored 491 × 914. The table uses completed traces only.
- Ten pinch and recenter journeys and twenty rapid drag-to-resume journeys passed. Pausing at 1.90× restored an 864 × 1376 detailed raster. A forced context loss returned to software rotation at about 44 draws per second. One of 20 first draws in that fallback trial took 52.1 ms.

## Controlled load

To exercise an explicitly slow main thread, the test applied Chrome’s 5× CPU throttling to the temporary target after the camera was already rotating. The test restored the rate to 1× in each cleanup block. In each trial three groups of four drags used requested gaps of 0, 185 and 350 ms. Throttling is synthetic. It does not reproduce the exact state of the earlier slow tab.

| Measurement on Xiaomi | Original 7b6f981 | Staged startup 88d8522 |
| --- | ---: | ---: |
| Rotating scene draws per second under load | 8.9 | 60.3 |
| Median first redraw | 75.0 ms | 5.95 ms |
| Median of 72 later redraws | 73.75 ms | 6.35 ms |
| First redraws over 50 ms | 12/12 | 0/12 |
| Later redraws over 50 ms | 72/72 | 0/72 |
| Median touch-down to first changed draw completion | 136.3 ms | 62.95 ms |

## Final build and fallback

The final optimization skips writes of zero to unrelated color and dust channels during software projection. It also helps browsers that cannot accelerate this model. Before and after software output matched byte for byte across 320 frames (17,039,360 pixels). This covered all 15 galaxies, additional compact models for Andromeda and the Milky Way, and the Veil. Each model used four camera angles and four crops. The regression test overlaps luminous matter and dust in both orders and checks that the reused buffers clear correctly.

| Rendering mode on the Xiaomi | Rotation draws/s | First draw median | Later draw median | Longest first draw | First draws over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGL unavailable, optimized software | 44.4 | 33.8 ms | 14.5 ms | 39.0 ms | 0/40 |
| WebGL unavailable, prior software (88d8522) | 42.2 | 34.05 ms | 15.1 ms | 68.7 ms | 1/40 |
| WebGL unavailable, optimized software repeat | 44.8 | 33.25 ms | 14.0 ms | 52.8 ms | 1/40 |
| Andromeda with acceleration | 88.3 | 2.5 ms | 1.4 ms | 8.1 ms | 0/40 |
| Milky Way with acceleration | 61.6 | 2.8 ms | 1.55 ms | 7.4 ms | 0/12 |

The final Andromeda run used GPU rendering on all 40 starts. The five first drags following an extra pause had a median first draw of 3.4 ms. The 95th percentile across all starts was 6.0 ms. Touch-down to the end of the first changed draw took 61.9 ms at the median. During rotation the surface sample covered 126 presentations at about 89.5 per second in 90 Hz mode. The largest gap between scene draws over the longer startup and rotation window was 51.4 ms. On the Milky Way, the probe had to move the drag line clear of an overlay. Only the completed run is counted.

**Limits.** Software rotation and later drag draws improved modestly in both trials. First-draw spikes can still occur in software. The phone was charging, so these runs cannot establish battery life. The largest earlier slowdown needs a trace if it recurs. The next useful checks are a first visit with a cold shader cache and repeated software-only drags on a slower Android device.

## Verification record

- The Android test used Chrome DevTools touch input on the physical phone. The 25 completed comparison series included 872 drags, all with a release. Across the different builds and test conditions, all 640 first redraws that used the GPU stayed under 50 ms. These include 628 on Andromeda and 12 on the Milky Way. The slowest was 37.7 ms on the first accelerated build. The first Milky Way attempts stopped at a covered coordinate and then a missing assertion import in the local test harness. Both were corrected before collecting its 12 drags.
- The GPU test compares the sum of absolute channel differences over black against the total software light at the same pose. The worst of 48 comparisons on the Xiaomi was 0.60%. Chrome, Firefox and WebKit each ran 48 more, with a maximum of 1.98%. The limit is 3.5%. Unavailable WebGL and lost-context checks exercised software recovery.
- Android reported display state `OFF` and brightness `0.0` at the end of the 999-second test. A subsequent check found no local galaxy test tab. Temporary USB mappings were removed. The ten-hour ambient display suppression runs on the device and leaves its saved preference unchanged.
- All 305 Node tests and 28 browser regression groups passed (10 Chrome, 9 WebKit and 9 Firefox). The 45 galaxy drag journeys also passed across those three engines. The three engines restored a 1,024,000-pixel image after a pan with graphical acceleration available and again with WebGL disabled.
- The first Firefox run on the combined build still had a 78,848-pixel motion frame at 480 ms after a pan. Four unmodified Firefox runs, five instrumented repeats and the combined three-engine rerun passed. Instrumented restoration took 217–288 ms. The cause of the initial miss is unknown. The test keeps the original 480 ms checkpoint.

## Repeatable checks

Follow the [browser setup](../../README.md#browser-rendering-checks), then run the commands below from the repository root. Use the same device, camera path and zoom for each revision. The phone command requires an authorized Android device with Chrome in front. The sleep options are specific to this test setup.

```sh
node --test tests/*.test.mjs
node tests/rendering/isolated.mjs --checks
node tests/rendering/galaxy-motion.mjs chrome webkit firefox
node tests/rendering/galaxy-journey.mjs chrome webkit firefox
node tests/rendering/volume-motion.mjs chrome webkit firefox
CPU=1 node tests/rendering/volume-motion.mjs chrome webkit firefox
node tests/rendering/phone.mjs 1200 --drags --sleep --rest-hours=10
```

The checked-in phone probe runs the standard 40 drags and the wider navigation loop. The lifecycle, throttling, rotation, extended pause, presentation and deliberate context-loss trials were additional local diagnostics. To repeat them, run the same input sequence around one interruption at a time. Verify the browser actually emitted the expected events and record the active renderer. For display timing collect presentation timestamps only for the Chrome surface during that sample.
