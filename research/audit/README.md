# Orbital Atlas review · 16 December 2026

Baseline [2017e41](https://github.com/abhranilp1998/Planetory/commit/2017e4101fffee40fce9be649cd015f7926a40e9). The clean checkout, remote main and successful [Pages workflow](https://github.com/abhranilp1998/Planetory/actions/runs/49634232572) agreed. All 116 top-level published HTML, CSS and JS responses matched local bytes. The last tagged release was v1.2.0. Releases and the automatic main → Pages publication of dist/ are independent.

## Evaluation criteria

Keep Earth first. Use the existing dark stage, restrained gold and legible typography. Keep models clear of controls, preserve context on reverse travel, keep descent optional, provide equivalent keyboard and touch paths and a usable fallback. Separate measured, inferred, illustrative and unavailable quantities. A source link is not verification of every value. Rotating a specimen does not make its surface observed. A passing route, pixel delta or unit assertion is not a visual sign-off.

## Route and rendering inventory

| Entry | Reachable surfaces and interactions | Owning modules and representation |
|---|---|---|
| /, #/explorer, #/local/id, #/planet/id | Earth home, local region, body dock, profiles, comparison, scale, time rate, poles, labels, orbits, Trails, atmospheric guides | app, scene, planet-frames, orbit-camera, globes, software-globe, earth-detail, moon-model, stellar-disc. Canvas compositing with WebGL or CPU surfaces. Distances and phases include display choices |
| #/systems, #/system/id, #/phenomena, #/shower/id | System library and maps, asteroid inspector, solar calendar, simulated meteors, orbit and lighting controls, Gaia plots | small-encounters, rocks, encounter-view, meteor-model. Separate archive meshes, lightcurve fits and hypothetical geometry. Shower events are generated |
| cosmos.html#id, #sol?belt=number | Universe, group, galaxies, systems, stars, worlds, moons, asteroids, telescope, remnants, black holes, cosmology. Breadcrumbs, scale rail, siblings, sheets, labels, rotation, comparison, notes, image inspection, replay and disk angle | cosmos and cosmic-scene orchestrate projections, shared globe renderers, sampled and procedural volumes, cropped rasterization, lens-gl, redshift-field and reconstruction images. A collection map is schematic |
| #star-chart, #night-sky, #clusters in Deep Sky | J2000 disks, constellation layers, horizon, time and observer presets, local member picker, solar wind | polar-sky, constellations, observer, horizon, cluster-view, solar-telemetry. Separate measured epochs, observer calculations, live, delayed, cached and archived data |
| atmosphere.html#stage, ?kolkata=model#surface | Seven flight stops, overlapping ionosphere, target, layers, rooftops and walking, landmark tour, map, optional panoramas | atmosphere-render, flight-software, street-render, street-software, surface, street-photo. Measured map inputs and approximated heights or ornament. Online tiles can reveal the area. No device location used for this audit |
| contents.html, #collections, shared drawer and Quick jump | Chapters, scale stops, collections, search, filters, show more. Credits, feedback and frame check in the two main viewers | atlas-directory, atlas-destinations, atlas-search, feedback, frame-check. Native dialogs. Do not send feedback as part of QA |

Drag, wheel, pinch, tap, label selection and keyboard behavior vary by mode. See [usage](../../README.md) for commands. Counts across pages overlap. No standalone comet population or complete dwarf-planet census exists. Do not count simulated streaks, decorative stars, repeated views or individual redshift samples as independent destinations.

## Walkthrough and evidence

1. Public Earth opened with a textured globe, Moon and scale. The index is legible at 1280 × 720. The title column nearly fills the available height.
2. Contents opened a contextual drawer. [Phone Contents](evidence/before-chrome-06-contents.jpg) fills the first screen with nearby objects. The other chapters are below the fold.
3. [Qualified system query](evidence/before-chrome-03-search.jpg) produced zero matches. Removing “system” put the host ahead of the system. Selecting the second result opened the seven-planet scene.
4. [Phone Hipparcos query](evidence/before-chrome-05-hip.jpg) failed despite the catalog-number prompt. The message recommended the already selected filter.
5. The Collections cover grouped a Kolkata walking tour with the Solar System. Positional slices had drifted after the tour was added.

These captures use simulated viewports. No screen reader or physical phone was exercised. Existing reports outside this repository were treated as historical leads. The baseline Node suite passed 168 tests.

## Priorities and progress

Each record gives observed behavior and cause, required behavior and repair, then implementation, verification and residual risk. See the [object inventory](inventory.md) for evidence at catalog granularity.

| ID | Priority and surface | Evidence and cause | Required change | State and limits |
|---|---|---|---|---|
| SCI-01 | P1 exoplanets | Kepler-32 c period and axis imply about 1.27 solar masses versus 0.58 adopted. Archive composites combine solutions | Disclose mixed inputs and limits on derived estimates, retain the measurements | [Disclosed and tested](science.md). No dynamical refit |
| SCI-02 | P0 stars | HIP 24608 uses HYG M1 companion/composite text for the modeled Capella primary | Check suspect fields against spectroscopy and separate system and component | Five [profiles corrected](science.md), Info and Sources sampled. Remaining stars require individual literature checks |
| OBS-01 | P1 solar wind | Live state changes only after fetch. Resuming a hidden tab can display old data as current | Reclassify before network response | Expiry and cache regression tested. Remote feed availability varies |
| GPU-01 | P0 Earth and descent | 3072-wide imagery exceeds a 2048 texture limit. Successful JS return does not establish upload | Respect reported maximum and handle failures | Fixed. texture-limits.mjs verified scaled uploads and fallback pixels on three engines. Hardware limit simulated |
| GPU-02 | P1 Deep Sky | Earth detail eviction depends on subsequent planet draws | Release the atlas on leaving globe views | Fixed. Earth to Andromeda released texture in three engines. Resource delete calls cannot prove physical RAM reclamation |
| CAM-01 | P1 Explorer | Jupiter at 01:00 UTC, 16 Dec, 1300 × 800. Europa overlap selected Callisto. Catalog paint order and nearest-center picks disagree with depth | Match visible foreground to pick, hover and zoom | Fixed. conjunction.mjs confirmed foreground pixels, mouse and emulated taps on three engines. Ring picking uses an analytic annulus |
| NAV-01 | P1 Quick jump | Steps 3–4. Missing aliases and punctuation removal merge M87 and M87* | Recognize designations and system intent, distinguish the galaxy and hole | Fixed. All 101 HIP numbers and 14 host pairs tested. Added direct Earth layer, solar layer and wind links. No fuzzy names promised |
| NAV-02 | P1 search recovery | While importing, Enter activates the first fallback link regardless of the query. Failed module imports can remain cached | Do not navigate on stale results. Retry with a fresh request | Fixed. Three engines verified Enter during a blocked request, abort, retry, Escape and rapid reopen |
| UX-01 | P2 Contents | Steps 2 and 5. Positional slices and long mobile list | Group by meaning and let a reader reach later chapters directly | Fixed. Phone disclosure and tap verified in three engines. Desktop lists open initially |
| VIS-01 | P1 moon detail | moon-model uses capped full-frame raster and nearest surface sampling | Improve sampling and review high magnification with actual pixels | Verified viewport crop and bilinear sampling for 12 mapped moons in three engines. Source resolution and unmapped poles constrain detail |
| VIS-02 | P1 model identity | 72 shared flux-based exoplanet treatments, two thermal exceptions. Single disks can represent multiple stars. Catalog values do not constrain terrain | Make limits legible, audit companion identity, avoid imaginary terrain claims | Partly disclosed. Individual close-up art review remains open |
| ENG-01 | P2 delivery | Manual import maps and query versions across four documents can drift. The release workflow runs only syntax and Node checks | Validate cache references and run separate browser regressions | Open. A CDN edge cannot stand in for all visitor caches |
| VIS-03 | P1 stellar previews | A 2.47-radius sky halo clips in smaller portrait canvases. All 369 Chrome 1× samples showed hard edges | Bound the fade within each preview while retaining the sky glow | Fixed. stellar-previews.mjs checked all 123 stars at 32, 66 and 128 CSS px at 1× and 2× on three engines. No claim about physical stellar activity |
| PRIV-01 | P0 flight target | Device location requested high accuracy with five decimal places, including for a target that can be shared with an optional provider. A throwing location getter could strand the button | Apply the Night Sky 0.01° limit before use. Keep precise manual targeting separate. Hide coordinates on collapsed labels and round panorama search regions | Implemented. Three browsers with synthetic fixes and blocked providers. Explicit Google actions still share the simulated viewpoint. No real location collected |
| UX-02 | P2 Explorer Feedback | Edit always selected astronomy.js. Existing unit test bypassed the integration | Use the same object source resolver as Deep Sky | Fixed. Checked Phobos, Kepler-90 and Capella links on three engines without submitting feedback |
| SRC-01 | P2 credits | Credits promised papers for all DAMIT models. 63 local records have no linked study | Correct credits and retain model URLs. Identify individual papers where possible using [DAMIT guidance](https://damit.cuni.cz/projects/damit/pages/about_damit). Disclose preview modifications per [ESO guidance](https://www.eso.org/public/outreach/copyright/) | Wording corrected. Individual missing citations and comprehensive licensing review remain open |
