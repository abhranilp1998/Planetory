# Orbital Atlas

[Open Orbital Atlas](https://abhranilp1998.github.io/Planetory/) · [Explore Deep Sky](https://abhranilp1998.github.io/Planetory/cosmos.html#universe)

[Kolkata architecture](https://abhranilp1998.github.io/Planetory/atmosphere.html?kolkata=memorial#surface) · [Solar System](https://abhranilp1998.github.io/Planetory/#/system/sol) · [Release notes](https://github.com/abhranilp1998/Planetory/releases/latest)

Explore Earth and the Solar System, fly to nearby stars and galaxies, and compare objects using their measured properties. The atlas runs as a static website with native JavaScript modules. The complete app, including textures and fonts, lives in `dist/`.

[Changes since v1.2.0](research/audit/release-changes.md) · [Science, motion and model checks](research/audit/release-verification.md)

**Development history** · See the [P1 checklist](research/audit/development-p1.md) and [interface, science and device review](research/audit/development-p2.md) for changes on `development/ideas`. The GitHub Pages links above open the published version.

Open **Feedback** in either view to email Abhranil Paul, suggest a change or edit a catalog entry. The [contribution guide](CONTRIBUTING.md) covers issues, data corrections, pull requests and private security reports.

Aim at a planet, moon or host star and keep scrolling or spreading two fingers to approach it. Reverse the gesture to move back out. Drag to turn the view. In Explorer, **Orbits** controls the path and axis guides. In Deep Sky, use **Labels**. Open **Scale & tilt** to read the angle in three dimensions.

In a system view, hover over a visible orbit or hold it on a touch screen to identify its planet or moon. **View details** opens the measurements. **Fly closer** follows the body. At a crossing, select the name you want. Scroll along a line to enlarge the arc, then use **+** and **−** to keep the same focus. The [orbit guide](research/audit/orbit-focus.md) explains the camera and scale limits.

Scroll over a description to read it, or over the exposed sky to zoom. Over a row of planets or scales, a vertical wheel moves along the row. You can also swipe sideways or focus a link and use ←, →, Home or End. During descent, pause between gestures to visit consecutive layers. Reverse to go back up. The [scrolling guide and tests](research/audit/scrolling.md) cover reduced motion and input handling.

The [audit and issue register](research/audit/README.md) links the reproducible inventories, evidence and known limits. On browsers that report Data Saver, the Earth view skips night lights and the cloud image. Descent also skips that cloud image. The base map, zoom and controls remain available.

## Install on Android

Open **Contents → Install app** and confirm in your browser. The same action appears on the full Contents page. The installed window hides the action. If a native prompt is unavailable, the button shows instructions. In Chrome’s ⋮ menu choose [**Install and create shortcut → Install**](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid). Some versions use **Add to Home screen → Install**. A shortcut opens a browser tab. The installed atlas opens Explorer in its own window and still needs a network connection.

All five app pages share one [manifest](dist/manifest.webmanifest). Its relative launch URL and scope keep the app inside its hosting directory, including `/Planetory/` on GitHub Pages. Chrome uses the resolved launch URL as its identity. Opening a Night Sky link or changing cities does not create a second app. A temporary USB preview disappears when its server closes, so use the published URL for a permanent installation.

After [browser setup](#browser-rendering-checks), run `node app-install.mjs` from `tests/rendering` to check both hosting paths with a disposable Chrome profile. The test verifies installation eligibility without installing an app. The three launcher icons are compiled from [the existing mark](dist/assets/mark.svg) with `node app-icons.mjs` in the same directory.

## Run locally

From the repository root, start a local HTTP server.

```sh
python3 -m http.server 4176 --bind 127.0.0.1 --directory dist
```

Open [Earth](http://127.0.0.1:4176/#/planet/earth), the [Solar System](http://127.0.0.1:4176/#/system/sol) or [Deep Sky](http://127.0.0.1:4176/cosmos.html#universe). No package installation or build step is needed.

- Drag to change the viewing angle. Scroll or pinch to zoom around a point. In Explorer, drag with Shift to pan. Zoom out from a planet to see its system, then zoom out again to visit **Star systems** in Deep Sky.
- Click a planet to open its page. Select the globe again for its measurements and related objects.
- Press `/` to search, `I` for information and `Esc` to dismiss a panel.
- Choose **Compare** to inspect two objects side by side.
- Pause the pointer over a target, focus it with the keyboard or hold it on a touchscreen for a quick look. On a giant planet, cycle through **Pole view**, **Edge-on** and **Tilted view**.
- The [Star chart](https://abhranilp1998.github.io/Planetory/cosmos.html#star-chart) projects 101 named stars onto two celestial hemispheres, using equatorial coordinates at J2000. Zoom into either disk and drag to pan. A tap near multiple stars brings up a list sorted by distance from your tap.
- Visit [Moons](https://abhranilp1998.github.io/Planetory/cosmos.html#moons) and [Asteroids](https://abhranilp1998.github.io/Planetory/cosmos.html#asteroids) to compare sizes, inspect spacecraft images or follow a moon back to its planet. Moons move with their host's camera. A dashed label marks a moon behind its planet. Select the moon or its label to open its own destination.
- In the solar system, pick a dot in the **Main belt** or search for one of 480 named objects. Inspect its orbit from above or from the side. On Earth, select a simulated meteor streak or choose a recent event from **Trails**. In [Phenomena](https://abhranilp1998.github.io/Planetory/#/phenomena), choose any of nine showers. **Labels** toggles the star pattern. Press **I** or open **Trail log** for a simulated event, even while paused. The [finder](research/audit/meteors.md) uses peak coordinates and typical activity windows.
- **Quick jump** (the Catalog button in Deep Sky) groups 82 planets, 123 stellar objects, 15 systems and 15 galaxies. Try **TRAPPIST-1 system**, **HIP 32349**, **M87** (galaxy), **M87\*** (black hole), **Mesosphere**, **Corona** or **Solar wind**. Search the **Main belt** by number or name, then select **Locate in belt** to see the orbit. Open **Full image** on a galaxy and step through its three annotated features.
- Open [Night sky](https://abhranilp1998.github.io/Planetory/cosmos.html#night-sky) and select **Kolkata** to change the example location. Pick a city, enter signed decimal coordinates or explicitly select **Use my location**. Device coordinates are rounded to 0.01°. The atlas keeps these coordinates on this device. Moving between Aligns and Night Sky passes them once via same-tab session storage. Reloading restores the example.
- The local sky updates every minute. Change the time by up to 24 hours in either direction, or choose **Now**. The chart looks up with east on the left. Ringed markers identify Solar System objects. **Above horizon** lists altitude and compass bearing. Daylight, local obstructions and atmospheric conditions affect visibility.
- In [TRAPPIST-1 e](https://abhranilp1998.github.io/Planetory/#/planet/trappist-1-e) or any other exoplanet profile, select **Planet info** and **Model a transit**. Play or scrub the crossing to see how much starlight the planet would block.
- In Deep Sky, switch between [Worlds](https://abhranilp1998.github.io/Planetory/cosmos.html#worlds), [Stars](https://abhranilp1998.github.io/Planetory/cosmos.html#stars), [Systems](https://abhranilp1998.github.io/Planetory/cosmos.html#solar-neighborhood) and [Black holes](https://abhranilp1998.github.io/Planetory/cosmos.html#black-holes). Page arrows step through larger collections.

## Keyboard navigation and recovery

- **Skip to explorer** moves focus into the current scene or library. It preserves the address, camera and simulation time. Use **Back** to return to the previous destination.
- Open **Quick jump** with `/`. On the [street](http://127.0.0.1:4176/atmosphere.html#surface), choose **Explore surface** and type a name such as `andromeda`. Press Enter to open the result or Escape to return to the surface. W, A, S and D resume walking once the dialog closes.
- In Deep Sky, **Planet explorer** returns to the last Explorer route used to enter Deep Sky in this tab. This includes links from search, companions, star profiles and zoom. A fresh direct visit or blocked session storage starts you at Earth.
- If Explorer or Deep Sky cannot start, choose **Reload page** to reopen the same address. On a slow connection the button appears after eight seconds. You can keep waiting and the view will open when ready.
- [JADES](http://127.0.0.1:4176/cosmos.html#jades), the Hubble Ultra Deep Field and SMACS 0723 share a separate download for measured redshifts. If the model is unavailable, **Retry** fetches the samples again. **Full image** opens the telescope image independently.
- During an [Earth flight](http://127.0.0.1:4176/atmosphere.html), swipe up or spread two fingers to descend one layer. Swipe down or pinch inward to ascend. A fresh gesture can change direction while satellite images load. At ground level, drag to look around. The camera waits for terrain before landing.
- If Quick jump or a street scene fails, try **Retry catalog** or **Retry**. A browser that remembers a failed module may need **Reload page**. Public routes and named Kolkata landmarks stay in the address. Reopen Quick jump and retype your search after a reload. Reloading Night Sky or Aligns resets the observer to Kolkata.

## Inspect a model

Drag [Miranda](https://abhranilp1998.github.io/Planetory/cosmos.html#miranda) across its pole, or turn [Andromeda](https://abhranilp1998.github.io/Planetory/cosmos.html#andromeda) edge-on. **Auto-rotate** orbits the camera. Shift-drag pans. **Full image** opens the source observation and **Exit image** restores the model view. The asteroid and meteor inspectors also support arrow keys, pinch, wheel, Space for playback and Home to reset.

In the asteroid inspector, use **Expand 3D view** to fill more of the screen. Escape restores the panel. The spin preview runs at 12 to 45 seconds per turn and leaves the simulation clock unchanged. Move **Sun angle** to see how shadows change. **Geometry only** removes the illustrative surface detail while preserving the underlying shape. Eight objects also offer **Diameter only** for comparison with a sphere. Open **Gaia observations** to inspect reflectance samples and, where available, individual brightness measurements. For 11 conflicting periods, **Compare rotation periods** distinguishes playback from JPL and the [Gaia DR4 comparison](dist/rotation-review.js). Eight Gaia period fields are empty. For 63 DAMIT models without linked studies the inspector identifies the exact model. Verify against the archives with `python3 scripts/asteroid-provenance.py /path/to/fresh-cache` before revising these results.

- Eleven moons use [JPL principal radii](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) and NASA VTAD texture maps. [Miranda](https://science.nasa.gov/photojournal/miranda-highest-resolution-color-picture/) and [Triton](https://science.nasa.gov/resource/map-of-triton/) open toward the Voyager 2 coverage. **Mapped side** restores that view. A smooth cap and gold dashes indicate [missing map coverage](research/audit/moon-coverage.md). The boundary follows the stored texture. **Sources** explains which details come from observations. [Mimas](https://science.nasa.gov/resource/mimas-3d-model/) retains its NASA mesh and normal map. To regenerate assets with Sharp installed, put the twelve NASA GLB files listed in [the converter](scripts/moon-models.mjs) in one directory and run `node scripts/moon-models.mjs /path/to/glbs`.
- [Ernst et al.](https://doi.org/10.1186/s40623-023-01814-7) supply Phobos and Deimos shapes and relative reflectance. The [PDS Small Bodies Node](https://sbn.psi.edu/pds/shape-models/files/) supplies Bennu, Eros, Lutetia, Vesta and Ceres. Run `python3 scripts/rocks-pack.py /path/to/cache` to rebuild from the pinned products. [DAMIT](https://damit.cuni.cz/projects/damit/) supplies 454 belt meshes including Gaspra, Ida and Mathilde. Sources link the models, available studies and DAMIT’s CC BY 4.0 license. [The packer](scripts/damit-pack.py) quantizes the vertex positions and retains the published triangulation. See the [audit](research/README.md) for all 87 newly reviewed targets. Three VLT/SPHERE reconstructions, Undina’s survey reconstruction, ten ellipsoid estimates (three tentative) and a synchronous binary model for Antiope supplement the DAMIT and spacecraft data. Glauke shows an explicitly hypothetical ellipsoid used in a JPL radar study. The [photometry review](research/photometry.md) adds an experimental fit for Apollonia, six illustrative lightcurve models and selectable diameter references. Meteor events are simulated.
- Individual star positions inside rendered galaxies and stellar activity patterns are visual interpretations. The [Andromeda ring study](https://academic.oup.com/mnras/article/480/3/3052/5060786) informs the optical disk. The faint outer band follows a simplified [21 cm neutral-hydrogen warp](https://arxiv.org/abs/0909.3846). JADES, the Hubble Ultra Deep Field and SMACS 0723 plot 1,134 apparent positions with model distances from [JADES NIRSpec](https://archive.stsci.edu/hlsp/jades) and [CANUCS spectroscopy](https://niriss.github.io/smacs0723). The 3D views exaggerate field width. [The catalog extractor](scripts/redshifts.py) documents the footprints and quality selection. The two black hole illustrations model light bending around a nonrotating mass. Source images remain available separately.

## Run the checks

Run the test suite with Node.js 24 or newer from the repository root. It covers the catalog, comparisons, modeled light travel times and the public file set.

```sh
node --test tests/*.test.mjs
```

### On the development branch

- From Earth in Deep Sky, tap **Moon** and then **Moon info**. The two main actions stay on the bottom row when the extra Earth controls wrap, so the next tap still reaches Info. Close the panel and use Back to return to Earth.
- On short phone screens, Explorer fits the Moon, Earth and Sun between the toolbar and their captions before applying pinch zoom or pan.
- Hold the Moon on a phone to open a compact preview. Tap **View details**, **Fly closer** or the close button. The card keeps Earth's controls clear. Hold an orbital path to see its label and measurements before opening the object. On a desktop, hover an orbital path and zoom to see the magnification beside the toolbar.
- Close-ups start with a slow camera orbit. **Pause** stops it for this tab across both viewers. **Auto-rotate** resumes. Drag to take control of one view. On touchscreens you can tap **Auto-rotate** immediately after a drag, even when the browser omits the click after a swipe. The orbit takes about one minute and is independent of the physical rotation and simulation clock. Reduced motion starts with the camera still. Survey and system maps retain their reference view.
- The rotation control in both viewers has a touch target at least 44 CSS pixels high. Deep Sky keeps the button in the same place as its label changes. The camera toggle exposes its on/off state and the next action to assistive technology. Ascend and Descend describe the next available layer. Enter and Space activate the focused control. Leaving the tab or switching apps cancels a gesture in progress so releasing it later cannot change layers or leave the camera dragging.
- **Recenter** in Deep Sky requests the home view on the next frame, including with reduced motion. It stops camera rotation and clears outstanding zoom and detail work.
- On slower devices, dragging a galaxy uses a lighter 3D model. It groups nearby diffuse samples on a tilted grid with finer sampling in the bright core. Bright stars and navigation landmarks keep their positions. Holding a finger still keeps the drag image stable. When you release it, the full model sharpens in short background tasks. Moving again cancels the previous update. Automatic rotation keeps its own resolution.
- In Atmosphere, swipe the globe to change layers or drag sideways to turn it. Tap **Ascend** or **Descend** straight after either gesture to move one layer.
- Open **Time rate**, choose a date between 1800 and 2050 and press **Show orbits**. The solar map pauses at midnight UTC. Choose **Return to now** to resume. The Quadrantids cross the year boundary. The January 2027 season starts on 28 December 2026. The next December returns to typical dates for that shower until another annual peak has been verified. Meteor activity for 2027 peaks uses the [IMO calendar](https://www.imo.net/files/data/calendar/cal2027.pdf#page=25).
- Open **Info → Overview** for the model explanation, including gaps in moon maps. In **Sources** on Kepler-32 c, expand **Trace this orbit** and move the input slider. In the main belt, search for Apollonia and open **Compare rotation periods**.
- Tab to skip navigation in each viewer. In Quick jump, ↓ enters results, ↑ from the first result returns to the search box and Home or End selects the first or last visible result. Escape returns focus to the opener.

### Explore the development features

Start the [local server](#run-locally) first. These links stay on your computer.

- Open [Follow sunlight](http://127.0.0.1:4176/cosmos.html#sun?journey=light) to visit the Sun, Mercury, Earth, the Moon and Saturn. Starting from **Contents** in Deep Sky also remembers your current view. Use Previous, Pause, Next or Exit. Escape ends the tour. With reduced motion the tour waits for you to advance.
- In **Contents → Saved places**, save the current public catalog entry or reopen one of your last eight visits. Up to 40 bookmarks stay in this browser. Recent visits last for this tab. You can remove bookmarks individually or clear recent visits together. With storage blocked, changes last only for the current page. Flight targets and observer coordinates stay out of these lists.

#### Aligns

Open [Aligns](http://127.0.0.1:4176/aligns.html) from Explorer, Contents, Quick jump or Night Sky. Pick an observing location. The timeline sorts by the computed closest instant and the calendar marks each local day an event spans. **Find by body** searches for a pair, a group of planets or a single participant. **Find next** checks up to 20 years. **Only events with viewing times here** restricts results to events with an observing opportunity.

Tap a body to see its position. Drag to pan, pinch or scroll to zoom, and use the crosshair to reset. Expand the view for more room. Play animates the computed encounter while the countdown follows real time. With the diagram focused, use arrow keys, plus, minus, Home and Space.

Select a milestone, move the time slider or choose a viewing time. Green intervals under the slider show when the targets are at least 10° above your horizon and the Sun is at least 6° below it, subject to the lunar clearance rule. **Preview in Night Sky** opens the same place at that instant and highlights participants above the horizon. **Now** restores live time. The handoff requires session storage. Reloading clears the preview.

Angles in the timeline describe the geometry of the encounter. The local sky diagram and **Closest here** account for observer position. The diagram enlarges the bodies and uses a decorative background. The sky chart gives the wider context. A promising window still needs a clear sky and an unobstructed view. Never aim optics or cameras at the Sun without the appropriate solar protection.

See [event definitions and numerical limits](research/aligns.md) and the [independent comparisons](research/aligns-references.md). Run `node --test tests/align*.test.mjs` at the root and `node aligns.mjs chrome webkit firefox` from `tests/rendering` after browser setup.

#### Night Sky observing guide

[Behavior, test cases and Android results](research/audit/night-sky.md)

- In [Night Sky](http://127.0.0.1:4176/cosmos.html#night-sky), choose a place and time. Open **Above horizon → Tonight** to see rising and setting times for the next 24 hours. The chart and events show the selected city’s date and time with UTC underneath, including seasonal clock changes. Manual coordinates, device locations and unavailable time zones use UTC only. Crossings include daylight hours.
- **Above horizon → Where to look** offers up to three targets at least 20° high. The Moon and familiar planets take priority, with a bright guide star when available. The list uses catalog magnitude for stars and never recommends the Sun. Daylight and twilight include an hourly step. **All targets** keeps the complete altitude order. Cloud and terrain can obscure a suggested target. You can use a preset or enter coordinates without requesting a device position.
- **Locate** highlights any listed target on the chart. Use + and − for a closer look up to 6×, drag or pinch to explore freely, or choose **Notes** without leaving the sky. **Visit** opens the destination. Browser Back restores the selected sky and magnification, even if you return before the destination finishes opening. **List** returns to the chosen row. Use ×, Escape or Recenter to clear it. If a target sets, the chart returns to the whole sky.

#### Guided studies

- Open the [Moon](http://127.0.0.1:4176/cosmos.html#moon) and choose **Info → Overview → Explore Tycho crater**. Spread two fingers or choose **Crater** to descend. Drag to rotate the surveyed tile. **True scale** removes vertical exaggeration. Pinch inward or choose **Globe** to return.

Open **Experiments** in the Contents drawer or at the bottom of [Full contents](http://127.0.0.1:4176/contents.html). Drag on the picture, move a slider, or use the arrow keys with a slider focused. **Reset** restores the starting values. **Close** returns focus to the button that opened the experiment.

| Experiment | What to try | What the view represents |
| --- | --- | --- |
| Tycho relief | Compare 1× and 3× vertical scale | One sample of the [LRO lunar grid](https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.LBL) covering about 115 km on each side |
| Color of sunlight | Compare Horizon, Overhead and Vacuum | Three wavelengths in a uniform shell using [Rayleigh scattering](https://www.giss.nasa.gov/edu/icp/research/ppa/1997/reyes/) |
| Life of the Sun | Advance from red giant to helium burning | Eight published stages of [one solar model](https://arxiv.org/pdf/0801.4031#page=3) with a logarithmic luminosity axis |
| Galaxy encounter | Play a pass and tilt the disks | A simplified [tidal encounter](https://articles.adsabs.harvard.edu/pdf/1972ApJ...178..623T) with two cores and 2,400 tracers |
| Kerr shadow | Compare zero spin, edge-on and near-pole views | A [distant observer’s shadow outline](https://arxiv.org/pdf/2105.07101#page=18) in vacuum at the chosen spin |

See the [development review](research/audit/development-p2.md#p3-implementation-and-limits) for the experiments and their limits. The [Android and browser review](research/audit/interaction-review.md) covers the follow-up fixes, the full rotation comparison and outstanding release checks.

Run `node tests/rendering/galaxy-journey.mjs chrome webkit firefox` to drag and recenter all 15 galaxies. The test waits for the full image after each gesture before comparing its colors with the starting view. It also checks the source note for each galaxy.

### Checking performance on a phone

In Explorer open **Data & credits**. In Deep Sky use the **Credits** link. Choose **Run 8-second frame check**, then drag, zoom or hold the scene still. Keep the same orientation and tab for the full check. The overlay reports atlas draws per second, gaps longer than 50 ms, the longest gap and canvas size. Results stay on the device.

Repeat on the same scene with and without movement. The atlas intentionally draws less often when idle or when reduced motion is active. A resting 3D galaxy updates its glints about 12 times per second, or checks the still view about five times per second with reduced motion. Dragging, zooming, resuming and completed detail frames bypass that limit. This measures the app’s render loop. Display refresh, GPU presentation and battery use require separate measurements.

On a slow moving view of Andromeda or the Milky Way, the [WebGL 2 motion renderer](dist/galaxy-gl.js) can project the compact 3D model when floating-point color buffers are available. It separates the stellar cores, diffuse light, dust and halo. Pausing restores the complete software model. Unsupported contexts, lost buffers and extreme close-ups use software. No browser setting is required. Run `node tests/rendering/galaxy-motion.mjs chrome webkit firefox` to compare both paths against the same camera and particles, force software rendering and test context loss where supported. A run that reports zero image comparisons only checked fallback behavior.

GPU startup submits all four shader programs together. The atlas continues drawing with the software renderer until the programs are ready. It polls parallel compilation when supported and checks a WebGL fence on the reference Android phone. Changing galaxies cancels a pending activation. The GPU comparison also exercises the fence path and cancellation.

Restarting a drag uses the same GPU particle buffer and resolution as rotation. This avoids a new model upload and texture resize when a finger takes over at the same zoom. The software path retains a small drag image and scratch arrays for the current galaxy. A costly first draw can start preparing these models before several slow frames accumulate.

On the Xiaomi at 1.90× zoom, we measured the first changed scene draw for 40 drags per build. Each row includes the previous changes. The final build skips redundant writes when projecting light and dust in software. The runs were sequential, so later builds may have benefited from warm caches.

| Android build | Median first draw | 95th percentile | Longest first draw | Over 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Development baseline (7b6f981) | 35.3 ms | 41.7 ms | 62.6 ms | 1/40 |
| Accelerated motion (05d9bdf) | 3.1 ms | 8.6 ms | 37.7 ms | 0/40 |
| Buffer reuse (fed0f77) | 2.6 ms | 5.7 ms | 6.4 ms | 0/40 |
| Staged GPU startup (88d8522) | 2.7 ms | 7.4 ms | 8.5 ms | 0/40 |
| Final build with optimized software fallback | 2.5 ms | 6.0 ms | 8.1 ms | 0/40 |

The [Android performance report](research/audit/andromeda-p1.md) separates rendering time from touch delivery, display timing and tests under 5× CPU throttling. The median interval from touch-down to the end of the first changed draw fell from 89.8 to 61.9 ms. After a tab freeze, resize and reload, all 40 first redraws on the staged build stayed below 50 ms. With WebGL disabled, one of 80 starts on the final build exceeded 50 ms, taking 52.8 ms. The previous slow session did not recur on the baseline during this comparison. Its cause remains open.

On the earlier reference build, two runs of 40 Andromeda drags at 1.90× had a median first redraw of 33.5 ms, down from 47.7 ms. The [timing table](research/audit/interaction-review.md#andromeda-on-android) also includes a slow tab after forced lifecycle and viewport tests, plus a fresh tab with five first redraws over 50 ms. A redraw time excludes input delivery and presentation on the panel.

For an optional Android test, connect one authorized test device with Chrome open. From the repository root run `node tests/rendering/phone.mjs 1200 --sleep`. Install the browser dependencies below first. The script opens a separate tab, uses temporary ADB forwarding, requests a screen wake lock for the visible test and closes the tab afterward. The optional `--sleep` sends Android's Sleep key and verifies display state and reported brightness. A phone with an always-on display can remain in ambient mode. For a ten-hour rest, use `node tests/rendering/phone.mjs 1200 --sleep --rest-hours=10`. An explicit rest period starts its own device-local expiry timer, requests temporary ambient suppression and checks sleep again. This also covers a panel that is already dark because an earlier session’s timer is still running. The timer releases only this test’s request. The option accepts whole hours from 1 to 24. It leaves the saved always-on preference alone. The run reports browser animation callbacks, transferred bytes, battery temperature and Chrome process memory. Add `--drags` to capture 40 alternating Andromeda drags at five delays. The JSON separates first redraws, later redraws and press delivery. Compare `afterPause` (the first drag of each group) with `withinGroup` (the other 35 drags). `gpuStarts` counts starts that actually used acceleration. `pressToDrawEnd` includes movement before the drag threshold and submission of the changed view. The browser can still be waiting for the GPU or the display at that point. Compare the same device and zoom. The report marks charging runs, which cannot establish battery drain. Use a stable checkout for comparable measurements.

The five interactive experiments label the evidence above the view. Tycho uses measured elevation with simulated lighting. The other studies use calculations or simplified models. The source and limitations stay available below each set of controls.

### Browser rendering checks

The [model review](research/audit/model-quality.md) pairs browser captures with the catalog and describes the separate checks for stars, moons, planets, asteroids and street detail. [Mars](research/audit/planet-quality.md) loads a 1.34 MB slope map on demand. Its lighting exaggerates measured slopes while retaining the original outline. [Mimas](research/audit/moon-coverage.md) uses the supplied normal map in both WebGL and software. The [source meshes](research/audit/rock-quality.md) for 261 Prymno and 370 Modestia have open edges. Both [display meshes](research/audit/rock-followup.md) reuse the original vertices to close those gaps. The archived source geometry stays unchanged.

Use installed Chrome and Playwright’s WebKit and Firefox test browsers. The test runner stages a temporary copy outside the project so browsers can load the site over loopback without requiring access to Documents. It copies the results into the ignored `tests/rendering/test-results/` directory. Run from the repository root.

```sh
cd tests/rendering
npm ci
npx playwright install firefox webkit chromium --only-shell
npm test -- --p1
npm test
```

`npm test -- --p1` runs only the [P1 browser checks](tests/rendering/p1.mjs) and [Quick jump journey](tests/rendering/quick-jump.mjs). Add an engine name to narrow the run, for example `npm test -- --p1 webkit`. Include Chrome for the two-finger tests. These checks use local files and simulated failures. The full `npm test` includes both checks. Look in `test-results/p1/` for recovery screenshots and any failed cases.

For a focused [Night Sky](#night-sky-observing-guide) check, run `node --test tests/night-guide.test.mjs tests/observer.test.mjs` from the repository root and `node night-sky.mjs chrome webkit firefox` from `tests/rendering` after setup. The [standard suite](tests/rendering/isolated.mjs) includes the [same journeys](tests/rendering/night-sky.mjs). The fixed sky at 19:16 UTC on 21 December 2026 covers all 114 destinations across six presets. The checks exercise local dates, rapid steps to the ±24-hour limits, target placement, notes, keyboard and touch input, reduced motion, live refresh, zoom interruption and return navigation.

Chrome P1 checks include [immediate touch sequences](tests/rendering/rapid-touch.mjs) with both motion settings. They pair a drag or swipe with a single tap, including a missing browser-generated click. Flight checks cover both Ascend and Descend after vertical and horizontal movement, immediate reversals, cancelled and two-finger taps, and the disabled endpoints. A separate paced test checks that the flight control stays visible after scrolling. The [interruption check](tests/rendering/interruptions.mjs) verifies the URL and the highlighted layer together after an abandoned swipe and after a fresh one.

Use `npm test -- --checks` for the development workflow including [interactive experiments](tests/rendering/development.mjs), calendar boundaries, dated orbits and motion controls, `npm test -- --motion` for sequential timing and gesture tests, or `npm test -- --quality` for close-up and renderer comparisons. Each accepts engine names. The [read-only branch checks](.github/workflows/checks.yml) run on development pushes and pull requests. The [weekly rendering workflow](.github/workflows/rendering.yml) requires the workflow to be present on the default branch for GitHub to schedule it. It runs each suite on separate runners and saves results for seven days. Neither workflow publishes the site. The [Pages workflow](.github/workflows/pages.yml) remains restricted to main.

Use `npm test -- chrome` for a single engine. Use `npm test -- swiftshader` for Chromium’s software WebGL implementation. Tests record the actual renderer, compare premultiplied color, opacity, motion, brightness and screen captures, and check the final composite at Earth’s limb. The model capture includes both renderers and multiple camera positions. A separate route pass checks layout, loading, the asteroid inspectors, offline map behavior, all four local Kolkata scenes and failed downloads. The normal suite blocks external requests.

Chrome and Firefox run with WebGL enabled and disabled. WebKit’s fallback test makes WebGL contexts unavailable. It cannot disable the operating system compositor. Viewport tests simulate screen sizes. On systems without a WebGL context, the atmosphere and street views use the same camera and terrain geometry with lower resolution and simplified materials.

## Publication

Keep experiments on `development/ideas`. Review the [P1 checklist](research/audit/development-p1.md) and [development review](research/audit/development-p2.md) before proposing a release. The local test commands do not publish anything.

After regenerating `dist/redshift-data.js`, run `node scripts/update-policy.mjs` to regenerate the field counts from the published samples and refresh the import maps. Run `node --test tests/*.test.mjs` to verify the counts, projected positions and asset revisions.

GitHub Pages publishes `dist/` after the checks pass on `main`. The browser policy allows local modules and styles. Only Deep Sky connects to the NOAA data feed. Run `node scripts/update-policy.mjs` after editing a fingerprinted file or import map. It refreshes 10-digit hexadecimal revisions and the exact SHA-256 script policy. For a legacy named revision, update it or switch its local URL to `?v=0000000000` on all pages first. After publication, run `node scripts/verify-pages.mjs` from a clean checkout of the intended commit. It compares actual GET bodies with local files, including versioned code URLs. Use `--code` to omit nested assets.

## Close-up controls

In [Deep Sky](https://abhranilp1998.github.io/Planetory/cosmos.html#earth), scroll, pinch or use **+** on a globe or star. The buttons pause once at the guide scale, 12× for a planet and 16× for a star. Press again to continue. Digital magnification enlarges existing detail. Earth also supports close-ups in Explorer. Above 6.2×, choose the atmosphere guide or dismiss the suggestion and continue rotating. Zoom back below 5.5× to reset it.

**Enter atmosphere** starts the Earth flight over the marked coordinates. The selection passes through single-use session storage in the same tab. If storage is blocked, choose a target inside the guide. **Explore solar layers** opens a four-stop guide from the photosphere to the corona. The Sun is a procedural illustration.

## Earth close-ups

The globe streams visible parts of NASA’s [Blue Marble with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) at close range. The July 2004 composite covers the world at 21,600 × 10,800 pixels. The simulated cloud layer fades to show the terrain. The original map stays visible during loading or recovery. To regenerate the tiles, install Sharp 0.34.5 and run `node scripts/earth-tiles.mjs /path/to/world.topo.200407.3x21600x10800.jpg` with the global 2 km JPEG.

## Earth flight and atmosphere guides

Choose **Atmosphere** on Earth and swipe, pinch, scroll, use the arrow keys or select a layer. The [flight](https://abhranilp1998.github.io/Planetory/atmosphere.html) starts over Kolkata. **Flight target** lets you enter coordinates or explicitly request your browser location once. Device fixes are rounded to 0.01° before the flight uses them. Manual coordinates retain finer precision. The page keeps these targets in memory and out of atlas URLs. Tile requests reveal the map area and IP address to the respective providers and may be cached by your browser. This is separate from Night Sky.

During descent the globe uses [EOxCloudless](https://cloudless.eox.at/) by [EOX IT Services GmbH](https://eox.at/) (contains modified Copernicus Sentinel data 2016, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), reprojected and shaded. The [rooftops](./dist/atmosphere.html#rooftops) and [street](./dist/atmosphere.html#surface) stops use a local WebGL terrain and building mesh. Drag to turn and tilt, press the compass to reset, or use the arrow keys. The camera aims for a nearby mapped road, stopping 1.7 m above smoothed terrain. Mapped footprints, render heights and road lines come from [OpenFreeMap](https://openfreemap.org/) / [© OpenMapTiles](https://openmaptiles.org/) / [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The common 5 m render height on outlines is treated as a fallback and highlighted separately. A 1.68 km patch of central Kolkata also uses 2023 [Google Research Open Buildings](https://sites.research.google/gr/open-buildings/temporal/) height estimates under CC BY 4.0 (modified Copernicus Sentinel-2 data). Rebuild the 4 m raster using `python3 scripts/kolkata-heights.py` with rasterio, numpy and pyproj. Half-metre units are stored in an 8-bit grayscale PNG, zero signifies no estimate. The model uses at least two cells and requires coverage of half of the interior samples. Other areas use the map data alone. Windows, façades, road widths and markings are illustrative. Elevation uses [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). The sample includes four original Kolkata vector tiles under ODbL and two Terrarium tiles ([credits](./dist/assets/kolkata/credits.txt)). Custom targets load nearby tiles on demand. No imagery or building data is live. Beyond Web Mercator coverage, the atlas retains its world texture.

At **Rooftops** or **Street level**, use **Kolkata · Architecture** to visit Bowbazar, [Victoria Memorial](./dist/atmosphere.html?kolkata=memorial#surface), [St Paul’s Cathedral](./dist/atmosphere.html?kolkata=cathedral#surface) or [Birla Planetarium](./dist/atmosphere.html?kolkata=planetarium#surface). Only an explicit landmark selection adds a place name to the URL. The three monuments use original 3D reconstructions matched to mapped footprints. Profiles and ornament follow photo references. The cathedral and planetarium exterior heights are estimates. Bowbazar shop signs and shutters illustrate neighbourhood styles. See [data, photos and modelling notes](./dist/assets/kolkata/credits.txt).

The flight target accepts city or landmark searches using the [Photon](https://github.com/komoot/photon) public service, only on submit. For heavy traffic use a dedicated instance. The optional Street View action sends the landing position and camera orientation to Google Maps when clicked. The renderer uses no Google Maps API key or imagery. Open Local data to inspect grid spacing and highlight height sources. Terrain and streets require Web Mercator coverage below about 85° absolute latitude.

The local decoder in `dist/vendor/street-codecs.js` bundles @mapbox/vector-tile 2.0.4 (VectorTile and classifyRings), pbf 4.0.1 and earcut 3.0.2 via esbuild 0.25.12 with `--bundle --format=esm --target=es2020`. See [licences](./dist/vendor/street-licenses.txt).

For Kepler-32, Kepler-90 and Kepler-186, [18 modeled orbits](research/audit/exoplanets.md) now use the same stellar mass within each system. The original catalog values and uncertainties remain available. [Stellar comparisons](research/audit/stellar.md) separate historical sky directions from published radius ratios and illustrative spacing.

Planetary limb colours, atmospheric thickness and stellar activity are illustrations. Atmosphere guides link to the underlying science, including the inferred gas envelopes of Kepler-11 d, e and f. Mercury has a sparse exosphere and no bright rim.

## Data and imagery

Solar System positions use [JPL orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html). Exoplanet orbits use [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) measurements with a circular approximation. Surface illustrations and the spacing of objects on the maps are for exploration.

Deep Sky displays [NOAA solar wind](https://www.spaceweather.gov/products/solar-wind) observations with measurement times. If the feed is unavailable, the panel identifies the fallback reading. Open **Sources** in an object profile for its science references and image credits. [Planet texture credits](dist/assets/textures/credits.html) and font licenses are included under `dist/assets/`.

The collection maps use curated, schematic positions. The eight Solar System planets use planetary maps and [JPL planetary radii](https://ssd.jpl.nasa.gov/planets/phys_par.html). The main rings of each giant lie in its equatorial plane. Ring contrast and narrow features are enhanced. The camera, lighting, rotation phase and apparent sizes are illustrative. Exoplanet globes use catalog radii. The tint encodes estimated starlight and the surface patterns are illustrative. The thermal views of TRAPPIST-1 b and c convert brightness temperatures from [Gillon et al.](https://doi.org/10.1038/s41550-026-02806-9) into a smooth 15 μm radiance model. The day and night disk averages constrain that model. Its color scale is false color and the surfaces are unresolved.

- The [orientation model](dist/planet-frames.js) uses poles and signed rotation rates from [JPL NAIF PCK 11](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc). Poles are fixed at the December 2026 reference epoch. The Sun uses a single mean rotation rate. Atmospheric glows, stellar activity and the opening meridian are illustrative. Gold indicates cartographic north. The blue guide is normal to the orbital plane, or to the ecliptic for the Sun. Foreshortening can hide either guide. Unconstrained star and exoplanet poles have no measured tilt label.
- The [moon camera](dist/orbit-camera.js) propagates planet-centered [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) orbital elements at JD 2461386.5 TDB with mean periods. The model compresses distances, omits perturbations and frames Earth's Moon by choosing the initial viewing longitude. Use **Night sky** for local observing directions.
- The [main belt sample](dist/belt-data.js) uses a [JPL SBDB query](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) and two-body propagation. Run `python3 scripts/belt-sample.py` to refresh it. Selection favors numbered objects with complete measurements. The [main asteroid belt](https://science.nasa.gov/solar-system/asteroids/facts/) lies between Mars and Jupiter. [Meteor](https://science.nasa.gov/solar-system/meteors-meteorites/facts/) trails represent atmospheric events. Individual streaks and times are simulated.
- The [galaxy guides](dist/galaxy-guide.js) link image features to mission and observatory descriptions. Each guide follows the orientation and crop of that particular image.
- The [small body catalog](dist/small-bodies.js) credits the individual missions. Measurements use [JPL satellite physical parameters](https://ssd.jpl.nasa.gov/sats/phys_par/), [orbital elements](https://ssd.jpl.nasa.gov/sats/elem/), NASA fact sheets and [JPL’s Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb.html). The original image records are linked in the app. The atlas uses web-sized copies and small previews.
- [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy) by Don Cross is bundled under its [MIT license](dist/vendor/astronomy-2.1.19.js) and imported for Night Sky and Aligns. It rotates catalog J2000 directions to the local horizon and computes topocentric directions for the Sun, Moon and planets. Calculations assume standard refraction, zero elevation and no stellar proper motion. [USNO definitions](https://aa.usno.navy.mil/faq/RST_defs) set the twilight bands.
- The interactive [transit model](dist/transit.js) calculates the overlap of disks for a central crossing at constant projected speed. It uses [mean Earth and solar radii](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html) and assumes uniform stellar brightness. [Limb darkening](https://arxiv.org/abs/1901.01730) and orbital inclination can change observed transit depths.
- The transiting systems use the [NASA Exoplanet Archive composite table](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html). Orbital phase uses a reference transit and a constant period. The model ignores transit timing variations.
- The [bright star extract](dist/bright-stars.js) contains selected and rounded [HYG v4.0](https://www.astronexus.com/projects/hyg) entries by David Nash, distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Color approximates B−V. Catalog values can differ from newer measurements.
- The EHT Collaboration reconstructed the images of [Sagittarius A*](https://www.eso.org/public/images/eso2208-eht-mwa/) and [M87*](https://www.eso.org/public/images/eso1907a/) from 2017 radio observations. Full image shows the observed rings separately from the simulated views. Images via ESO under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

To regenerate the two catalog extracts, run `python3 scripts/catalog.py --download` and review the diff for catalog changes before publication. The static site works independently of those downloads.

## Earth surface

Choose **Earth surface** from Contents or Quick jump, then **Explore surface**. Drag to turn, use WASD or the on-screen arrows to walk in 3 m steps, and use Recenter to return to the landing point. The north-up plan tracks the eye and shows mapped roads, buildings and water. Movement stops at mapped walls and water or up to 95 m from landing. This small reconstruction is for exploration, not navigation.

**Street photos** asks before searching. Panoramax receives a bounding box centred on a 0.001° grid. Google receives the simulated viewpoint and heading only when you explicitly choose Street View. The viewer checks up to 60 results within 85 m, prefers attributed CC BY-SA 4.0 panoramas from the OpenStreetMap France and IGN hosts and projects them locally with WebGL. Heading alignment depends on camera metadata. Other pictures open on Panoramax. Google Street View opens separately only when chosen. Neither provider is required to walk. Kolkata works from bundled tiles. For a photo test, try Avenue Gustave Eiffel in Paris (48.85785, 2.29500). Coverage can change.

## Supernovae and black holes

Open [Supernovae](https://abhranilp1998.github.io/Planetory/cosmos.html#supernovae) in Telescope or Contents. Rotate the NASA-derived volumes of Cassiopeia A, the Crab, Tycho and SN 1987A, or explore the illustrated Veil filaments. **Explosion** plays five time-compressed stages from the progenitor to the remnant. Drag the timeline to pause, rotate and inspect any stage. Reduced motion starts paused. **Full image** opens a separate telescope observation. See the [model notes and publication procedure](research/remnants.md) for provenance, sampling and limitations.

[Sagittarius A* and M87*](https://abhranilp1998.github.io/Planetory/cosmos.html#black-holes) use the same Schwarzschild light paths in WebGL and software. The [illustrated accretion disks](research/audit/black-holes.md) show a faster, uneven flow around Sagittarius A* and a steadier southern arc around M87*. Playback speeds and viewing angles are illustrative. **Sources** gives the measured ring diameters and their uncertainties. Choose **Disk angle** to see how the far side of a disk bends into view. The EHT reconstructions are available through **Full image** or the optional close-up shortcut.

## Audit and regression evidence

See the [review register](research/audit/README.md), [individual object checks](research/audit/register.csv), [subcatalog samples](research/audit/samples.csv) and [route list](research/audit/routes.txt). Regenerate the tables with `node scripts/atlas-audit.mjs` after catalog or destination changes. A question mark means the static check could not verify that dimension.
