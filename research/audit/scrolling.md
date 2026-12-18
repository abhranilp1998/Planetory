# Scrolling across the atlas · 17 December 2026

[Issue register](README.md#priorities-and-progress) · [Zoom comparisons](scroll-levels.csv) · [Deployment record](verification.md#scrolling-and-camera-response)

A wheel step should move the view under the pointer, settle promptly and yield to the next action. Text should scroll without moving the model. Swiping, keyboard focus and browser zoom should remain available. Earth stays home and atmospheric descent remains a choice.

See [18 December follow-up](motion-followup.md) for fine wheel input, portrait returns and inspector buttons.

## Camera response · SCROLL-01 and SCROLL-02

The old Explorer continued approaching its target for over half a second. The new input handler converts line and page units, accumulates distance by elapsed time and applies one ease-out to the lens. A reversal discards the unspent distance. Reset, touch and route changes interrupt movement. In reduced motion a wheel step takes effect immediately. Hover cards dismiss during zoom.

The test sent a −120 CSS pixel wheel event at (805, 332) on Earth at 1280 × 760, DPR 1. It measured time from event delivery to 99% of the final change in projected disk width on animation frames. The baseline was [645fedf](https://github.com/abhranilp1998/Planetory/commit/645fedf). These are individual local runs, sensitive to load.

| WebGL | Before | Revised | Revised magnification | Largest pointer drift |
|---|---:|---:|---:|---:|
| Chrome 159 | 615 ms | 148 ms | 1.257× | <0.001 px |
| WebKit 27.2 | 631 ms | 150 ms | 1.257× | <0.001 px |
| Firefox 162 | 615 ms | 149 ms | 1.257× | <0.001 px |

An early zoom on Venus exposed a separate fault. The entry animation scaled the entire stage while the pointer stayed in viewport coordinates. In 13 WebKit arrivals with the new wheel handler and old scale animation, six exceeded 2 px drift, with a maximum of 7.35 px. After changing the transition to opacity alone, the maximum over 13 more arrivals was 0.12 px.

The tests travel both ways between Earth and its system, Earth and Moon, Galaxies and Whirlpool, and M87 and its black hole. An outward step can return to 1× without its remaining animation carrying the visitor across another level. A fresh gesture can continue outward. Crossing a catalog boundary still loads a distinct view.

In [23 representative views](../../tests/rendering/scroll-levels.mjs) per engine, a wheel step changed a 590 × 455 screenshot crop and its inverse restored the view. The largest mean absolute RGB difference on return was 0.53 on a 0–255 scale. Fixed time and reduced motion isolate image changes. These screenshots test reversibility separately from frame timing.

## Reading and navigation · SCROLL-03

On a 390 px wide layout a vertical wheel left the planet strip stationary at 62 px. It now moves from 62 to 172 px over several frames in Chrome. During development, rounding each fractional movement independently also lost all 40 successive quarter-pixel events. The strip retains fractional distance. Arrow keys, Home and End move focus into view. Horizontal swipes retain native momentum.

The narrow Neptune description previously had zero height. At 667 × 375 the revised layout reserves two readable lines and keeps the actions available. The second image shows the end of the paragraph.

| Before | After scrolling |
|---|---|
| ![Neptune with its description missing](evidence/scroll-neptune-before.png) | ![Final lines visible above the actions](evidence/scroll-neptune-after.png) |

The panel test exercises Contents, its drawer, Quick Jump, Star systems, Explorer, Deep Sky, the planet profile, Credits and the atmosphere page. It checks focus beneath a sticky header, background position behind a modal and zoom on the exposed planet beside an open desktop panel. In reading areas, small or fractional pixel deltas use native scrolling. Integer steps of 80 px or more and line or page events use easing where the control has room to scroll. This is a device heuristic. Browsers do not identify the physical wheel reliably.

## Flight and inspectors · SCROLL-04 and SCROLL-05

Atmospheric travel used to discard gestures during a flight or tile request. A 16 px threshold now separates incidental movement from a step. A continuous burst moves one layer. A pause over 150 ms or a reversal starts a new gesture. The locator stays regional until imagery arrives. The two local stops still wait for geometry. The flight test holds the imagery request open, changes course during loading and checks that a 28-event burst cannot skip layers.

Meteor and asteroid inspectors and the street panorama now ease wheel changes, yield at the zoom limit and cancel pending input on reset. The browser checks sample canvas pixels on multiple frames and verify line and pixel input, reversal to a limit, browser shortcuts and reduced motion. The panorama uses a calibration texture in the production viewer without requesting a personal location.

## Software rendering · SCROLL-06

At a stable pose the software globe can reuse a nearby whole-disk projection during zoom instead of ray casting a new disk at each 32 px step. It can appear temporarily softer. Changes of surface or viewing angle still invalidate the projection. The raster test starts at 416 px, checks reuse in motion, then compares the settled result to a fresh render. Earth reached 512 px and Saturn reached 480 px with zero final pixel difference on all three engines. The existing 220-object renderer sample also ran with WebGL enabled and disabled in each engine.

## High refresh displays · SCROLL-07

The input integrator passed its simulated timing tests, but Deep Sky still checked for at least 12 ms between draws. At 90, 120 and 144 Hz, the [camera scheduler test](../../tests/deep-zoom.test.mjs) reproduced six draws for twelve successive changes. At 60 Hz it drew all twelve. The test supplies timestamps to the production frame method and counts draw calls for both pinch and wheel input.

An updated pan or magnification from either gesture now marks the next frame for drawing. Multiple events delivered before that frame share one draw. The flag clears on draw. With no further input the scene keeps its previous idle interval. The test observes all twelve changes at each of the four frequencies and verifies that an idle frame at 10 ms is skipped. It cannot establish whether a physical display showed every frame.

## Reading over bright stars · SCROLL-08

The Sun at 16× exposed a failure missed by the hit-box checks. In Deep Sky the stellar surface could fill the screen behind bright labels. Starting at 1.6× the shading now follows the reading area in portrait and protects the outer controls in landscape. The middle of the view remains open. Reset removes the additional shading.

| At 16× without WebGL | Before | After |
|---|---|---|
| Chrome 320 × 640 | ![Scale label lost over the Sun](evidence/scroll-chrome-320-sun-before.png) | ![Readable scale and description](evidence/scroll-chrome-320-sun-after.png) |
| Firefox 844 × 390 | ![Star counter lost in bright granulation](evidence/scroll-firefox-844-sun-before.png) | ![Counter and description over shaded edges](evidence/scroll-firefox-844-sun-after.png) |

In these PNGs the median luma of the 80 × 18 px scale region at (16, 315) fell from 185 to 54. In the 60 × 15 px counter region at (566, 68) it fell from 230 to 80. Values include lettering and background, using 0.213 R + 0.715 G + 0.072 B on a 0–255 scale. The [automated check](../../tests/rendering/approach.mjs) uses the current text bounds, checks for a median below 110 and verifies removal of the shade on reset. This detects washout. Individual glyph contrast, other stellar surfaces and physical displays need separate accessibility review.

## Reproduction and limits

From the repository root, with the [browser test dependencies](../../tests/rendering/) installed, run these checks. Add PAGES=1 to the individual browser commands for the public site except scroll-raster, which is local. SOFTWARE=1 selects the fallback in scroll-deep. The Explorer suite runs both paths by default.

```sh
node --test tests/*.test.mjs
cd tests/rendering
node scroll-explorer.mjs chrome webkit firefox
node scroll-deep.mjs chrome webkit firefox
node scroll-levels.mjs chrome webkit firefox
node panels-scroll.mjs chrome webkit firefox
node scroll-flight.mjs chrome webkit firefox
node scroll-raster.mjs chrome webkit firefox
node approach.mjs chrome webkit firefox
```

The 223 unit tests include simulated animation clocks from 30 to 144 Hz. Headless browsers ran on macOS. The browser runs combine real wheel input through automation, scripted bursts and mobile viewport emulation. Chrome also exercised touch swipe and pinch through its automation protocol. Actual phone, tablet, precision trackpad, low-end hardware and sustained high-refresh frame pacing still need device checks. The tests sample representative destinations. They cannot certify every zoom position, model or device.
