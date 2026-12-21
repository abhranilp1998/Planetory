# Night Sky observing guide

22 December 2026 · `development/ideas` · Local verification

[Controls](../../README.md#night-sky-observing-guide) · [Clock and shortlist logic](../../dist/night-guide.js) · [Chart controls](../../dist/night-controls.js) · [Browser journeys](../../tests/rendering/night-sky.mjs)

## Scope

The reference was `fbf67fc`. It already supported local horizon calculations, six presets, manual coordinates, opt-in device location, hourly steps, a complete list and 24-hour rise and set times. Both the chart and events used UTC. A list link opened the destination directly.

The new guide adds city-local time alongside UTC, short suggestions and an in-chart alternative to direct travel. The original coordinates, refraction model, catalog and rise/set calculations remain unchanged.

| Feature | Behavior to retain |
| --- | --- |
| Clock | Use the preset's zone even when it differs from the browser. The local date can be a day ahead of UTC. Repeated autumn hours have distinct UTC stamps. Keep custom and device positions in UTC. |
| Suggestions | Use only the current model’s targets at least 20° above the horizon. Prefer a familiar planet or Moon and a bright guide star, then another high target. The guide-star cutoff is magnitude 1.5. Daylight suppresses suggestions. The list never suggests the Sun. |
| Finding a target | Locate keeps the chart open and frames the light at 2.4× or the current higher zoom. Zoom controls follow the light up to 6×. Dragging or pinching takes over the camera. Clear, Escape or Recenter returns to the full map. |
| Learning and travel | Notes opens the selected object's information or the cluster's field notes. List focuses its Locate button. Visit and the original links open the object. A direct return to Night Sky preserves the city, relative hour and zoom while the page remains loaded. |
| Privacy | The selection lives in the document. No city, coordinates or observing times are added to links or saved places. A reload starts at the example city. |
| Refresh | Recalculate after visibility changes or a minute boundary. Update open lists and angular labels, preserve focus where possible and explain when the selected object is now below the horizon. |

## Reproduction

1. Follow the [browser setup](../../README.md#browser-rendering-checks). From the repository root run `node --test tests/*.test.mjs`. From `tests/rendering` run `node night-sky.mjs chrome webkit firefox`. The standard isolated suite includes this task.
2. The tests freeze the chart at 21 December 2026, 19:16 UTC. Kolkata is on 22 December at 00:46 with 61 targets. Jupiter leads the suggestions. London is on 21 December at 19:16 with 56 targets and Jupiter below the horizon. The six presets collectively expose every one of the 114 catalog IDs.
3. For interactive checks, change hours in both directions, open Tonight, locate a light, interrupt a zoom, open Notes and close it. Visit the object and go Back. Check the restored chart and open List. Switch to a city where that target has set. Repeat with reduced motion and enlarged text.

## Results

- All 309 Node tests passed. The initial audit read city names from the former source location. It now consumes the shared preset data directly while keeping the published sample identifiers.
- Chrome, WebKit and Firefox each passed the six-city clock and event comparison, all 114 target placements, notes and row returns, the Jupiter journey, keyboard input, motion interruption, refreshed focus and enlarged controls. A supplemental Chrome run followed Visit and Back for all 114 destinations. All returned to their target, city and time.
- A separate layout sweep across seven viewport sizes, two text sizes, three chart states and three engines passed 126 combinations after fixing short-landscape clock overlap and tablet credit overlap. The checked-in test retains regression cases at 320 × 568, 568 × 320 and 768 × 1024.
- All three local upgrade rehearsals passed. An open tab from `fbf67fc` could still load the horizon events after a server switch. Reload selected the new modules and successfully located Jupiter.
- Development journeys, camera rotation, Quick jump, location, orbit focus and wheel travel were exercised on three browser engines. Firefox's first wheel run exceeded the return-image threshold on SN 1987A. Night Sky passed that run. A separate unchanged Firefox rerun passed all destinations, including SN 1987A.
- All 28 groups from the isolated `--checks` runs passed, with ten on Chrome and nine each on WebKit and Firefox. These included accessibility, cache upgrades and camera interaction. The standard suite also contains the focused Night Sky journeys. The focused script passed again on each engine after adding rapid steps to both hourly limits and using the actual viewport for centering.

## Physical Android

The Xiaomi 2109119DI ran Android 13 and Chrome 161 over USB against a temporary local server. The live check showed 22 Dec at 01:30 in Kolkata and 21 Dec at 20:00 UTC. Controlled checks used the fixed time above in the test tab. The app files matched the development checkout.

| Check | Result |
| --- | --- |
| Clock and shortlist | All six presets matched the model for clocks, picks, full lists and events. Cape Town showed twilight guidance. New York showed daylight guidance and no picks. Rapid steps stopped at ±24 hours. Now restored the reference instant. |
| Destinations | 114 unique IDs passed placement, Notes, link and row checks. A second pass used programmatic row selection, touch on Visit and browser Back for 114 round trips. Each restored the highlighted target, title, city and time. Switching from Kolkata to London cleared Jupiter with a below-horizon notice. |
| Controls and motion | Android injected 20 touchscreen taps on the list, Locate, zoom, Notes, clear and hour controls. Browser touch input exercised 16 rapid alternating zoom taps, four pinches per motion preference, drag, recenter and repeated hour changes. Jupiter stayed selected when rotated to landscape and back. |
| Time and focus | With the test driver’s focus emulation disconnected, Chrome reported hidden then visible during a real tab switch. The test clock moved ahead one minute while away. The open list refreshed to 19:17 UTC and kept Jupiter focused at 6×. |
| Location | Simulated refusal, invalid latitude and a manual 81° N position passed. The guide explained the absence of a solar crossing. Reload returned to Kolkata. No device location was collected. |
| Cleanup | The run ended after about seven minutes. No local test tabs or USB routes remained. Android reported display OFF and brightness 0.0. A device-side timer was verified for ten hours of temporary ambient-display suppression. |

The first test run reused an open dialog on a same-URL navigation. Chrome reported a 44 CSS pixel control as 43.9986 pixels. The runner also installed a location override twice and kept a tab artificially focused. Fresh loads, a 0.01 CSS pixel measurement tolerance, one isolated location override and a detached tab switch resolved these checks. A calibration tap initially opened Polaris. The repeat used a temporary calibration surface, removed it, and verified the delivered touch positions before counting the native actions. The local runner remained open after logging cleanup and was stopped after its final record.

## Limits

Suggestions are a curated starting point. The calculation cannot account for local cloud, light pollution, buildings or terrain. The relative offset advances with the live clock. No public deployment verification was performed.
