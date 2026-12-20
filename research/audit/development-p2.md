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
