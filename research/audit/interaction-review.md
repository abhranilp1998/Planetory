# Andromeda, touch and catalog review

21 December 2026 · `development/ideas` · Local review only

**Release recommendation**

Keep development separate from the live site. First-drag rendering improved on the reference Android device. A later run missed the 50 ms target and an additional stress session showed a much larger slowdown. The [follow-up comparison](andromeda-p1.md) measures both issues across five local builds. No publication or merge was part of this review.

## Plan and changes

| Priority | Planned check | Outcome |
| --- | --- | --- |
| P1 | Profile Andromeda first, including the first changed frame after rest. | Separated the manual drag model from the automatic camera model. Added a repeatable 40-drag [phone probe](../../tests/rendering/phone-drags.mjs). See the timing table below. |
| P1 | Exercise rapid taps after swipes in both directions. | Added [immediate input sequences](../../tests/rendering/rapid-touch.mjs) for Ascend and Descend, missing clicks, reversals, disabled endpoints, cancellation and a second finger. |
| P2 | Compare galaxy cores in motion and at rest. | Held drags stay at a stable resolution. The tilted grid uses smaller cells near bright cores. A release lets the complete model replace the preview. |
| P2 | Check focus, interruptions, accessibility and navigation. | A missed release on a backgrounded flight could move the user to a different layer. The two viewers, flight and pending touch buttons now cancel abandoned gestures. The rotation toggle has a stable name and pressed state. Flight actions announce the next layer. |
| P2 | Repeat phone display cleanup with overlapping timers. | Each explicit rest now has a unique device-local expiry, including when the screen is already off. No saved always-on setting is changed. |
| P3 | Recheck rotation evidence, meteor dates and the five studies. | The inspector distinguishes missing estimates and model-specific links. The Quadrantids follow their peak year. Each study introduces its measured or illustrative content before the controls. |
| P3 | Rehearse an upgrade and run the full local suites. | Tested old and clean browser sessions with local copies of both builds. See the browser results and remaining checks below. |

## Andromeda on Android

The Xiaomi 2109119DI ran Android 13 and Chrome 161 at 491 × 914 CSS pixels and approximately 2.2 device pixels per CSS pixel. ADB and Chrome DevTools delivered the gestures. The device stayed connected to USB power. The active session ran for 19 minutes 40 seconds within a 20-minute limit. The main performance workload used the files from `3b8a8c2`. The two late interaction fixes were exercised separately with local files from `1240fe9`. They do not change the galaxy renderer. The subsequent short-screen fix in `cd4a8c8` was tested in browsers after the phone was put to sleep.

**How to read the numbers**

At 1.90× zoom each series used eight alternating drags at each requested pause of 0, 70, 130, 185 and 350 ms. Each drag produced seven changed frames. The first frame is the first draw with an active drag that recomputed the volume. Frames reusing the previous image are excluded. Times measure JavaScript scene drawing. The 95th percentile uses the sorted sample at index `floor((n − 1) × 0.95)`. All times below are milliseconds.

| Series | First draws | Median | p95 | Longest | Over 50 ms | Median of 240 later draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Earlier Android build `ecb2e99` | 40 | 47.7 | 57.2 | 73.6 | 14 | 25.4 |
| First reference run | 40 | 33.5 | 40.0 | 43.4 | 0 | 14.6 |
| Repeat after navigation and studies | 40 | 33.5 | 38.1 | 38.7 | 0 | 14.5 |
| Stress run after forced lifecycle and viewport changes | 40 | 115.2 | 179.9 | 181.9 | 40 | 103.6 |
| Fresh tab on the same phone | 40 | 35.3 | 59.4 | 78.2 | 5 | 15.0 |

The two reference runs reduced median first-draw cost by about 30%. All 480 later draws in those runs stayed below 50 ms. Median press delivery was 14.1 and 13.2 ms. Touch-down to the end of the first changed draw was 87.7 and 87.5 ms, including the movement needed to start the drag. Neither measure establishes the time at which a panel scan first displayed the change.

**Where the time went**

Profiles identified 3D projection and pixel shading as expensive steps. The [volume renderer](../../dist/volumes.js) builds its drag samples directly from the original field and preserves individual bright stars. It uses a 32,768 pixel target for these drags before buffer rounding. Automatic rotation keeps a separate budget. [Model tests](../../tests/volume-motion.test.mjs) compare stars, row variation and integrated brightness in both galaxies, then require a complete settled frame after interruption.

| Scene | 1× | 1.90× | Pinched to 3.45× | Paused at 1.90× |
| --- | ---: | ---: | ---: | --- |
| Andromeda | 42.6 | 37.2 | 41.4 | One camera angle, zero new projections |
| Milky Way | 44.0 | 41.5 | 45.2 | One camera angle, zero new projections |

These are scene draws per second. Five consecutive 12-second windows of automatic Andromeda rotation at 1× gave 42.7 to 43.0 draws per second. The paused scene still checks for updates.

### Slow session and recovery

The automation kept browser focus during the initial tab switch. The page recorded no visibility events, so those attempts could not confirm background recovery. The test then forced a freeze and return and applied a temporary 914 × 491 viewport. Zoom and reset responded. Restoration of the portrait width exceeded the eight-second check, and an independent read later confirmed 491 × 914 again. This was a simulated orientation change on Android.

During that sequence, eight starts from motion and eight from rest had first-draw medians of 185.3 and 117.3 ms. Sixteen extra drags with a 70 ms requested delay had a median of 111.8 ms. The slow tab remained slow on subsequent loads. CPU samples again showed projection and shading work. Android reported thermal status 0 at the time. These observations do not identify a cause.

A new tab ran Andromeda at 42.4 draws per second. Four of its five slower first frames occurred at the start of a group. Returning to the original tab restored 41.1 draws per second at one zoom step. After disconnecting the automation that forced focus, the page recorded both hidden and visible events. Mean draw time over the sampled 12 frames was 22.0 ms before and 21.7 ms after the switch. The route stayed on Andromeda, the camera kept rotating and no drag was stuck.

## Interaction results

| Physical Android sequence | Passed | Checks |
| --- | ---: | --- |
| Swipe then resume camera | 48/48 | 40 rapid and 8 paced. Rotation resumed and the route stayed on Andromeda. |
| Descend with a preceding swipe or control | 104/104 | 68 rapid, 20 paced and 16 paired-control trials. Normal and reduced motion. |
| Swipe then Ascend | 48/48 | Vertical and horizontal input, both motion settings and four timing gaps. |
| Pinch then recenter | 36/36 | 30 Andromeda, 6 Earth. Checked width, route and released gesture. |
| Reverse flight and cancel additional touches | 16/16 | Exactly the two expected button activations, returning to the starting layer. |
| Moon → Info → Back | 10/10 | Tapped the original coordinates in both motion settings. Verified Moon details, focus and Earth return. |
| Studies and selected asteroid records | 12/12 | Five experiments with presets and resets plus seven asteroid evidence panels. |

The phone also exercised Earth and Saturn motion, a blocked storage fallback, a missing lunar texture, Quick jump retry and the accessibility tree with 150% root text. Space and Enter operated the focused controls. No physical screen reader was enabled. Battery temperature rose from 25°C to 32°C. Sampled Chrome process memory ranged from approximately 269 to 383 MiB. The battery stayed at 99% while charging.

All 69 timed windows retained the wake lock. At cleanup, no test tabs or USB mappings remained. Android reported `OFF` and brightness `0.0`. A new ten-hour ambient suppression timer was running alongside the earlier independent timers. The test verified that the timer started, without waiting for the ten-hour expiry.

## Findings during the run

1. **Moon Info moved between taps.** The outgoing Earth control row lost Atmosphere. On a 491-pixel viewport the Info target moved about 76 CSS pixels sideways. Grouping the main actions together and anchoring the wrapping row lets a second tap aimed on Earth still reach Moon info. The browser regression computes both coordinates before tapping.
2. **A held orbit lost its measurements.** On a phone, a compact planet preview hid the path label and orbital data. [Orbit holds](../../dist/preview.js) now retain those details. A direct hold on the body stays compact. A screenshot during the Android check dismissed the card before the close action. Repeating without that capture passed in both Explorer and Deep Sky, including the separate hold on Kepler-32 c.
3. **The flight check read a stale address.** A Chrome run read the previous hash immediately after a valid swipe. The [interruption test](../../tests/rendering/interruptions.mjs) now reads the document hash and the selected step together. The 36 development scenarios passed on rerun.
4. **A WebKit image comparison sampled the preview.** A fixed 340 ms delay sometimes captured a 384 × 384 Milky Way buffer during refinement. The completed 768 × 800 reset matched the initial full image. The [galaxy journey](../../tests/rendering/galaxy-journey.mjs) now requires a completed draw for the selected galaxy. The comparison limits are unchanged.
5. **Short screens.** The Solar System rehearsal found the Natural satellite caption crossing the Moon at 320 × 640. Additional checks found the same issue on Earth and the Sun. [Explorer](../../dist/scene.js) now uses cached toolbar and caption positions to fit a local disk before applying pan or magnification. The [expanded browser test](../../tests/rendering/release-solar.mjs) checks the toolbar, camera angle and caption as well as the hit area. At 320 × 568 the smallest tested home disk was 44 CSS pixels across.
6. **Slow Android tab.** The forced lifecycle and viewport sequence remains open for controlled isolation. Keep this result separate from both reference runs.

## Rotation evidence

The [read-only archive check](../../scripts/asteroid-provenance.py) verified 480 stored periods against the [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html), 454 reference sets against [DAMIT](https://damit.cuni.cz/projects/damit/pages/documentation) and 68 individual model pages. Of those models, 63 still list no paper. The inspector links to each model record and identifies the missing association. Two of those objects, Eucharis and Germania, also have conflicting periods. The union has 72 objects.

The [Gaia archive](https://gea.esac.esa.int/archive/) query returned three spin estimates for the 11 disputed periods. The flag column is the raw `phot_inversion_flags` value. An empty spin field is shown as missing. The playback column gives the model period magnitude before time compression. These are hours.

| Object | JPL | Playback | Gaia DR4 | Flag |
| --- | ---: | ---: | ---: | ---: |
| 181 Eucharis | 52.23 | 62.136 | Missing | 2 |
| 241 Germania | 15.51 | 11.49673 | Missing | 2 |
| 346 Hermentaria | 28.523 | 17.789993 | Missing | 2 |
| 358 Apollonia | 50.6 | 25.31292 | Missing | 2 |
| 366 Vincentina | 12.7365 | 17.34844 | Missing | 2 |
| 397 Vienna | 15.48 | 30.910463 | 30.910463 | 8 |
| 410 Chloris | 32.5 | 32.9963 | Missing | 2 |
| 429 Lotis | 13.577 | 8.952947 | 8.952947 | 0 |
| 449 Hamburga | 36.516 | 18.0386 | Missing | 2 |
| 496 Gryphia | 1072 | 1049.2 | 1045.1856 | 24 |
| 513 Centesima | 4.79 | 5.32399 | Missing | 2 |

Vienna and Lotis use the corresponding Gaia fit. Gryphia has a separate estimate. Apollonia, Vienna and Hamburga remain close to a factor-of-two disagreement. The data do not establish a unique rotation period. Retain the published values and model choices until stronger evidence is available.

## Dates and study labels

The nine 2027 peak windows were checked against [IMO Table 5](https://www.imo.net/files/data/calendar/cal2027.pdf#page=25). The Quadrantids peak in January, so their December start belongs to the preceding calendar year. The [meteor review](meteors.md#development-update-for-2027) records the boundary checks and fallback. Extend annual dates only after checking the corresponding source.

The five [interactive studies](../../dist/field-guide.js) identify the measured topography, stellar evolution model, gravity simulation, calculated shadow or scattering model before the user begins. Each canvas references its explanation. Review the [model assumptions](development-p2.md#interpreting-the-experiments) before interpreting the presets.

## Local browser verification

The local rehearsal loaded the four entry documents from `main` at `796512c`, then switched the loopback server to the development build. Old tabs in Chrome, WebKit and Firefox used Quick jump to open Apollonia. Both returning sessions and clean sessions loaded the new entry scripts, saved and reopened Saturn, moved to a selected date, returned to live time, and visited neighboring atmospheric layers. The public site was unchanged.

The broad run tested site files from `1240fe9`. The subsequent flight and galaxy commits updated the checks. The compact Explorer layout fix in `cd4a8c8` came later. These are local results. No hosted workflow was triggered.

- The standard run completed 131 groups. WebKit passed 43/43 and Firefox passed 43/43. Chrome passed 44/45 in that run. The remaining development group reported the flight assertion above. All scenarios in that group passed with the corrected page-state check.
- All nine quality groups passed. Each engine ran the world-detail checks and both renderer configurations.
- All 300 Node tests passed on the short-screen revision. The motion suite ran one browser at a time. All 12 motion groups passed.
- Each browser checked 292 entries at five viewport sizes with and without WebGL, for 8,760 layout checks in total. Each also opened all 480 belt inspectors and checked the 72 distinct provenance cases.
- The additional galaxy and meteor checks passed for all 15 galaxies and all nine shower routes in each browser. The camera journeys include 820 × 1180 tablet pinch, reset, Moon, Info and Back.
- In a separate Chrome test, the public Kolkata sample showed a regional fallback after four tile requests were interrupted. Retrying loaded 16 of 16 EOX tiles, displayed credit and allowed a return to the exosphere. No device location was requested.

The Solar System rehearsal on `cd4a8c8` passed 45 cases per engine, including 320 × 568, 320 × 640 and landscape. The label-clearance test also rotated through six bearings at each of three sizes in each engine. All 28 final browser groups passed on the short-screen revision, with ten in Chrome and nine each in Firefox and WebKit. In Chrome touch emulation, 42 pinch and reset journeys covered Earth, the Moon and the Sun across seven portrait sizes and both motion settings. The complete standard, quality and motion runs above predate this last layout change.

### How to repeat

Run the [local setup](../../README.md#browser-rendering-checks) first. These commands assume an installed Chrome and the Playwright browser binaries.

```sh
node --test tests/*.test.mjs
node tests/rendering/galaxy-journey.mjs chrome webkit firefox
node tests/rendering/meteors.mjs chrome webkit firefox
node tests/rendering/release-solar.mjs chrome webkit firefox
node tests/rendering/compact-orbits.mjs chrome webkit firefox
cd tests/rendering
npm test -- --checks chrome webkit firefox
for engine in chrome webkit firefox
do
  npm test -- --standard "$engine"
  npm test -- --motion "$engine"
  npm test -- --quality "$engine"
done
```

For a connected, authorized Android with Chrome in front, run from the repository root. The optional sleep flags request device sleep and time-limited ambient suppression.

```sh
node tests/rendering/phone.mjs 1200 --drags --sleep --rest-hours=10
```

The checked-in phone runner performs one 40-drag probe and repeated route visits. The review also used separate diagnostic runs for native taps, repeated drags, tab transitions, accessibility and thermal sampling. When testing real background behavior, first confirm Chrome actually reports both visibility changes. A viewport override alone cannot verify physical screen rotation.

## Remaining verification

1. Repeat the 40-drag test before and after each of a plain background switch, a real device rotation and an isolated browser freeze. Keep the same motion setting and zoom. Include cold starts and a lower-powered Android. Investigate any first redraw above 50 ms and track press delivery separately.
2. Use a physical finger and TalkBack to check the rotation state, next layer, Quick jump, Moon preview, Info focus and Back. Repeat with a physical keyboard and trackpad. The automated keyboard and accessibility checks cover only part of this interaction.
3. Run a full 20-minute unplugged session on one build. Compare temperature, battery change and memory at the same brightness and radio conditions. Repeat the public sample imagery retry on mobile data if network behavior needs comparison.
4. Retain unresolved period and source labels. Recheck the annual meteor calendar and individual model citations when the archives change.
5. Keep a separate release decision. A future release rehearsal should identify the then-current rollback revision and recheck all four entry points, bookmarks, links, navigation and loading after publication.
