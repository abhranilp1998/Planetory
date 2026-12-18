# Verification log · 16–18 December 2026

## Motion and model update · 18 December

[Implementation 8813838](https://github.com/abhranilp1998/Planetory/commit/8813838ec387ab38d88b97571779d2849df464f0) and [audit dcacbab](https://github.com/abhranilp1998/Planetory/commit/dcacbab8320a916335241760bdca8a85c967ab82) passed 269 local tests and the [Pages workflow](https://github.com/abhranilp1998/Planetory/actions/runs/50234066255). GitHub reported deployment 8654897098 at dcacbab. The [public site](https://abhranilp1998.github.io/Planetory/) matched all 1,063 files and the entry and versioned URLs, 1,185 comparisons in total. This records a Pages deployment. The latest GitHub Release at the time of testing was v1.3.0.

* **Model captures.** Chrome on Metal and Chrome without WebGL each loaded 292 destinations. The public and local captures matched all 876 luminance sample hashes per renderer. The [per-route register](model-quality.csv) distinguishes 278 rotation checks from 14 chart routes. The local and public [rock registers](rock-quality.csv) matched byte for byte. The two corrected meshes passed 96 projections each, and Chrome passed 72 [source and inspector checks](rock-followup.md). The [world test](world-detail.md) rendered 74 maps on Pages. Dragging Kepler-32 c changed center RGB by 21.22 levels and zoom and reset passed.
* **Controls.** Three browsers passed the [fine wheel, preview and zoom tests](motion-followup.md) on Pages. Each camera moved on the next refresh, reversed on the first reversed sample and showed no measurable tail in that test. Chrome also exercised Explorer with both renderers, the Deep Sky wheel, orbit details, manual zoom and the flight to the Sun. Galaxy → Whirlpool, M87 → M87* and Sol → Earth → Moon also worked in reverse. Network fixtures held the aerial map request and used a local photo pattern.
* **Touch and loading.** Chrome emulation repeated the six orbit and Moon journeys, all twelve outer moon pinch and drag cases, and five belt layouts on Pages. See the [tablet Moon card](evidence/pages-tablet-moon.png) and [phone Prymno inspector](evidence/pages-phone-prymno.png). Independent clean Titan loads on both routes in all three engines returned both maps once and showed amber haze. These tests cannot determine the cause of a prior transient failure.
* **Galaxies.** On Pages, all three browsers restored the 1,024,000-pixel pan view after a 153,600-pixel moving raster. With other browser suites active, Firefox recorded a 23 ms median and 63 ms maximum draw time during the Andromeda pan. Repeating alone gave 14 and 15 ms. Isolated first-visit Andromeda rotation measured 60 draws/s in Chrome, 93.6 in WebKit and 35.9 in Firefox. These short samples retain the [motion and hardware caveats](volume-performance.md).
* **Additional finding.** The deployed orbit screenshot exposed [UX-09](motion-followup.md#ux-09--orbit-preview-placement). Its card covered five foreground hit regions. The next change is confined to placement, import maps, tests and this evidence. No catalog, model assets or scene renderer changed in that follow-up.

## Asteroid close-ups and final model sweep

[6600891](https://github.com/abhranilp1998/Planetory/commit/6600891946dcb4d40d99c5faf6b14269fc603b6a) passed syntax checks, 254 local Node tests and [Publish Orbital Atlas](https://github.com/abhranilp1998/Planetory/actions/runs/49913850033). Pages deployment 8614502679 reported success at 21:52:15 UTC on 16 December, 03:22:15 IST on 17 December. The dist tree was `a3eb9d65d3c0ddc347e6b821aa1e1e9891924dfe`. The [public site](https://abhranilp1998.github.io/Planetory/) matched all 248 code and revision checks. A separate full check matched all 1,183 responses across 1,062 files, the root and revision URLs (55,445,121 decoded bytes with duplicates). The latest GitHub Release remained [v1.2.0](https://github.com/abhranilp1998/Planetory/releases/tag/v1.2.0).

* [ROCK-05 and ROCK-08](rock-quality.md) passed on Pages. Chrome returned an exact byte match to the [488-row register](rock-quality.csv). Chrome, WebKit and Firefox found zero isolated transparent pixels across the 96 poses each of Prymno and Modestia. The measured before counts were 32 and one. Firefox ran with WebGL disabled. All three browsers exercised the two inspectors on the public site.
* Separate local and Pages Chrome runs opened all 480 belt inspectors. Each set of three batches of 160 matched the catalog order with no duplicate IDs. The keyboard and control checks sampled the resulting pixels. Chrome touch emulation exercised the expanded inspectors at 360 × 740, 390 × 844, 820 × 1180, 900 × 1200 and 1024 × 768, including 2.4× pinch, drag, geometry mode and sampled reset. The eight dedicated rock views, twelve mapped moons and both orbit viewers passed the public input tests. No physical phone or tablet was used.
* Both public Chrome configurations passed all 292 [destinations](model-quality.md). The first full comparison against the updated local captures matched 876 of 876 luminance hashes without WebGL and 874 with Metal. The exceptions were the first two Sun views. An independent repeat matched all 15 frames on the Sun, Vega, Crab pulsar, Solar System and Earth.
* On Pages, Chrome wheel tests measured an image change and return at 23 destinations. The Deep Sky sample took eight visible steps over 190 ms with at most 0.07 px of anchor drift. Reduced motion took one step. The rounds included Galaxies to Whirlpool and back, M87 to M87* and back, and Solar System to Earth to Moon and back. Explorer passed reversal, reset, line and page units, Earth round trip and optional descent with and without WebGL. The panel tests covered wheel, fine input and reduced motion. These timings describe this browser session. They do not certify every gesture or device.

### QA-05 · P2 · Tiny orbital previews

Comparing the saved Sun JPEGs localized the difference to 25 and 39 pixels respectively at a maximum channel difference of at least 16. Delaying only Mercury’s miniature by 700 ms reproduced both original mismatches exactly. The small planet was pending while the star was already visible. The loading label deliberately skips radii below five pixels. The test had relied on that label.

The test now observes the real miniature load and decode callbacks and requires the Mercury draw in both first views. No app assets, loading order or orbital positions were changed for this check. Chrome, WebKit and Firefox passed the injected delay locally. This tests the settled scene. The tiny preview may appear later than the primary model during progressive loading.

The complete public Metal sweep with the injected Mercury delay then passed all 292 routes and matched all 876 corresponding local luminance hashes. Alongside the separate WebGL-disabled run, this accounts for 1,752 sampled frames. Matching hashes show repeatability at the chosen poses. They do not establish physical accuracy, unique measured surfaces or visual quality at all angles.

```sh
ONLY='^sun$' DELAY_MERCURY=1 node tests/rendering/quality.mjs chrome
ONLY='^sun$' DELAY_MERCURY=1 node tests/rendering/quality.mjs webkit
ONLY='^sun$' DELAY_MERCURY=1 CPU=1 node tests/rendering/quality.mjs firefox
PAGES=1 DELAY_MERCURY=1 node tests/rendering/quality.mjs chrome
```

## Moon gallery and asset residency

[11da7ee](https://github.com/abhranilp1998/Planetory/commit/11da7ee8cb5429b3dde9e2e25e41b4fbdb38a5d1) passed 253 local tests and [Publish Orbital Atlas](https://github.com/abhranilp1998/Planetory/actions/runs/49911039372). Pages deployment 8614164420 succeeded at 21:38:00 UTC on 16 December, 03:08 IST on 17 December. All 1,183 public responses for 1,062 files, the root and revision URLs matched the checkout (55,440,343 decoded bytes). The dist tree was `f7c97795cdac9ee7a93f7d42a0fcd25c3252abfa`.

The public [Moons index](https://abhranilp1998.github.io/Planetory/cosmos.html#moons) requested 12 previews and nine detail images once each on a cold visit in Chrome, WebKit and Firefox with WebGL disabled in Firefox. During a full tour, Chrome requested four additional maps with WebGL and five without. The other maps were already resident. No repeated URL within the gallery visit or missed load deadline was observed. Chrome touch emulation exercised all twelve mapped moons at 2.50×, with drag and reset. Both orbit viewers passed the path approach, information and Sun handoff test.

Both public Chrome configurations passed all 292 destinations under the stricter network checks. Each matched 875 of the 876 earlier local frame hashes. The sole changed frame in each configuration was the enlarged Moons index, which matched the post-fix local gallery exactly. This test compares 32-bit luminance hashes, not full pixel arrays.

## Rendering and model review

[Application commit e4106ce](https://github.com/abhranilp1998/Planetory/commit/e4106ce1a4cb43d3b403311e97277dff2f3892ff) passed [Publish Orbital Atlas](https://github.com/abhranilp1998/Planetory/actions/runs/49909292377). Pages deployment 8613945604 reported success at 21:29:12 UTC on 16 December 2026, 02:59:12 IST on 17 December. The published dist tree is `c162dc8e469ea1a33892927031b582da64f74d62`. Syntax checks and all 252 local Node tests passed. No release or tag was created. The latest GitHub Release at verification was [v1.2.0](https://github.com/abhranilp1998/Planetory/releases/tag/v1.2.0).

The [public site](https://abhranilp1998.github.io/Planetory/) matched the checkout on all 248 code and revision requests. A full comparison found 1,062 site files and 1,183 matching responses including revision URLs and the root page, totaling 55,438,007 decoded bytes with zero failures. This total includes repeated resources under different URLs. It is not an initial page transfer measurement.

### Public rendering and interaction

The [model review](model-quality.md) explains what constitutes a route, model, projection and illustration. The public tests used the deployed modules via the site’s own import maps. Network isolation allowed same-origin assets while excluding external providers. Browser failures were injected only in the test context. All touch sizes represent emulation.

| Browser test | Evidence on Pages |
|---|---|
| quality.mjs | All 292 routes on Chrome with Metal and with WebGL disabled. Each route supplied three captures per configuration. Turn checks applied to 278 routes. |
| rock-quality.mjs and rock-touch.mjs | All 488 published render rows matched the [local CSV](rock-quality.csv) byte for byte. Three emulated viewports covered the expanded belt inspector, geometry toggle, gestures and reset, along with all six dedicated asteroids and both Martian moons. Gaspra initially missed the moving buffer during local testing. Passing gesture state explicitly fixed the failure. |
| stellar-quality.mjs | Chrome WebGL and software each captured 258 disk and center samples across 123 stars and six component materials. The pulsar beam check used the rendered canvas and a drag. |
| planet-quality.mjs | [Mars on a narrow screen](evidence/models/mars-pages.png). Both screens recovered a deliberately failed slope request using Retry HD. Registration, seam, relief response and software comparisons passed. |
| moon-touch.mjs and moon-loading.mjs | All twelve mapped moons passed 2.50× pinch, drag and reset. The central crop returned to its initial green values within the displayed 0.01 precision. [Mimas after a gesture](evidence/models/mimas-pages.png). Chrome, Firefox and WebKit visited Titan in both viewers. Each visit requested the preview and detail once and opened the haze source. |
| ground-quality.mjs | [Lettering on the public site](evidence/models/planetarium-pages.png) and paving, source colors, walking, rooftop return and reset passed in Chrome without WebGL at 390 × 844 and 1280 × 800. The desktop path recovered from an interrupted local vector tile. |
| orbit-focus.mjs and meteors.mjs | Chrome, Firefox and WebKit exercised path approach, information, manual zoom and Sun handoff in both viewers, then each opened, rotated and reset the nine meteor simulations. |

The first public and local sweeps caught different stages of progressive drawing on some indexes and orbit scenes. Checking a primary texture alone missed these secondary loads. The follow-up test watches actual volume preview returns, cluster readiness and visible loading markers before capturing. It does not prefetch or replace an object. See the [view register](model-quality.csv) for measurements. Contact sheets aid visual review and cannot prove the absence of defects at every possible angle or zoom. Two archive meshes retain open edges. Physical-device behavior, smoothness on lower-end GPUs, externally hosted map coverage and unobserved surfaces remain outside these checks.

### Secondary loading observations

Of 876 luminance hash comparisons per renderer configuration in the second complete sweep, Chrome matched 873 with WebGL and 874 with WebGL disabled. Every discrepancy was in a chart. The Universe, Star chart and Night sky entries were caught at different stages of cluster or constellation loading. All five affected or neighboring charts in the focused check (Universe, Galaxies, Clusters, Star chart and Night sky) matched on all three frames in both configurations after waiting for their secondary data. The Moons index difference exposed [LOAD-04](moon-coverage.md#load-04--p1--enlarged-moons-index).

During a separate focused repeat, one response for the explore.css revision returned HTTP 503. This was not seen in the byte comparison. The fixture now fails on same-origin HTTP errors or failed requests even if the canvases draw. Fresh public Chrome WebGL and software sessions then passed the seven-route subset with the stylesheet. The cause of the isolated response is unknown.

## Orbit navigation and system models

[Application commit a7e3b64](https://github.com/abhranilp1998/Planetory/commit/a7e3b64eb77dcdbe5406ee99c120ccadbe7deec4) passed [Publish Orbital Atlas](https://github.com/abhranilp1998/Planetory/actions/runs/49902501877). Pages deployment 8613126298 reported success at 20:55:23 UTC on 16 December 2026, 02:25:23 IST on 17 December. The dist tree is `e0dafa5910eba618a75e51ea50a524d330447615`. All 240 local Node tests and the site syntax checks passed. The generated object register contains 880 rows. None of the component markers added a catalog object.

The [public site](https://abhranilp1998.github.io/Planetory/) served matching bytes for 248 top-level and revision requests. A separate full run of `node scripts/verify-pages.mjs` compared all 1,061 files, the root page and revision URLs. All 1,182 comparisons passed, totaling 54,054,942 decompressed bytes including duplicates. No cache-busting query was added. This is evidence for the responding edge at test time. A long-lived browser or other edge can have an older copy.

### Public browser checks

Run the linked tests in tests/rendering with PAGES=1. These runs use the Pages URL. The test harness allows atlas assets and blocks unrelated origins, including external telemetry. They provide no evidence that live observatories or external papers were reachable.

| Check | Interaction and result |
| --- | --- |
| [Path focus and flight](../../tests/rendering/orbit-focus.mjs) | Chrome, WebKit and Firefox tracked Neptune in [Explorer](https://abhranilp1998.github.io/Planetory/#/system/sol) and Uranus in [Deep Sky](https://abhranilp1998.github.io/Planetory/cosmos.html#sol) at a fixed epoch. Both passed wheel zoom, manual enlargement and reversal, return, the correct info dialog and the Sun flight. |
| [Titan](titan-pages.csv) | Six clean visits across both viewers and three browsers. Both files returned HTTP 200 once each per visit. The marker was opaque and the rendered haze passed the patch test. [Forced outages](loading-resilience.md) were local only. The historic incident has no request trace. |
| [Exoplanets](exoplanets.md) | Chrome, WebKit and Firefox each opened 74 profiles, checked the displayed errors and source links, tested Compare for 18 modeled orbits and opened Kepler-32 c in Explorer. [Kepler-186 f on Pages](evidence/kepler-186-f-public.png) shows the model and archive side by side. |
| [Stellar companions](stellar.md) | Three engines exercised the 16 historical projections, common angular scale and excluded Arcturus. The tests checked both disks of Capella, Menkalinan and Castor at 320 and 1280 px, including Capella rotation and reset on desktop, with and without WebGL. WebKit's unavailable context was simulated. |
| [Digital scale](lens-travel.csv) | In Chrome all eight higher-magnification targets passed the scale, route, visual difference and reset checks. Local runs also covered WebKit and Firefox. Values are mean absolute differences across an RGBA crop with reduced motion and a fixed test date. |
| [Approach controls](../../tests/rendering/approach.mjs) | Seven Chrome, WebKit and Firefox configurations across 320–1366 CSS pixels verified that Earth still requires an explicit atmosphere choice. The Sun and Earth controls continued beyond their previous guide limits. Chrome also passed the [reading panel checks](../../tests/rendering/panels-scroll.mjs), including Contents, Quick Jump and Atmosphere. |
| [Touch journeys](../../tests/rendering/orbit-touch.mjs) | In Chrome on emulated 360 × 740, 820 × 1180 and 1024 × 768 screens, the Earth pinch enlarged the disk by 3.66–3.67× in both views. Dismiss and reopen, Fly closer, Moon details and return all passed. |
| [Kepler-32](../../tests/rendering/exoplanet-scroll.mjs) | At 390 × 844 in Chrome, d's label cleared Pole view. A 3.90× Explorer pinch and 3.94× Deep Sky pinch stayed on the projected orbit. Both viewers opened and dismissed the records, then sustained wheel input arrived at c. |

The [local report](orbit-focus.md) explains the guide stops, numerical bounds, remaining softness and Firefox frame variation. Touch input came from the browser protocol. Physical phones, tablets and trackpads remain untested. GitHub Release v1.2.0 was still the latest release. This publication did not create a release or a tag.

## Scrolling and camera response

The [scrolling review](scrolling.md) records the local timing method, browser matrix, eight issues and remaining limits. The [69 image comparisons](scroll-levels.csv) check the rendered view on zoom and return. Timing and event handling were tested separately with motion enabled.

### Deep Sky follow-up

[6838cd2](https://github.com/abhranilp1998/Planetory/commit/6838cd2ae76a955084153f379391ba2f9b58cd2e) passed [Actions](https://github.com/abhranilp1998/Planetory/actions/runs/49896123948) and Pages deployment 8612374100. Remote main matched. All 242 code requests matched again. The published source tree under `dist/` was `2bbecf75020cef6c34b1ac3dd7197b595f514afd`. The separate GitHub Release remained v1.2.0.

- All 223 unit tests passed. The additional high-refresh test counts calls to the scene renderer on a simulated clock. The local three-engine runs repeated the 69 zoom comparisons and exercised the Deep Sky interaction suite with and without WebGL.
- The public Deep Sky interaction suite passed with normal and reduced motion. In the normal-motion Venus sample, WebKit showed nine changes over 163 ms, Chrome nine over 197 ms and Firefox five over 199 ms. Worst pointer drift was 0.12 CSS px. The observed number of frames varied under load.
- A separate Firefox run with no other browser suites still showed five distinct Venus steps over 188 ms and 0.13 px maximum drift. With the same 360-event protocol per view described below, 360 Earth samples and 357 Venus samples changed projected width. Both returned to 1×. Median callback intervals were 16.68 ms for both. The 95th percentiles were 18.44 ms for Earth and 33.38 ms for Venus. Thirteen Venus intervals exceeded 34 ms, with a maximum of 35.38 ms. This warrants further Firefox GPU profiling. The trace alone cannot assign the delay to a shader, browser scheduling or presentation.
- The public close-up suite passed seven configurations from 320 to 1366 CSS px across Chrome, Firefox and WebKit. It exercised 12× Earth, a two-finger gesture in emulated mobile Chrome, drag to change the landing point, optional atmospheric entry, 16× Sun, the solar layer controls and reset. The text-region brightness checks agreed with the local captures. The deliberate tile failure and retry ran locally only.

### First public scrolling build

[c9cd25d](https://github.com/abhranilp1998/Planetory/commit/c9cd25d9ff4e535e3455e2399b63ad62a201c7b5) passed [Actions](https://github.com/abhranilp1998/Planetory/actions/runs/49893734958) and Pages deployment 8612072855. All 242 public code checks matched the checkout, including versioned URLs and the root document. The command was `node scripts/verify-pages.mjs --code`. The unchanged texture and mesh archive was outside this comparison.

- Chrome, Firefox and WebKit passed the public Explorer, Deep Sky, scrolling panel and flight suites. Explorer ran with and without WebGL. WebKit fallback simulated a failed WebGL context. The live Earth wheel step settled in 149, 163 and 150 ms with WebGL respectively. Each returned to the same starting view. All three engines passed the reduced-motion checks.
- The live Chrome image comparison repeated all 23 cases. Maximum mean absolute RGB change on return was 0.51 of 255 in the Solar System. The 69-row CSV records the original local run.
- A separate Chrome session retained normal caching. Each of the four app documents loaded one copy of each shared scrolling module. On the second Earth visit the three shared modules reported zero transferred bytes. Scrolling worked on first and repeated visits to Earth, an expanded Contents chapter, the Deep Sky scale bar, the atmospheric reading area and the standalone image credits. The latter is script-free and uses native scrolling.
- The first cache probe tried to scroll a collapsed Contents page whose height equaled the viewport and a scale bar already at its right edge. The repeat measured the available range. Expanding the chapter made a 740 px document 1190 px tall. At 620 px wide the restored scale bar moved from 50 px back to zero. At 530 px that row is intentionally hidden.
- With a 1280 × 760 viewport, Chrome accepted 360 scripted wheel events per view on Earth and Venus. Each run used twelve alternating 30-frame bursts of 7 px separated by 270 ms. Both ended at 1× and kept the route. The 95th percentile interval between animation callbacks was 16.7 ms. GPU presentation and physical input latency were outside this measurement.

## Product assessment

The atlas has strong Earth imagery and an unusually broad archive of small-body models. It still falls short of consistent scientific and visual quality at close range. A visitor can navigate to hundreds of objects yet see essentially the same surface treatment across a class. The strongest scientific work is often in Sources, several actions away from the model. The distinction between measured size and invented surface detail needs to survive every entry point. Initial route tests also let obstructed controls pass. The [issue register](README.md) records the fixes and outstanding risks.

| Journey | Health after changes | Evidence and remaining work |
|---|---|---|
| 1. Open Earth | Usable on tested browsers | [Published homepage](evidence/after-chrome-01-earth.jpg). Atmosphere and Moon remain optional. In 1280 × 720 the text column has little spare room. Recheck with larger default fonts |
| 2. Find an object | Improved | TRAPPIST-1 system [before](evidence/before-chrome-03-search.jpg) and [after](evidence/after-chrome-03-search.jpg). HIP 32349 [before](evidence/before-chrome-05-hip.jpg) and [after](evidence/after-chrome-05-hip.jpg). Both moved from zero to one match on all three browsers. M87 and M87* now open distinct records |
| 3. Browse from a phone | Improved | [Old Contents](evidence/before-chrome-06-contents.jpg) and [new Contents](evidence/after-chrome-06-contents.jpg). All four chapters visible at 360 × 740, single-tap expansion. No physical touch or screen reader acceptance |
| 4. Move between scales | Usable on tested paths | Clicked Universe → Local Group or Galaxies → Milky Way → star systems → Solar System → Sun. Back to the Solar System → Earth → Moon → Earth, then outward to Universe. Short screens use collection navigation. These are separate projections, with explicit scale jumps |
| 5. Inspect and rotate | Mixed | [Saturn home](evidence/chrome-gl-saturn-home.png) and [tilted](evidence/chrome-gl-saturn-tilted.png). The planet, rings and satellite plane turn together. All 15 satellite markers moved and returned within 2 CSS pixels of their starting positions at a fixed time. No physical claim about compressed spacing |
| 6. Read and compare | Mixed | [Rapid selection failure](evidence/rapid-before.png) and [settled Mahasim after the fix](evidence/after-mahasim.png). Different instants, not a matched pixel pair. The new route assertion checks the actual body target. Catalog measurements, diagrams and simulated surfaces still need ongoing review |
| 7. Enter the atmosphere and land | Recovered | Each of seven stops visited in both directions, including a visible street canvas. First live Firefox run failed before thermosphere. A delayed import reproduced the lost click. Restart, failed startup and a new full journey passed on Pages. External city tiles, real GPS and panoramas not independently verified |
| 8. Inspect distant scenes | Mixed | [Sagittarius A* before](evidence/before-sgr-a.png) and [after](evidence/after-sgr-a.png) at 320 × 640. Confirmed the description in Info. The rendered shadow and illustrative disk are distinct from the EHT observation. Galaxy depth remains substantially inferred |

## Evidence and reproducibility

Use the [inventory legend](inventory.md) and the linked CSV snapshots. The evidence spans staged builds, with renderer, route and publication checks kept separate. No reused historical test-results folder. Node 26 ran locally, Node 24 ran in Actions. Baseline had 168 Node tests. The final application passed 181 with zero skipped. The three main browsers were Chrome 159 on ANGLE Metal reporting Apple M4, Firefox 162 reporting ANGLE Metal and WebKit 27.2 reporting Apple GPU. The isolated pixel pass also used Chromium 160 with SwiftShader. Renderer strings may be masked. Chrome and Firefox ran with WebGL disabled as well. WebKit fallback intercepted context creation, leaving the OS compositor intact.

- **Routing**. The initial 292 Deep Sky and 326 Explorer sweeps passed their old bounds tests. Direct clicks then failed. Added 768 × 1024 and center-hit tests. Reran the unshortened suites with five viewports in each mode and engine. No remaining reported failures in the [sky](sky-checks.csv) or [Explorer](explorer-checks.csv) snapshots. Route checks use reduced motion and visit both local and profile presentations when available. This covers main actions, not every secondary control, screen reader gesture or browser zoom setting.
- **Model fidelity**. Compared software and WebGL versions of 220 globe, satellite and stellar records in multiple poses. The [per-object errors](browser-snapshot.csv) include sizable differences, especially for illustrated stars. On Chrome the Sargas pair reached 37.899 normalized RGB units. The tests screen for blank frames, missing movement and excessive divergence. They do not measure artistic quality or scientific fidelity. The 123 stellar previews were separately checked at 32, 66 and 128 CSS pixels, 1× and 2×.
- **Surface detail**. Compared 12 mapped moons at 768 × 432 with a projected radius of 1,620 px. Chrome Enceladus mean absolute green-channel difference between GPU and CPU fell from 9.88 to 0.11 on the 0–255 scale. Compare the same software crop [before](evidence/before-enceladus.png) and [after](evidence/after-enceladus.png). This improves sampling, without creating new observations. Miranda and Triton have genuine unmapped areas.
- **Depth**. Fixed-time Jupiter conjunction reproduced a foreground Europa and a Callisto selection in Explorer. Corrected painting, click and wheel targeting share depth order. Rechecked the overlap against reference pixels with a mouse and emulated tap in all three browsers. Orbit math tests include ring intersections, poles, phase, camera reversal and orientation. Eclipses and ring opacity are simplified.
- **Secondary surfaces**. Exercised 480 belt dialogs in each of three configurations. The isolated suite also checked brightness and motion of 480 belt samples plus nine showers. Local section tests covered Contents, Quick jump, mapped polar views, atmospheric layers, four Kolkata stops and libraries at 1366, 390 and 844 CSS pixels wide. Other suites exercised lens shadows, all seven event views, archive zoom and return, asteroid lighting, simulated two-finger pinch and optional descent. Interrupted Earth, Pallas and Miranda assets, late Tycho recovery, Quick jump retry and simulated 2,048-pixel texture limits were tested separately.
- **Code and delivery**. Static native modules, shared catalog, two viewer controllers, separate flight controller and no production npm runtime. All 104 top-level JS files had at least one textual reference outside import maps. This is only a screening check. No bulk asset deletion. The browser-test lockfile returned zero findings from npm audit. Request routing blocked external providers for synthetic location tests. Checked the content policy, no-referrer policy and explicit third-party handoffs. No feedback sent. No security certification or exhaustive asset licensing review.
- **Maintainability**. Long viewer controllers, repeated CSS breakpoints and manual legacy revision strings remain. The independent browser suite includes the new regressions. Actions checks syntax and Node tests on main before deploying dist. Running the full browser matrix inside Actions would require a separate environment and runtime budget.

## Performance samples

Single-run Chrome Resource Timing at 1280 × 720, from navigation to a visible action and a successfully opened dialog. Bytes include same-origin subresources recorded by the test. They exclude the top-level document and do not measure total wire traffic. Save Data was emulated. The loopback origin sends uncompressed files with a test cache policy. The live origin compresses assets. Local and public timings are not directly comparable.

| Origin and mode | Cold subresource bytes | Cold action / dialog ms | Warm bytes | Warm action / dialog ms |
|---|---:|---:|---:|---:|
| Loopback GL, 80 ms, 500,000 B/s | 1,991,658 | 2,657 / 2,765 | 0 | 72 / 127 |
| Same, Save Data | 1,407,876 | 2,639 / 2,675 | 0 | 68 / 134 |
| Pages GL | 1,383,963 | 175 / 292 | 0 | 62 / 99 |
| Pages GL, Save Data | 800,181 | 235 / 333 | 0 | 73 / 147 |
| Pages fallback | 1,383,963 | 201 / 308 | 0 | 58 / 111 |
| Pages fallback, Save Data | 800,181 | 157 / 209 | 0 | 54 / 125 |

Both renderers kept the globe lit. Omitting two optional layers saved 583,782 resource bytes. This did not consistently speed up first interaction. Cold GL shifts without recent input summed to 0.039 in this sample. A separate public walkthrough saw cold visible-action times of 1,173, 1,167 and 413 ms across Chrome, Firefox and WebKit. No percentile or real-world speed claim is justified. The site ships about 52 MB uncompressed overall, including 288 Blue Marble files totaling 16,438,834 bytes, loaded by area at close range.

During an eight-second Earth drag, both Chrome paths reported 60.0 atlas draws/s, no gaps over 50 ms and longest gap 16.8 ms. Adaptive backing stores were 1277 × 484 and 1269 × 481. Other workloads were active. The loop measures draws, not monitor refresh or GPU present time. A separate sequence in the same browser exercised Jupiter, Saturn, Moon and Earth with rotation, rapid wheel changes and reset, 50 rounds per renderer. The GL sequence took 53.6 s and fallback 136.2 s. After forced garbage collection, used JS heap moved from 5.62 to 6.24 MiB and 6.38 to 6.22 MiB respectively. Both ended at 772 DOM nodes and 136 listeners. This does not establish stable GPU memory or hour-long thermal behavior.

## Publication

| Commit | Pages job | Scope |
|---|---|---|
| 2088113 | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49862841919) | Baseline and static audit |
| a8cec69 | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49863073574) | Science and observation age |
| ca6bc5f | [Cancelled](https://github.com/abhranilp1998/Planetory/actions/runs/49863138191) | GPU changes included in the next successful build |
| e0e734a | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49863198719) | Depth and camera |
| dc3478a | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49863928641) | Lunar and stellar rendering |
| 6361465 | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49864257971) | Contents and navigation |
| d89ccff | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49864665596) | Location, credits and feedback |
| bb195b7 | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49868359043) | Loading, hit areas and selection |
| b7a7b33 | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49869309781) | Interrupted flight startup |
| a71385d | [Succeeded](https://github.com/abhranilp1998/Planetory/actions/runs/49870039119) | Audit evidence only, same app tree |

At bb195b7 all 1,052 published files plus the homepage alias and versioned code URLs matched in 1,163 GET comparisons. Reopened the public URL on all three engines. Checked the two search examples, Contents, profile sources, scene controls, location error handling, flight selection, overlap, orbit drag, GPU limits, stellar previews, moon close-ups, event archives and eight belt inspectors in each engine. The first Firefox flight attempt failed as detailed above.

The only subsequent app changes were atmosphere.html, atmosphere.css and atmosphere.js. At b7a7b33 all 229 top-level and versioned code checks matched. All three browsers passed the published failed-import restart, full journey, simulated GPU limit and synthetic location tests. The three Chrome approach cases also passed again. On 16 December 2026 at 18:16 UTC the public Chrome view returned HTTP 200 for the [NOAA feed](https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json) and showed 387.8 km/s measured at 18:12 UTC as Live. This is a dated sample. Also opened the compact black hole information dialog and moved the expansion model slider by keyboard from a displayed factor of 1.000 to 1.010.

The tested dist Git tree is `fa81cfaa392e7b4f1b8301f536384818b10693d6`. Pages is independent of GitHub Releases. The existing latest release is v1.2.0. No new tag or release was requested.

## Repeat the checks

From the repository root with browser dependencies installed as in the [project guide](../../README.md), choose a fresh results folder for each revision.

```sh
node --test tests/*.test.mjs
node scripts/verify-pages.mjs
cd tests/rendering
export RESULTS="$(mktemp -d)"
for suite in run compare catalog layouts belt; do
  node "$suite.mjs" chrome webkit firefox || exit 1
done
node ../../scripts/atlas-evidence.mjs "$RESULTS" "$(git rev-parse --short HEAD)" > "$RESULTS/coverage.csv"
CYCLES=50 node session.mjs
for suite in journey flight-start quick-jump profiles location conjunction orbit-drag texture-limits stellar-previews moon-detail approach remnants; do
  PAGES=1 node "$suite.mjs" chrome webkit firefox || exit 1
done
PAGES=1 node loading.mjs
```

The session script uses Chrome diagnostics. Use isolated temporary copies for machines where Documents access is restricted. Synthetic browser profiles do not simulate a real iPhone, Android GPU, assistive technology, throttling or weak mobile reception.

## 17 December 2026 IST · P1 follow-up

[295d1e3](https://github.com/abhranilp1998/Planetory/commit/295d1e32e41ca40c65aff090e420302d3c1c47c5) passed 188 Node tests in an isolated index checkout. [Actions and Pages](https://github.com/abhranilp1998/Planetory/actions/runs/49876642592) succeeded. All 231 root, code and revision requests matched the deployed artifact. In Chrome, Firefox and WebKit, local and public runs checked all 74 phone-size exoplanet summaries, source links, fit errors and dialog overflow. They exercised both companion disks and their framing at 1280 × 800 and 390 × 844 with and without WebGL. The desktop checks included drag and reset before selection. Quick Jump passed locally on the three engines and on Pages in Chrome. Physical touch and independent verification of every paper remain open. See [stellar evidence](stellar.md) and [exoplanet evidence](exoplanets.md).

The subsequent [asteroid review](asteroids.md) passed 190 Node tests in its own checkout. The local browser runs checked all 72 affected inspectors across three engines, plus model checks on 32, 181, 241, 346, 358, 366, 397 and 429. Some objects have both provenance and period flags.

[18b4276](https://github.com/abhranilp1998/Planetory/commit/18b4276270a7963a305e30adf768a0fb6a0e3923) published via [Actions and Pages](https://github.com/abhranilp1998/Planetory/actions/runs/49877142313). The 233 code and root requests matched. Public inspector text, source URLs and overflow passed for the 72 affected bodies in Chrome, WebKit and Firefox. Additional public checks exercised playback, expansion, lighting and geometry controls at desktop, simulated phone and short landscape sizes.

The [P1 preflight snapshot](p1-preflight.csv) records a local integration candidate with 781 distinct route or encounter rows. It predates the final chart palette, galaxy refinements, Sources ordering and stellar shader follow-up. The 78 JSON artifacts cover 292 Deep Sky destinations and 326 Explorer routes across five viewports and three browsers with and without WebGL, 489 isolated encounters per browser and mode, and renderer checks including SwiftShader. The [legend](inventory.md) applies. No layout or batch failures were recorded. This is a navigation baseline, not a final deployment sweep. Targeted checks cover the subsequent changes.

The galaxy checkout passed 206 offline tests. [All 15 model orientations and the galaxy controls](galaxies.md) were checked in three browsers. Each engine also completed the universe, Earth, Moon and atmospheric round trip.

[f297321](https://github.com/abhranilp1998/Planetory/commit/f297321019ac2f86620bd9f1f100e4ff306ce436) passed [Actions and Pages](https://github.com/abhranilp1998/Planetory/actions/runs/49877937940). All 235 root and code requests matched. The actual Pages site passed the three-engine galaxy renderer and interaction checks, including 45 pointer drags, resets and Sources tabs across the 15 destinations.

[68332b7](https://github.com/abhranilp1998/Planetory/commit/68332b7b027799ffe064b9af5dcb50fc110ddd6d) passed 207 Node tests and [Actions and Pages](https://github.com/abhranilp1998/Planetory/actions/runs/49878754654). All 235 code requests matched. The [public stellar snapshot](p1-stars-live.csv) records 123 objects at two poses on Chrome, Firefox, WebKit and SwiftShader in WebGL and fallback configurations. The checks drew the published modules in an offscreen test canvas on the public Deep Sky page. The Alpha Centauri UI checks additionally sampled the displayed scene and exercised companion selection, reset and rotation. [Renderer measurements and performance tradeoffs](stellar.md) include an intermediate regression and its correction.

The subsequent [Hipparcos review](stellar.md) passed 209 offline tests and syntax checks for every top-level JavaScript file. Three engines opened all 101 star dialogs at 320 × 640, checked ESA links and reviewed the 17 model-scope notices. They opened the 74 planet profiles at 360 × 740 with the revised illustration and thermal headings. The four individual multiple-system profiles were checked again after a wording change to Mizar. All phone and tablet sizes in this review were simulated. The connected Android handset was asleep and no physical phone session was run.

To verify the publication, use the [main Pages workflow](https://github.com/abhranilp1998/Planetory/actions/workflows/pages.yml) for the targeted commit and run the following on its checkout. Publication and a GitHub Release are separate actions.

```sh
node scripts/verify-pages.mjs
cd tests/rendering
export PAGES=1
node hipparcos.mjs chrome firefox webkit
node planet-studies.mjs chrome firefox webkit
node profiles.mjs chrome firefox webkit
node journey.mjs chrome firefox webkit
```

### Public acceptance of the catalog build

[73b7664](https://github.com/abhranilp1998/Planetory/commit/73b766483572703e3def44dacc726530132a8a93) passed [Actions and Pages](https://github.com/abhranilp1998/Planetory/actions/runs/49879899511). The remote Git tree matched the local tree. The deployment record identified the same SHA. The published `dist/` tree is `70defcf5435589b558fdc3cb5fd744c58a876c25`. All 1,171 normal GET requests matched the expected bytes for 1,056 files, the root and versioned URLs. This samples a single network location. It cannot rule out stale third-party caches.

| Public check | Result and scope |
|---|---|
| Star info | 101 HIP entries opened in each of Chrome, Firefox and WebKit at 320 × 640. The 17 two-component notices, per-star links and overview width passed. Direct ESA service checks were separate. |
| Planet info | 74 dialogs per engine at 360 × 740. Checked the summaries, displayed radius errors, citations and overflow. |
| Navigation | Quick Jump, the Universe–Solar System–Sun–Earth–Moon trip, reverse path, all seven descent stops and return passed in each engine. |
| Alpha Centauri | Both components remained in frame at 390 × 844 and 1280 × 800 on all three engines in WebGL and fallback modes. The tests activated the companion, and checked drag and reset on desktop. |
| Cold and warm Earth | Chrome 159, 1280 × 720. In a single WebGL sample with normal data settings, the secondary dialog opened after 394 ms cold and 125 ms warm. Subresource transfers totaled 1,400,508 bytes cold and zero warm. Simulated data saving reduced the cold total to 816,726 bytes. The software fallback cold dialog took 975 ms at normal settings and 1,810 ms in the simulated data-saving run. Network conditions varied. Transfer sizes exclude the HTML document. These are individual runs, unsuitable as population estimates. |
| Orbital controls | Local three-engine tests dragged and reset Earth, Mars, Jupiter, Saturn, Uranus and Neptune in WebGL and fallback modes. Each measured pixel changes, attached satellite motion and return to within two CSS pixels of the starting position. |
| Failure handling | Isolated browser contexts on the same application files exercised interrupted atmosphere startup, restart, texture rejection, the 2048-pixel GPU limit and model retries. Tycho preview and automatic recovery were exercised separately. |

GitHub Release remained v1.2.0. No tag or Release was created. The [register](register.csv) keeps uncertainty and unsupported conclusions visible even where the UI passed these checks.

## Black holes, showers and outer moons

Review on 17 December 2026 IST started from clean main at [c9c2c79](https://github.com/abhranilp1998/Planetory/commit/c9c2c79). The public Earth, calendar, Geminids, both black holes and both partial moons were captured before editing. The original launch returned the same bytes for the root, code files and versioned requests as this checkout.

| Candidate | Local checks | GitHub Pages |
|---|---|---|
| [7c9b3b6](https://github.com/abhranilp1998/Planetory/commit/7c9b3b6) | 213 Node tests. [BH-01 and BH-02](black-holes.md). Native and software WebGL compared with CPU at three poses per source. Maximum mean absolute difference under 0.09 levels per channel. [Crops](evidence/p1-lenses.png) | [Workflow](https://github.com/abhranilp1998/Planetory/actions/runs/49884696965) succeeded. All 237 code requests matched. Both Disk angle actions, EHT images, zoom and return passed on Chrome, Firefox and WebKit after repeating timed-out page loads |
| [ba7383f](https://github.com/abhranilp1998/Planetory/commit/ba7383f) | 217 Node tests. [MET-01 to MET-03](meteors.md). Three-engine calendar, optional guide failure and retry, direct trail click or tap, keyboard log and inspector. [Screenshots](evidence/p1-showers.png) | [Workflow](https://github.com/abhranilp1998/Planetory/actions/runs/49885606824) succeeded. All 237 code requests matched. Each engine passed all nine paused shower visits, rotation and reset. Fixed-date checks returned from the calendar through the shower to Earth |
| [f85d5fc](https://github.com/abhranilp1998/Planetory/commit/f85d5fc) | 219 Node tests. [LUN-01 to LUN-03](moon-coverage.md). [Polar areas](evidence/p1-moons.png) and [highlight retention](evidence/p1-triton.png) | [Workflow](https://github.com/abhranilp1998/Planetory/actions/runs/49886508444) succeeded. All 237 code requests matched. The published preview and full maps passed in all three engines, both default rendering and no WebGL |

### Evidence boundaries

- Chrome 159 reported Apple M4 Metal, WebKit 27.2 reported Apple GPU, Firefox 162 reported ANGLE and Chromium 160 ran SwiftShader. Fallback checks disabled WebGL or returned a null context on WebKit. Simulated touch and viewport dimensions include 320 × 568, 320 × 640, 360 × 740, 390 × 844, 768 × 1024, 1366 × 850 and 1920 × 1080 across different fixtures. No physical mobile device, thermal or battery testing.
- The final local catalog comparison sampled 220 bodies and stellar records in each of four engines with both paths. [Moon pixel measurements](moon-pixels.csv) extract the 12 dedicated moon models from the engine metrics files. Pose is the sample index in [the fixture](../../tests/rendering/sample.mjs). Mean absolute premultiplied RGB and alpha differences use nominal disk area. The last two columns are the brightness metrics for each path. Independent close-ups tested 72 crops at 768 × 432. The local interrupted-download cases included Miranda, Earth, Pallas and Tycho on the first moon candidate, before the Triton gain change.
- The final three-engine local journey covered both directions between the Universe, Sun and Moon, all seven Earth flight stops and return. Chrome with simulated 80 ms latency and 500,000 bytes/s throughput opened the Earth dialog in 2,853 ms cold and 95 ms warm on the WebGL path in one local run. Resource transfers excluding the document were 2,044,970 and zero bytes respectively. Simulated data saving suppressed two overlays on the cold load. These are individual measurements on a local server.
- All 45 distinct model, coverage, shower, parent, lens and license URLs sampled from the catalog returned HTTP 200. This checks reachability on this connection. The findings linked above distinguish the scientific products from the presentation and identify provenance limits.
- Local frame check during an eight-second continuous drag on each black hole, Miranda, Triton and the Geminids reported 59.8–60.0 draws/s across ten Chrome runs at 1280 × 720, with and without WebGL. The longest observed gap was 33.4 ms. Other jobs were running. The counter measures application draws and says little about refresh, low-end phones or sustained load.

### Public checks and loading

At `f85d5fc`, the full Pages comparison covered 1,056 files totaling 52,261,639 bytes. All 1,171 requests including versioned URLs matched, covering 53,937,059 decoded bytes with repeated files counted. The verified Git tree for `dist/` is `074473ee785cf26263ef67093ce7d43b58bb387b`. The follow-up audit and test changes leave the app tree unchanged. This is evidence for the responding edge only.

**QA-02.** The first public Chrome run compared a Triton preview with the detailed texture on return from Full image. The mean channel difference of 2.126 exceeded the limit of 2. The [journey](../../tests/rendering/model-journey.mjs) now waits for the viewer’s map request and decode before the first capture. No comparison limit changed. In the rerun, all 24 public visits to Sagittarius A*, M87*, Miranda and Triton across three engines and both rendering paths passed drag, zoom, reset, Disk angle or Mapped side, Full image, Escape, Sources and credits. Each reset and image return differed by 0.00 levels at two-decimal precision with reduced motion.

The [close-up check](../../tests/rendering/moon-detail.mjs) now rejects a missing detailed map even if the preview produces similar pixels on both paths. All 72 local and 72 public crops passed after this change. The largest mean absolute green-channel difference between paths was 0.42 levels out of 255 on Mimas. This comparison tests rendering consistency at one crop per moon. Archive coverage and interpretation are documented [separately](moon-coverage.md).

**LOAD-02.** During the public sweeps, a WebKit wait expired and a subsequent Chrome run at 360 × 740 showed [Titan unavailable](evidence/p1-titan-unavailable.png) after 20 seconds. The first sweep overlapped the asset comparison. No trace identified the cause of the initial loss. In a repeat, [Sources](../../tests/rendering/moon-sources.mjs) passed all 72 checks of notes, links and panel width across Explorer and Deep Sky without a retry. The rapid route changes still logged canceled image requests on Chrome and Firefox. The test routes requests through Playwright, which affects normal caching. A successful Sources check alone cannot establish that the full map loaded.

An isolated public Chrome visit loaded both Titan images with HTTP 200. Blocking both initial requests in a separate browser session triggered Retry. Tapping it fetched both maps with fresh URLs, restored the [selectable model](evidence/p1-titan-retry.png) and exposed the haze explanation. The local suite repeats the two failures and recovery on all three engines. This verifies recovery, while the original transient failure remains open. No server fault or correlation with normal visitor traffic has been established.

### Reproduction

Run the Node tests and regenerate the audit from the repository root. Use the following commands from tests/rendering after installing the locked dependencies. Prefix individual UI checks with `PAGES=1` for production. Keep the full catalog, failure injection and throttled-network tests local. Use a separate empty RESULTS directory for each host.

```sh
export RESULTS="$(mktemp -d)"
REQUIRE_GPU=1 node lenses.mjs chrome webkit firefox swiftshader
SOFTWARE=1 node lenses.mjs chrome webkit firefox
node meteors.mjs chrome webkit firefox
node shower-journey.mjs chrome webkit firefox
node moon-sources.mjs chrome webkit firefox
node moon-coverage.mjs chrome webkit firefox
node moon-detail.mjs chrome webkit firefox
node model-journey.mjs chrome webkit firefox
node run.mjs chrome webkit firefox swiftshader
node compare.mjs chrome webkit firefox swiftshader
node recovery.mjs chrome webkit firefox
node journey.mjs chrome webkit firefox
node loading.mjs
```
