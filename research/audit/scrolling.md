# Scrolling across the atlas · 17 December 2026

[Issue register](README.md#priorities-and-progress) · [Zoom comparisons](scroll-levels.csv) · [Deployment record](verification.md#scrolling-and-camera-response)

A wheel step should move the view under the pointer, settle promptly and yield to the next action. Text should scroll without moving the model. Swiping, keyboard focus and browser zoom should remain available. Earth stays home and atmospheric descent remains a choice.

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
```

The 222 unit tests include simulated animation clocks from 30 to 144 Hz. Headless browsers ran on macOS. The browser runs combine real wheel input through automation, scripted bursts and mobile viewport emulation. Chrome also exercised touch swipe and pinch through its automation protocol. Actual phone, tablet, precision trackpad, low-end hardware and sustained high-refresh frame pacing still need device checks. The tests sample representative destinations. They cannot certify every zoom position, model or device.
