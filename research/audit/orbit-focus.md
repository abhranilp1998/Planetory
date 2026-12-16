# Zoom and object cards · 17 December 2026

[Issue register](README.md#priorities-and-progress) · [Earlier motion measurements](scrolling.md) · [Deployment record](verification.md)

## SCROLL-09 · P1 · Moving between scales

The public [8ff681b baseline](https://github.com/abhranilp1998/Planetory/commit/8ff681b) stopped enlarging system maps at 6×. Explorer also expanded the selection area near that stop. The toolbar could advance to a planet the user had never pointed at. An empty part of an orbit needs to stay an orbit.

- A projected disk or an explicit label takes priority. Sustained inward motion approaches the body. A wheel over an arc follows its nearest projected segment. Pinching uses the actual midpoint of the fingers. The next button press uses the current point of interest. Reverse input relinquishes the inward lock.
- Both viewers use the projected paths from the scene. The solver tests line segments in CSS pixels and skips gaps between visible arcs. It doubles the number of vertices as magnification quadruples, retaining the same physical orbit and the original vertices. The paths still use compressed distances.
- The guide scales are useful stopping points for a button. Press again to continue. The wheel and pinch cross those scales continuously. The main lens has a numerical bound of 262,144 divided by viewport width in CSS pixels, about 205× at 1280 px. This is a projection limit. Texture detail runs out much earlier. Close-up guides identify digital enlargement. The Earth atmosphere still requires a choice.
- The polar sky, reference image inspector, guided tour, cosmology timeline, meteor sequence, panorama and instrument-specific controls have separate ranges. Reading panels and horizontal lists retain their own scrolling. Changing their range does not add sky coverage or measured data.

[Neptune and Uranus test](../../tests/rendering/orbit-focus.mjs) records the actual canvas strokes at 1280 × 760. It targets them with browser mouse events, checks the object's name, switches between wheel and buttons, reverses, opens the details and flies to the Sun. In local Chrome, WebKit and Firefox, ten wheel steps kept Neptune's arc at 9.9× in Explorer and [Uranus's arc at 14×](evidence/uranus-arc.png) in Deep Sky. Unit tests also compare the same projected vertices before and after refining all six moon systems.

## SCROLL-10 · P1 · Cards and gestures

The previous preview depended on a named HTML element. A visible arc had no such element. Now the hover and hold paths share a selection. A single path supplies the period and scale when available. **View details** opens the record. **Fly closer** is available for reachable children. A crossing offers a choice of records. Cards are cleared on navigation, interrupted gestures and scroll. When a wheel settles over a child or path, the viewer checks what is still under that point.

Repeated touch testing exposed a blur event that could cancel the next hold. A second problem in WebKit occurred when the previous toolbar button lost focus just before the preview received a click. The listener now distinguishes focus belonging to a card from unrelated controls. Tests deliberately dismiss a card, hold again and activate the action. A single pinned card temporarily covers part of the reading area on small screens.

[Phone and tablet journeys](../../tests/rendering/orbit-touch.mjs) used Chrome touch events at 360 × 740, 820 × 1180 and 1024 × 768, DPR 2. In both views a pinch from 30 to 110 CSS px between fingers enlarged Earth by 3.66–3.67×. The tests recentered, held the [Moon](evidence/moon-preview.png), dismissed and reopened the preview, flew to the Moon, opened details and returned to Earth. The [Titan view](evidence/titan-phone.png) leaves the title below the disk. No physical phone, tablet or high-refresh trackpad was used.

## SCROLL-11 · P1 · Compact Explorer

At the fixed test epoch of 16 December 2026, 12:00 UTC, Kepler-32 d's label conflicted with Pole view because the layout reserved only the adjacent toolbar. [Before](evidence/kepler-32-before.png) and [after](evidence/kepler-32-after.png) show the same view. The original overlap measured 79.8 × 5.8 CSS pixels at 390 × 844 and 78.3 × 18 after one wheel step. The [regression](../../tests/rendering/exoplanet-scroll.mjs) checks zero label overlap at both scales. It holds [d's path](evidence/kepler-32-hold.png), pinches about 3.9× without leaving the system, opens both records and flies to c by wheel. This covers a difficult configuration. It cannot rule out every projection or conjunction.

## SCROLL-12 · P1 · Zoom readout

After [the first publication](verification.md#orbit-navigation-and-system-models), inspecting the [actual 1.1× frame](evidence/kepler-32-readout-before.png) showed that the magnification indicator still covered the end of Kepler-32 d. It is absolutely positioned outside the toolbar. The old regression had verified only Pole view. Repeating the test on Pages with the expanded assertion measured a 38.656 × 17.391 CSS pixel overlap.

The [revised frame](evidence/kepler-32-readout-after.png) leaves the disk and its name clear. The layout reserves the rail, angle control and visible magnification text when placing system and satellite labels. The monospaced indicator is remeasured on visibility and digit-count changes, and on toolbar layout invalidation. The updated regression checks the actual rectangles on either side of the first zoom. Chrome uses touch emulation, then the wheel. WebKit and Firefox exercise a wheel in a compact viewport. The local test passed all three browsers at 390 × 844 on the overview and at 1.1×. Both camera journeys and the three Chrome touch sizes passed again. A pass is specific to the tested projection and scale.

## VIS-04 · P1 · Magnified volumes

At 15.8× the [old linear interpolation](evidence/andromeda-linear.png) revealed the rectangular emission grid in the center of Andromeda. [Revised sampling](evidence/andromeda-cubic.png) blends in a separable cubic B-spline as grid cells grow from three to six CSS pixels. It processes only the visible columns, reuses a row of scratch storage and keeps emission and dust nonnegative. The galaxy is still a finite illustration. Smoothing adds no observations. In a local Node microbenchmark, a warmed 420 × 420 Andromeda crop took about 13 ms for the pixel function alone. This is not an end-to-end frame time.

The [close-up comparison](../../tests/rendering/lens-travel.mjs) used nine button presses, checked the displayed digital scale, compared actual scene pixels, centered and compared again. Titan, Vesta, Andromeda, the Tarantula Nebula, the Pleiades, Hubble Ultra Deep Field, SN 1987A and the Moon reached 15.2–16.6× in all three browsers. The largest observed mean absolute return difference was under 0.1 of 255 per channel in the fixed crop. High magnification can still be soft or reveal a single color. Use the linked observations for scientific interpretation.

## Reproduction

Run from the repository root after installing the test dependencies. The browser scripts write screenshots to RESULTS. Set PAGES=1 for public checks. Failure injection in the moon test is local only.

```sh
node scripts/atlas-audit.mjs
node --test tests/*.test.mjs
cd tests/rendering
node orbit-focus.mjs chrome webkit firefox
node orbit-touch.mjs
node exoplanet-scroll.mjs
node lens-travel.mjs chrome webkit firefox
node approach.mjs chrome webkit firefox
node scroll-explorer.mjs chrome webkit firefox
node scroll-deep.mjs chrome webkit firefox
node scroll-levels.mjs chrome webkit firefox
node panels-scroll.mjs chrome webkit firefox
```

During local regression, the Venus wheel sample showed nine changes in 187 ms in Chrome, nine in 172 ms in WebKit and five in 203 ms in Firefox. Maximum observed anchor drift was 0.11 CSS px. Reduced motion used one step. The independent 23-view zoom and return comparison passed in each browser. These are sampled results. Firefox still has coarser motion on this machine, and browser automation cannot establish performance on every device.
