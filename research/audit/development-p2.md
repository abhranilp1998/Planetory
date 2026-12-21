# Development checklist · interface, science and exploration

Baseline [41df0a3](https://github.com/abhranilp1998/Planetory/commit/41df0a312d2697e9947bb77b7e482cb6c33d02a0) on development/ideas. GitHub runs read-only checks on development pushes. The release workflow remains restricted to main.

## Plan and acceptance

1. Pin a preview without blocking Earth actions, the description or the held target. Check phone, landscape and tablet layouts.
2. Protect the orbit magnification readout. Exercise zoom, reset, dismissal and return through both viewers.
3. Generate shared module revisions. Compare search results through a local upgrade.
4. Run read-only browser checks for development and pull requests.
5. Consolidate the broader regression and motion suites. Save evidence on failure.
6. Improve focus, screen-reader announcements and large-text controls. Check keyboard, touch and reduced motion.
7. Measure sustained phone performance and loading, including interruptions. Distinguish device and simulated evidence.
8. Default to animated close-ups in both viewers. Preserve pause, manual control, reduced motion and the separation of display animation from simulated time.

## Scientific review

9. Review eleven asteroid spin discrepancies, starting with Apollonia, Vienna and Hamburga.
10. Investigate 63 unlinked DAMIT models. Preserve unknowns where a publication cannot be verified.
11. Check measurement, inference and illustration disclosures.
12. Verify meteor dates and year boundaries before changing the annual calendar.
13. Review moon coverage and unknown terrain.

## P3 features

Track measurement provenance, guided journeys, bookmarks and recent destinations, continuous lunar exploration, historical and future positions, tonight's events, surveyed terrain, atmospheric scattering, stellar evolution, galaxy encounters and black hole optics separately. Require a named source or clear illustration label, bounded data and accessible controls for each.

## Findings during implementation

Record reproduction, disposition and remaining checks here. A passing browser emulation does not establish real phone, assistive technology or hosted workflow behavior.

- The touch unit fixture omitted the new rectangle query. Added a protected row and an assertion for placement away from it. Ten Chrome touch journeys passed at 360, 390, 844 landscape, 820 and 1024 px. Desktop Neptune and Uranus zoom, reset and handoff passed in Chrome, WebKit and Firefox.
- A live change to reduced motion initially left Deep Sky turning in Chrome. The shared camera controller now also reconciles motion preferences at draw time. The rotation test tracks actual yaw across zoom, navigation and pause.
- The first Android Andromeda loops with auto-rotation recorded 169–171 animation callbacks per eight seconds and 23–25 gaps over 50 ms. A continuous camera never reaches the static raster pass. Limit the moving pixel budget after repeated slow projections and explicitly pause for the full-detail regression.

## Rotation and study review

A fresh read-only [archive comparison](../../scripts/asteroid-provenance.py) verified all 480 stored JPL periods, 454 DAMIT reference sets and 68 individual model pages. The [eleven differences](rock-followup.md) persist. The 63 DAMIT records with no linked study were verified individually, including the two overlapping rotation cases, Eucharis and Germania. A matching asteroid name alone cannot identify the specific fit.

Apollonia, Vienna and Hamburga have period ratios near 1:2 or 2:1. We use a two-percent tolerance around a factor of two for the explanatory note. This does not establish which solution is correct. The Gaia query returned spin estimates for Vienna (30.910463 h), Lotis (8.952947 h) and Gryphia (1045.1856 h). The other eight entries had no value in the queried field. Gaia and DAMIT playback choices, model IDs, archive flags and the JPL comparison remain separate. The inspector now shows the ratio and how each model period is compressed for playback.

Run `python3 -B scripts/asteroid-provenance.py /path/to/new-empty-cache` to repeat the [JPL](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html), [DAMIT](https://damit.cuni.cz/projects/damit/pages/documentation) and [Gaia](https://gea.esac.esa.int/archive/) checks. The read-only mode fails on changed associations. Review any changes before accepting a new catalog.

## Model evidence

The Overview disclosure and Compare labels share one representation lookup. All three desktop engines opened the twelve outer moons in both viewers and compared the source text, including a deliberately interrupted Titan map. Chrome tested the Miranda and Triton masks with and without WebGL. Neither mask changed the pixels below the detected boundary. That boundary approximates a gap in a packaged map. It cannot certify the spacecraft footprint.

All 74 exoplanet profiles use the same illustration or thermal-model description in their disclosure and source notes. Eighteen orbits have both a catalog axis and a common-mass estimate. In Sources, **Trace this orbit** links the inputs to the studies and allows varying the input bounds. Kepler-32 c gives 0.069314 AU for 8.7522 days and 0.58 solar masses. Reset restores the inputs. The atlas keeps the original 0.09 AU catalog value visible.

## Physical Android run

Android 13, Chrome 160, 491 × 914 CSS px. A separate Chrome tab used browser-protocol touches, a screen wake lock and loopback forwarding. The 1,200-second development run completed 94 visits. Screen-off and both forwarding removals were verified separately. No personal location or external provider was needed.

| View | Visits | Median ms to visible control | Median callbacks per 8 s | Longest frame gap in ms |
| --- | ---: | ---: | ---: | ---: |
| Explorer Earth | 16 | 699 | 684 | 167 |
| Saturn | 16 | 701 | 536 | 89 |
| Deep Sky Earth and Moon | 16 | 636 | 716 | 82 |
| Moon close-up | 15 | 691 | 721 | 33 |
| Andromeda | 16 | 900 | 214 | 198 |
| Thermosphere | 15 | 432 | 530 | 67 |

The checkout changed during this run, including the addition of default motion and adaptation of the moving volume raster. These are diagnostic samples across builds. Andromeda improved initially but remained the slowest scene, with occasional long gaps. Chrome process PSS ranged from 257,132 to 289,551 KiB. Battery temperature ranged from 30 to 36 °C. The device was charging. Arrival time includes the local test connection and ends when the first control is visible. Callback counts do not measure completed GPU draws. The harness subsequently gained explicit zoom assertions, a timeout, and an optional display check.

The panel initially entered ambient mode after Sleep. A temporary Android suppression request then brought it to OFF at brightness 0.0. A phone-local timer releases the request after ten hours. The original always-on preference was restored and the display state was verified again. The later [sleep helper](../../tests/rendering/phone-display.mjs) makes temporary suppression optional. [Automated power tests](../../tests/phone-display.test.mjs) cover a dark panel, ambient mode, timer failure and unexpected brightness with simulated responses. The updated harness has not been rerun on hardware.

The [phone test](../../tests/rendering/phone.mjs) is opt-in. Further checks include a fixed build on a second Android and an iPhone, physical gestures, VoiceOver, TalkBack, trackpad use and manual background and resume. Confirm real provider behavior separately. Never enter personal data during a recorded run.

## Automated checks

Local verification on development/ideas included the following runs. The motion and rendering passes spanned development snapshots. The combined branch rerun included the rapid Info fix.

| Check | Result |
| --- | --- |
| Node tests | 284 passed, including the power mocks |
| Branch suite | All 10 task groups passed on rerun in Chrome, WebKit and Firefox, with pinch gestures in Chrome |
| Rendered catalog | 292 distinct subjects in each of six engine and WebGL combinations. All 1,752 result records matched catalog IDs with no reported errors |
| Exoplanet surfaces | 74 maps compared per engine |
| Navigation | All three engines completed Universe → Moon → Universe and the flight stops. Six planetary systems were dragged in all six rendering combinations |
| Motion | Fine wheel deltas, preview exit, adaptive resolution and nine-scene cadence checks passed in each engine. Main-belt rotation was also checked by comparing canvas pixels before and after Pause |
| Publication | Syntax, regenerated import maps and whitespace checks passed. Workflow YAML parsed locally. The Pages workflow is unchanged |

Desktop Andromeda draws averaged 60 per second in the earlier Chrome sample, 47.6 in WebKit and 37.4 in Firefox. The WebKit timing overlapped other checks. These are diagnostic samples on this host. The timing tests check continued motion and response to input, without enforcing a fixed frame rate. The full historical standard suite was not rerun as one unit after the new features.

## P3 implementation and limits

All eleven entries have a local implementation. Each scientific view identifies the input data or approximation it uses. The interactive views load their larger modules only after selection. The bounds below are part of the interpretation of the display.

| Area | Implemented and exercised | Scope |
| --- | --- | --- |
| Measurement provenance | Sources → Trace this orbit, change inputs, restore | 18 catalog and estimated orbit pairs, including Kepler-32 c |
| Guided journeys | Follow sunlight, pause, step in both directions, exit and recover the original Deep Sky zoom | Five stops. The return view is held within the same Deep Sky document |
| Saved destinations | Save, revisit across viewers, remove, clear, reject an external link, block storage | Up to 40 saved places and 8 tab visits. Catalog pages only |
| Lunar exploration | Globe, marked Tycho, pinch and reverse, drag, keyboard, reset, texture failure | One globe-to-relief transition. An absent globe still permits a relief view |
| Historical and future positions | Pause the solar map on a UTC date and restore live time | [JPL approximate positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html) for 1800–2050. No reconstruction of historical star fields |
| Tonight | Change time and place, reopen events, verify polar dates | [Astronomy Engine](https://github.com/cosinekitty/astronomy) rise and set for the Sun, Moon and five bright planets. Sea-level horizon and approximate refraction. Times use UTC |
| Surveyed terrain | Rotate, change vertical scale and compare the sampled extrema | One region near Tycho. Elevations are relative to a sphere and grid cells can be interpolated |
| Atmosphere | Change elevation and air column, compare with a vacuum | Direct transmission and single scattering at 650, 550 and 450 nm. Clear shell only |
| Stellar evolution | Step, play and pause from main sequence through giant phases | Eight published model stages. The intervals are uneven and the disk radius is compressed |
| Galaxy encounter | Scrub, play, change inclination and inspect the tidal tails | Equal softened core masses and massless tracers in one plane. No gas dynamics or coalescence |
| Black hole optics | Compare zero spin, edge-on and near-polar views | A distant Kerr shadow in vacuum. No accretion model or estimate of a specific object’s spin |

### Reproducing the lunar grid

The [NASA PDS data set](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=LRO-L-LOLA-4-GDR-V1.0) includes the [LOLA LDEM_64 label](https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.LBL). The 2019 v3.1 product has 23,040 samples per row, starting in the north at longitude 0° east. Each signed little-endian integer is half-metres above a sphere of radius 1,737,400 m. The grid can have artifacts near 45° latitude. The [USGS feature entry](https://planetarynames.wr.usgs.gov/SearchResults?Feature+Name=Tycho&Target=16_Moon) and [NASA’s account of the central peak](https://science.nasa.gov/resource/tycho-craters-central-peak-on-the-moon/) provide context.

The [extractor](../../scripts/tycho.mjs) verifies a byte range against the captured checksum, then takes nearest grid samples with longitude spacing corrected for latitude. There are 129 × 129 samples at nominal 900 m spacing. The center value is −2,753.5 m. The relief view interpolates between samples and shades the surface using local slopes. The globe reuses the packaged Moon map. Its annotation marks the location and the close view switches to the elevation grid.

To reproduce from the repository root, choose a temporary path for the range file and use the same path in both commands.

```sh
curl -fL --range 387210240-399052799 https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.IMG -o /tmp/atlas-tycho.bin
node scripts/tycho.mjs /tmp/atlas-tycho.bin
node scripts/update-policy.mjs
node --test tests/experiments.test.mjs
```

### Interpreting the experiments

- [Color of sunlight](../../dist/scattering.js) uses the [inverse fourth-power dependence](https://www.giss.nasa.gov/edu/icp/research/ppa/1997/reyes/) with an illustrative vertical optical depth of 0.1 at 550 nm for the default column. Direct light uses exponential extinction. The sky integrates 32 path samples per viewing elevation. The drawn Sun, brightness curve and three-channel colors are illustrative.
- [Solar evolution](../../dist/evolution.js) uses [Schröder and Smith, Table 1](https://arxiv.org/pdf/0801.4031#page=3). The model uses the same rounded age for two pairs of stages. Time between stages is not proportional to playback time. Tests compare the tabulated luminosities against the radius and temperature scaling.
- [Galaxy encounter](../../dist/encounter.js) follows the restricted approach in [Toomre and Toomre](https://articles.adsabs.harvard.edu/pdf/1972ApJ...178..623T) using illustrative initial conditions. Velocity Verlet integration takes four steps of 0.01 per stored sample with softening length 0.15. The initial separation is six model units. Tests check the barycenter, the closest pass and the independence of core motion from tracer count.
- [Kerr shadow](../../dist/shadow.js) uses the distant-observer impact coordinates of [Perlick and Tsupko, equations 57–58](https://arxiv.org/pdf/2105.07101#page=18). Sampling between the two zero-height endpoints avoids gaps close to the spin axis. At zero spin the radius is √27 in units of GM/c². The dashed circle stays at zero spin for comparison.

## Later findings and next checks

These entries describe the earlier review. The [21 December follow-up](interaction-review.md) records the subsequent fixes, Android retests, outstanding evidence and local upgrade rehearsal. The hosted runs below describe older revisions.

1. **Fixed during implementation.** The original galaxy view clipped tails and aligned stars into rows. The camera now fits the particle extent, with repeatable angular variation in the initial disks. Touch, landscape and keyboard tests exercise the shared controls.
2. **Fixed during implementation.** The global Moon texture may fail independently of the elevation grid. The relief remains available. A test interrupts the image request and checks the fallback. Blocked browser storage leaves bookmarks usable within the current document.
3. **Fixed in the combined run.** Selecting the Moon and immediately pressing Info could open the previous planet’s panel before the hash change was processed. The panel then disappeared. A [regression](../../tests/rendering/development.mjs) issues both actions in one browser task and checks Moon details, focus and Back. It failed before the fix. The action now waits for the requested destination.
4. **Device checks.** The reference Android run now covers sustained galaxy motion and the five interactive studies. Repeat on a lower-powered Android with physical gestures and assistive controls. Verify energy use while unplugged.
5. **Open scientific evidence.** Recheck the 11 period differences and 63 missing study associations when new catalog evidence arrives. Preserve the unresolved labels. Check the next annual meteor calendar separately before applying year-specific windows outside 2027.
6. **Hosted touch regression.** In the [first branch run](https://github.com/abhranilp1998/Planetory/actions/runs/50742544076), Firefox and WebKit passed. Chrome stayed at 420 km after a reduced-motion swipe and tap on Descend. Its other nine task groups passed. The missed action did not recur in 27 local replays. At 390 × 844, the button started below the viewport. In the [instrumented run](https://github.com/abhranilp1998/Planetory/actions/runs/50744314962), the button was visible and unobstructed. It received pointerdown and pointerup but no click. The reason Chrome suppressed the click remains unconfirmed. The test now spaces touch moves 18 ms apart, allows 400 ms to move from the swipe to the button and sends one 80 ms touch. It requires the click, the layer change and the pending satellite state. The Android follow-up passed the rapid swipe sequences in both directions. The old hosted event remains useful evidence for testing missing clicks.
7. **Tablet camera reset.** The second Linux Chrome run timed out while delivering a tap on Reset at 820 × 1180. The first run completed the same journey. The test now uses the flight suite’s 15-second action timeout and checks the globe’s actual return to its initial width before continuing to the Moon. Monitor [development runs](https://github.com/abhranilp1998/Planetory/actions/workflows/checks.yml?query=branch%3Adevelopment%2Fideas) for recurrence.
