# Asteroid and Martian moon detail

The [render register](rock-quality.csv) records **488 presentations of 484 bodies**. The 480 belt inspectors include four of the six dedicated asteroids. Phobos and Deimos share the renderer. The [baseline](https://github.com/abhranilp1998/Planetory/commit/a6c22c6) and local candidate ran in isolated browser pages. A separate public sample reproduced the former 900-pixel limit for all 18 selected presentations before release.

## Findings

| ID | Severity | Problem and cause | Change and verification | Limits |
| --- | --- | --- | --- | --- |
| ROCK-01 | P1 | The scene enlarged a capped whole-body bitmap while the inspector rasterized offscreen pixels | [Before](evidence/rock-quality/bennu-before.png) and [after](evidence/rock-quality/bennu-after.png) show Bennu. The renderer samples the visible area and keeps offscreen shadow casters. At 1,160 × 760 and 2.4× the inspector color and depth buffers fell from 3,196,944 pixels to 881,600 each. Crop tests compare against a full projection | Fine grain affects lighting only. All models share four illustrative material families. Neither higher contrast nor more pixels means additional measured terrain |
| ROCK-02 | P1 | Dedicated Vesta, Ida, Gaspra and Mathilde lacked the belt albedos. Three also lacked the expected diameter field | Reuse JPL values and read the card diameter. Independent renderers now agree on every opening pixel | Albedo drives compressed display brightness |
| ROCK-03 | P1 | Default inspection angles centered five close-ups on the night side | Changed the initial meridian for Aegina, Paulina, Roxane, Badenia and Bruchsalia. Their crop means rose from 16–32 to 104–145 on the 8-bit green channel. See [Roxane before](evidence/rock-quality/belt-317-before.png) and [after](evidence/rock-quality/belt-317-after.png) | Inspection angles do not represent current orbital phase |
| ROCK-04 | P1 | 93 collapsed edges on 67 meshes had inconsistent normals where packed vertices coincide | Combine adjacent area-weighted normals only along zero-length edges. The sweep found zero remaining split normals. Vertex positions and indices stay intact | 184 zero-area triangles remain in 72 meshes and contribute no raster fragments |
| ROCK-05 | P1 | Two source meshes have open boundaries | Both now disclose possible gaps. The topology test verifies the ten unmatched edges in each archive and checks every other belt mesh for paired edges | Open. No speculative infill |
| ROCK-06 | P2 | The Ida description could suggest a second body in the 3D view | Distinguish [Galileo’s view of Dactyl](https://science.nasa.gov/photojournal/ida-and-dactyl-in-enhanced-color/) from the isolated Ida model and specify that DAMIT fine detail is illustrative | No Dactyl geometry added |

For ROCK-05, the downloaded shapes for [261 Prymno](https://damit.cuni.cz/projects/damit/stored_files/open/65657/shape.txt) and [370 Modestia](https://damit.cuni.cz/projects/damit/stored_files/open/65863/shape.txt) matched the archived SHA-256 values in the [Prymno](../../dist/assets/rocks/damit-261.js) and [Modestia](../../dist/assets/rocks/damit-370.js) headers. Both originals have the same boundary counts as the packaged copies. An intact initial silhouette cannot exclude a gap on the far side.

## Visual review and limits

The sheets pair the home view with a 384 × 240 crop of a 3,200-pixel projection. Antiope uses its left member because the center falls between components. Rows follow CSV order, with up to 60 per sheet.

[1](evidence/rock-quality/sheet-1.webp) · [2](evidence/rock-quality/sheet-2.webp) · [3](evidence/rock-quality/sheet-3.webp) · [4](evidence/rock-quality/sheet-4.webp) · [5](evidence/rock-quality/sheet-5.webp) · [6](evidence/rock-quality/sheet-6.webp) · [7](evidence/rock-quality/sheet-7.webp) · [8](evidence/rock-quality/sheet-8.webp) · [9](evidence/rock-quality/sheet-9.webp)

The bodies look more alike at close range. Strong angular facets remain visible on Austria, Tamara and Budrosa. Huenna, Alekto and Argentina share an identical illustrative ellipsoid because each uses 0.12 mag and the same assumed third axis. All 18 single ellipsoids in the belt remain approximations. Their triangle counts describe display tessellation. The inspector’s Geometry only control removes procedural grain. See [model studies and uncertainties](asteroids.md).

Chrome, WebKit and Firefox with WebGL disabled in Firefox returned identical register rows. Shape and opening frame hashes are 32-bit diagnostics. Occupied, lit, border and isolated transparent pixel counts use a 384² home frame. Changed and relit count green differences over eight levels after turning and changing the sun. Crop statistics use opaque pixels. Median horizontal green difference rose from 1.291 to 3.143. An ok flag means the sampled rendering checks passed. It gives no independent scientific validation.

## Interaction and performance

**ROCK-07 · P1.** On the expanded inspector the original full-detail software pass took a median 111 ms in a local Node sample. Visible-area rendering with finer shading took 97 ms. The sample covered five yaw changes each on Vesta, Pallas, Antiope and Glauke at maximum zoom after one warmup. Even the improved cost is too high for gesture feedback.

The live scene loops now explicitly signal motion to the renderer. The inspector requests an inexpensive moving frame and a full-quality repaint on release, wheel settlement or pause. Exports and static cards retain the full budget. Chrome protocol touch input at DPR 2 in reduced motion yielded the following local results. The script spaced input events by at least 20 ms. These intervals include input pacing and browser scheduling and do not establish a sustained frame rate.

| CSS viewport | Inspector | Drag buffer pixels | Settled pixels | Median interval between moving paints |
| --- | --- | ---: | ---: | ---: |
| 360 × 740 | Ida | 139,707 | 406,560 | 33 ms |
| 820 × 1180 | Antiope | 140,049 | 658,160 | 34 ms |
| 1024 × 768 | Vesta | 140,288 | 627,560 | 34 ms |

The inspector checks exercised 2.4× pinch, drag, Geometry only and exact sampled reset. The eight dedicated Deep Sky routes also exercised pinch, drag and reset, with moving and settled buffers observed. The checks used emulated screens. Physical devices remain untested.

The full Chrome inspector sweep exercised all 480 controllers before the final normal and interaction patches. A targeted 22-object regression covered Chrome, WebKit and Firefox after the normal fix. The full render register tests the engine directly, separately from route activation.

## Reproduction

From the project root with rendering dependencies installed, run the following commands. Use a separate results directory for each environment. Set PAGES=1 for the read-only public browser checks. BASELINE=1 allows recording the older renderer and should be omitted for acceptance.

```sh
export RESULTS="$(mktemp -d)"
node --test tests/{rock-detail,rocks,asteroid-provenance,belt-fits}.test.mjs
node tests/rendering/rock-quality.mjs chrome webkit firefox
node tests/rendering/rock-touch.mjs
node tests/rendering/rock-views.mjs chrome webkit firefox
node tests/rendering/belt.mjs chrome
cmp "$RESULTS/rock-quality-chrome.csv" research/audit/rock-quality.csv
```
