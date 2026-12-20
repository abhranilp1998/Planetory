# Development checklist · interface, science and exploration

Baseline [41df0a3](https://github.com/abhranilp1998/Planetory/commit/41df0a312d2697e9947bb77b7e482cb6c33d02a0) on development/ideas. Work and tests stay local. The release workflow remains restricted to main.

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

The [phone test](../../tests/rendering/phone.mjs) is opt-in. Further checks include a fixed build on a second Android and an iPhone, physical gestures, VoiceOver, TalkBack, trackpad use and manual background and resume. Confirm real provider behavior separately. Never enter personal data during a recorded run.

## Automated checks

The local branch command exercised startup and recovery, Quick jump, a simulated older catalog map, orbit paths and touch navigation. The new accessibility and rotation checks also passed individually in Chrome, Firefox and WebKit. The motion suite passed in Chrome. Eight representative subjects ran in both Chrome rendering modes and 74 exoplanet maps were compared. The local YAML check verifies parsing. No hosted checks have run for these local commits.
