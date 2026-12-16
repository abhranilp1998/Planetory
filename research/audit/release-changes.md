# Orbital Atlas changes since v1.2.0

This review covers [v1.2.0 through 07ceea9](https://github.com/abhranilp1998/Planetory/compare/v1.2.0...07ceea9), checked on 17 December 2026 IST. The tag resolves to `8464b0b`. The comparison spans 36 commits, including work before the product audit began at `2017e41`. The [release checks](release-verification.md) cover the subsequent corrections, interaction tests and measurements.

## What changed for visitors

**Four new supernova remnants.** The [Supernovae collection](https://abhranilp1998.github.io/Planetory/cosmos.html#supernovae) adds Cassiopeia A, SN 1987A, the Crab Nebula and Tycho’s remnant. Turn the models, replay illustrated explosions and compare them with credited telescope images. The [NASA-derived samples](../remnants.md) include reconstructions and simulations of selected structures. Lightweight previews remain visible during slow detail downloads.

**More precise navigation.** Earth remains home. Hover or hold a visible orbit to identify its body, open details or follow it. [Orbit targeting](orbit-focus.md) tracks the selected arc or disk through changes of scale. Overlaps respect visual depth. Zoom can continue past the guide stops, and atmospheric descent stays optional. Wheel input follows the sky, article or horizontal strip under the pointer. [Scrolling updates](scrolling.md) also cover reversal, touch, keyboard focus, reduced motion, flight and inspector controls.

**Finding and reading entries.** Quick Jump distinguishes hosts from systems, galaxies from black holes and names from catalog numbers. It recognizes all 101 chart HIP numbers and links directly to atmospheric layers, solar layers and wind readings. A failed search import can retry. Phone Contents sections collapse, compact layouts keep controls reachable and bright close-ups have stronger text contrast. Feedback links point to the relevant entries.

**Earth, planets and moons.** Globe rendering handles longitude seams and texture upload limits. [Mars](planet-quality.md) gains optional, exaggerated relief shading from MOLA topography. Data Saver skips optional layers. Failed flight startup offers recovery. [Kolkata street rendering](ground-quality.md) restores signs and filters paving without WebGL. [Outer moon close-ups](moon-coverage.md) use viewport crops, clearer relief and better highlight handling. Miranda and Triton identify missing polar coverage. The gallery shares in-flight requests, retains visible maps and recovers from interrupted loads.

**Stars and exoplanets.** [Five stellar profiles](science.md) were corrected. The [stellar review](stellar.md) traces chart data to Hipparcos, adds 16 historical companion directions and compares relative disk sizes for Capella, Menkalinan and Castor. Capella’s comparison supersedes the earlier single-disk description. [Stellar rendering](star-quality.md) reduces clipped highlights and repeated patterns and revises pulsar beams. The [74 exoplanet profiles](exoplanets.md) distinguish radius uncertainties, adopted host parameters and sources. Eighteen modeled orbits across Kepler-32, Kepler-90 and Kepler-186 now use a consistent stellar mass within each system. Published fits remain available.

**Asteroids and meteors.** [Rock rendering](rock-quality.md) improves close-up sampling, restores consistent materials across four shared entries and corrects shading at collapsed and very short edges. The renderer covers isolated gaps sampled on Prymno and Modestia while preserving the source meshes. The [belt review](asteroids.md) distinguishes missing studies, alternative poles and conflicting rotation periods. All [nine meteor showers](meteors.md) now use peak radiant directions, season guidance and simulated trail inspection that also works while paused.

**Galaxies, clusters and black holes.** Twelve of the 15 [galaxy volumes](galaxies.md) gained more specific structures. Cluster detail follows the available catalog. [Sagittarius A* and M87*](black-holes.md) have corrected disk geometry, adjustable inclination and clearer links to observations. Both rendering paths use a nonrotating black-hole model. Gas, depth, color and apparent motion remain illustrative.

**Data freshness and privacy.** [Solar wind readings](../../dist/observations.js) age out of the recent state after 15 minutes, including on tab return. The archive fallback stays labeled. Flight rounds device fixes to 0.01° before use and handles unavailable location services. Manual targets retain greater precision. [Map providers](../../README.md#earth-flight-and-atmosphere-guides) can receive the requested area and IP address. Google receives the simulated viewpoint only after an explicit action.

## Counting the release

Direct imports of the two committed catalogs show **287 → 292 Deep Sky records**, with no removed IDs. Four remnant destinations and their collection account for the increase. The Veil Nebula was already present. The count includes charts, collections and diagrams.

The [inventory](inventory.md) separates 82 planets, 123 stellar entries, 15 systems, 15 galaxies, 15 moons and six dedicated asteroid views from other records. The 480-object belt overlaps four dedicated views. Including the two Martian moons, [488 rock presentations](rock-quality.csv) cover 484 distinct bodies. Earth tiles, the solar guide, transit demonstrations, Night Sky, Kolkata scenes and the belt were already available in v1.2.0.

## Publication and dependencies

| Check | Evidence at the review cutoff |
| --- | --- |
| GitHub Pages | [Push workflow 49915195969](https://github.com/abhranilp1998/Planetory/actions/runs/49915195969) succeeded at `07ceea9`. Its published directory is identical to `6600891`, tree `a3eb9d65d3c0ddc347e6b821aa1e1e9891924dfe`. The last commit changed the camera test and audit notes only. |
| Public verification | The [verification log](verification.md#asteroid-close-ups-and-final-model-sweep) records 254 local Node tests and 1,183 matching public response bodies including revision URLs. Settled Chrome Metal and WebGL-disabled runs matched 1,752 sampled luminance hashes across 292 routes after the test began waiting for Mercury’s preview. These are sampled frames, with additional targeted Firefox and WebKit coverage. |
| GitHub Release | [v1.2.0](https://github.com/abhranilp1998/Planetory/releases/tag/v1.2.0) was the latest published release at this check, with no separately uploaded assets. The [workflow](../../.github/workflows/pages.yml) deploys Pages only. Tag creation, release publication and verification of any release download are separate actions. |
| Site size | The committed `dist/` directory grew from 1,030 files and 45,209,081 bytes to 1,062 files and 53,682,124 bytes. These totals include optional assets loaded on demand. |
| Tooling | The static site still needs no package installation. CI uses Node 24 for syntax and unit tests. [Browser tests](../../tests/rendering/package-lock.json) still use Playwright 1.66.0 and pngjs 7.0.0. The [remnant rebuild](../remnants.md) separately uses draco3d 1.5.7 and Sharp 0.34.5. Python scripts support source comparisons. No dependency lockfile or workflow revision changed in this range. |

## Open issues and release limits

The [issue register](README.md) documents fixes for the identified P0 defects. A GitHub search returned no open issues or pull requests at the cutoff. The following uncertainties remain.

* **P1 · Reproduction and responsiveness.** The original Titan loss and a transient stylesheet HTTP 503 have no confirmed root cause. Recovery and later public runs passed. Firefox showed variable wheel cadence. Software rendering can be expensive and detail temporarily softens during motion. Physical phone, tablet, trackpad and long-session memory checks remain open.
* **P1 · Scientific limits.** Terrain on unresolved worlds remains illustrative. Some stellar systems still share a disk. The two chart offsets flagged at the cutoff were subsequently [corrected](release-deepsky.md). The coordinates remain fixed at J2000. The 18 revised axes are model estimates. Of 454 DAMIT entries, 63 lack linked studies. Eleven belt periods differ from JPL by over 1%. Two source meshes retain open boundaries. No new observations fill the missing polar regions.
* **P2 · Coverage.** Screen-reader behavior, enlarged text, extreme conjunctions, full contrast coverage and complete asset licensing review need further work. Browser suites run separately from CI. External feeds, map providers and CDN caches can vary. Legacy named asset revisions still require manual attention.
* **P3 · Future work.** The [roadmap](roadmap.md) records proposals only. Separate comet exploration and a comprehensive dwarf-planet catalog remain outside this build.
