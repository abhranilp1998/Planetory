# Motion and model review · 18 December 2026

[Issue register](README.md#priorities-and-progress) · [Model captures](model-quality.csv) · [Exoplanets](world-detail.md) · [Galaxies](volume-performance.md) · [Rock geometry and periods](rock-followup.md)

The baseline is [v1.3.0](https://github.com/abhranilp1998/Planetory/commit/5de4b6fc97410e9542636e5078cfac4897c3ae18). Before editing, the public site matched all 250 checked entry, code and versioned URLs. Local measurements below use browser automation on macOS.

## SCROLL-15 · Fine zoom and direction changes

**P1, implemented and locally verified.** A wheel notch and a continuous series of small pixel deltas used to receive the same 140 ms ease. The camera consumed the result on a separate callback. Small reversals lagged behind the pointer, and part of the previous direction continued after release.

Explorer and Deep Sky now apply the accumulated fine distance before projecting that frame. Independent viewers draw on demand. Pixel events under 40 CSS px go directly to the next update. Line, page and larger pixel steps still ease. That threshold is an input heuristic. No device identification is attempted. The Deep Sky target now keeps fractional dimensions. Subpixel keyboard tails terminate at the intended pose. Explorer drops pending input on visibility changes and ignores a third contact while pinching.

The [fine input test](../../tests/rendering/fine-motion.mjs) first issues two browser wheel events. It then delivers 56 deterministic fractional events over 28 animation frames, reversing after 20 frames. It compares the width of the projected target against the accumulated logarithmic zoom. Tail distance is the change in that width over the next 300 ms. These are CSS pixel measurements of the projected hit region. They exclude display scan-out and human reaction time.

| Browser and route | Baseline peak error | Baseline tail | Revised peak error | Revised tail |
|---|---:|---:|---:|---:|
| Chrome Earth | 21.63 | 17.56 | <0.01 | 0 |
| Chrome Venus | 30.05 | 24.00 | <0.01 | 0 |
| WebKit Earth | 32.72 | 22.13 | <0.01 | 0 |
| WebKit Venus | 45.93 | 31.00 | <0.01 | 0 |
| Firefox Earth | 26.07 | 19.35 | <0.01 | 0 |
| Firefox Venus | 33.93 | 28.00 | <0.01 | 0 |

On the public baseline the first visible change occurred two or three callbacks later. All six missed the first reversed frame. Locally the first update and first reversal arrived on the next callback in all six cases and again with WebGL disabled. WebKit uses simulated context failure. One early candidate rounded Venus to integer dimensions and missed the error threshold. The final run includes fractional sizing.

A separate −120 px Explorer wheel test settled in 128–158 ms across the three engines with WebGL enabled and disabled. The Deep Sky notch moved in 5–10 visible steps with pointer drift ≤0.12 px. Tests covered resets, line and page units, zoom shortcuts, optional descent and forward and reverse transitions. The existing [orbit checks](orbit-focus.md) followed Neptune and Uranus paths to 9.9× and 14.0×, opened the expected information and flew to the Sun in both viewers. Digital enlargement still ends at the published precision bounds.

## SCROLL-16 · Hover and focus

**P1, implemented and locally verified.** Leaving a preview discarded the angle immediately. Catalog and chart models now retain independent phases, ease in over 140 ms and settle over 280 ms. Re-entry can reverse the return. Touch does not start an ongoing dock hover. Reduced motion holds the home pose.

An initial Chrome test found that Earth ended on different pixels after easing. A near-home globe occupied the same rounded cache key as the home view. Independent portraits now retain exact angles, with the existing rounded globe cache still used in the orbit renderer. Time-zero stellar portraits invalidate small residual angular differences too.

The [pointer test](../../tests/rendering/preview-motion.mjs) samples the Earth dock pixel hash and the Worlds chart pose used for travel. On the Chrome baseline only one dock image and two chart poses occurred on departure. After the change, the dock returned over 17, 28 and 17 distinct images in Chrome, WebKit and Firefox. The chart produced 17, 28 and 9 poses respectively. All six returned to the initial value exactly. All reduced-motion runs stayed at one value. The stellar portrait suite checked 369 canvases at each of DPR 1 and 2 in each engine. These are clipping and coverage checks. They cannot verify every hover transition.

## SCROLL-17 · Zoom controls

**P1, implemented and locally verified.** The meteor and rock inspectors and the panorama viewer used to jump on button and keyboard zoom. Each now feeds the logarithm of the requested factor into its existing wheel transition. The [flight checks](../../tests/rendering/scroll-flight.mjs) recorded 4–14 distinct sampled pixel rows during a button zoom, one with reduced motion, and exact restoration with the inverse key. A locally generated stripe pattern isolated the panorama projection from external photo availability. A held tile request did not block descent, return or leaving the surface.

## Isolated rotation and drag

The [timing record](motion-18.csv) reports actual scene draws during 1.55 s of automatic rotation after a 200 ms warm-up. Each route also had a separate pointer drag. The camera yaw had to change. The first pass covered nine destinations in four configurations. After [GAL-08](volume-performance.md#first-view-stalls--gal-08), the three affected galaxies were repeated in the same order. The six views outside the changed particle projection retain their first measurements. The longest recorded gap in those 36 selected samples was 29 ms. This measures JS scene draws. GPU completion and display refresh require separate instrumentation.

| Galaxy | Chrome Metal | Chrome without WebGL | Firefox | WebKit |
|---|---:|---:|---:|---:|
| Andromeda | 60 | 40.7 | 37.4 | 93.5 |
| Whirlpool | 60 | 43.7 | 40.2 | 100.1 |
| Centaurus A | 60 | 41.5 | 39.0 | 99.9 |

## Repeat navigation

The [Chrome session test](../../tests/rendering/session.mjs) dragged Earth for eight seconds, then repeated Jupiter → Saturn → Moon → Earth 12 times per renderer. Each stop included drag, wheel and recenter. Both runs overlapped the catalog capture. The browser exposed these measurements after requested garbage collection.

| Chrome configuration | Earth draws/s | Longest gap | Heap MiB, cycle 1 → 12 | DOM nodes | JS listeners |
|---|---:|---:|---:|---:|---:|
| Metal | 60.0 | 16.8 ms | 5.82 → 6.24 | 785 → 780 | 158 → 158 |
| WebGL disabled | 57.8 | 33.4 ms | 5.76 → 6.19 | 768 → 768 | 158 → 158 |

From cycle 8 to 12 the reported heap changed by +0.02 and −0.01 MiB respectively. The sample covers 48 transitions per configuration. GPU memory, uncollected idle sessions and multi-hour behavior remain unmeasured.

## Regression coverage and limits

* Chrome exercised 23 destinations with wheel-in and wheel-out screenshot comparisons, including both black holes, an exoplanet, a remnant, the sky charts and a cosmology diagram. The CPU Earth and Saturn views returned to a fresh high-detail projection with zero sampled drift in three browsers.
* The three engines exercised panel scrolling, horizontal rails, arrow keys, Quick Jump, credits, Contents and short landscape descriptions. The device tests used Chrome emulation. At 360 × 740, 820 × 1180 and 1024 × 768, both viewers passed pinch, hold, Moon information and return. Twelve outer moons passed 2.5× pinch, drag and reset. Five emulated rock layouts exercised relighting and reset.
* The [Titan recovery test](loading-resilience.md) passed four local network scenarios in each browser. The original public fault remains unexplained.
* Two runs each with Chrome Metal and WebGL disabled agreed on every sampled luminance hash. Of 292 destinations, 278 received rotation checks. Fourteen charts use a repeated middle capture. Compared with the prior register, 72 illustrated planets, 15 galaxies, 14 hosts, 14 system views and three charts changed. No thermal diagram changed. The [488 rock presentations](rock-quality.csv) overlap that inventory.
* A successful frame check cannot certify a detailed 3D reconstruction of an unobserved surface. [Missing moon coverage](moon-coverage.md), illustrative gas and terrain, stars represented by a combined disk and unresolved [asteroid periods](rock-followup.md) remain explicit limits. Extreme magnification still shows finite source resolution. Physical phone, tablet, precision trackpad and sustained high-refresh tests remain open.

## UX-09 · Orbit preview placement

**P1.** [Live screenshot at dcacbab](evidence/uranus-path-before.png) and [corrected placement](evidence/uranus-path-after.png). At 1280 × 760 the prior pointer-side rule placed the Uranus orbit card over Sun, Mercury, Venus, Mars and Jupiter hit regions and the Venus and Jupiter labels. The earlier action test passed because the two buttons remained clickable. It did not check the surrounding system.

On desktop, score the nearby positions when the orbit preview opens. Prefer a clear rectangle near the pointer with a five-pixel margin around foreground body targets, labels, summary and controls. A background star may still be behind the card. If all candidates overlap, use the least obstructed candidate. Retain the selected position until dismissal so that the actions remain reachable. Phone and long-press placement are unchanged.

The [orbit interaction test](../../tests/rendering/orbit-focus.mjs) now compares actual rendered rectangles before checking wheel travel, button zoom, information and Sun flight. At the fixed test epoch it expects clear foreground targets on the Neptune path in Explorer and Uranus in Deep Sky. This is a test of two observed layouts. Other epochs, conjunctions and viewport sizes can leave less space.

## Reproduce

Run the [existing suites](scrolling.md#reproduction-and-limits) plus the following from tests/rendering. Use PAGES=1 for the public build and BASELINE=1 only when collecting pre-change measurements on the fine and preview tests. Run the timing test by itself.

```sh
node fine-motion.mjs chrome webkit firefox
CPU=1 node fine-motion.mjs chrome webkit firefox
node preview-motion.mjs chrome webkit firefox
node orbit-focus.mjs chrome webkit firefox
node orbit-touch.mjs
node moon-touch.mjs
node rock-touch.mjs
node moon-loading.mjs chrome webkit firefox
node stellar-previews.mjs chrome webkit firefox
export MODELS=andromeda,whirlpool,centaurus-a,earth,kepler-32-c,sol,mimas,m87-star,vesta
node motion-cadence.mjs chrome
CPU=1 node motion-cadence.mjs chrome
node motion-cadence.mjs firefox
node motion-cadence.mjs webkit
```
