# Black holes and their EHT comparisons

## Findings

| ID | Severity and scope | Baseline evidence and cause | Expected behavior and implementation | Verification and limitations |
|---|---|---|---|---|
| BH-01 | P1 · Sagittarius A* and M87*, WebGL 2, software and chart previews | Two pinches interrupted the tilted flow on Sgr A*. An incorrect sign gave the disk’s north vector a dot product of 0.990 with its normal at 49° and 0.559 at 17°. An additive curve illuminated both shadows independently of gas. Similar spiral textures obscured each source’s character. | Preserve an orthonormal disk through all rotations. Derive light only from intersections with emitting gas. Both renderers now use the corrected basis, distinct correlated gas fields, source-specific beaming and different display tempos. The ray table fits a 2,048-pixel texture limit. | Implemented. Basis, zero-emission behavior, temporal variation, reset, camera turns, zoom, archive return and GPU/software image comparisons passed locally. Profiles remain artistic interpretations in a non-spinning spacetime. |
| BH-02 | P2 · Black hole info, Scale, Credits, Full image | Rounded ring diameters omitted published uncertainties. Shared text did not explain the different variability times, the assumed viewing angles or changes between EHT epochs. | Show the measured 2017 ring diameters and uncertainties, label reconstructions, describe model assumptions and link the 2018 comparison and jet study. Preserve observation dates separately from release dates. | Implemented. Catalog and scale tests passed. Opened both archive images and both info panels locally. The animation does not predict a later observation. |

## What the evidence supports

**Sagittarius A\*.** The [EHT analysis of the 2017 data](https://arxiv.org/abs/2311.08680) gives a ring diameter of 51.8 ± 2.3 microarcseconds, a 68% credible interval. Its thick ring has modest azimuthal asymmetry. [ESO’s 2022 release](https://www.eso.org/public/news/eso2208-eht-mw/) explains how the short timescale complicates imaging. [Full image](https://www.eso.org/public/images/eso2208-eht-mwa/) shows an average of reconstructions. The model uses broken, changing patches, with a 49° display tilt from the line of sight. Positions of individual bright knots, their colors and trajectories are illustrative.

**M87\*.** The [EHT’s first analysis](https://arxiv.org/abs/1906.11238) gives 42 ± 3 microarcseconds. The [2017 reconstruction released in 2019](https://www.eso.org/public/images/eso1907a/) has a bright southern arc. The [independent April 2018 observation](https://eventhorizontelescope.org/M87-one-year-later-proof-of-a-persistent-black-hole-shadow) found a similar size and a roughly 30° shift in peak brightness. The model favors a compact, slowly varying southern crescent at reset. Its 17° tilt assumes the disk axis shares the [jet’s inclination](https://www.aoc.nrao.edu/~cwalker/M87/Walker_etal_2018_M87_ApJ_855_128.pdf). The jet itself is omitted at this scale.

Both existing archive images credit the EHT Collaboration via ESO under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Orange encodes reconstructed radio brightness at 1.3 mm during April 2017. Each image fits its own frame. Their displayed sizes cannot be used to compare angular or physical diameters. Neither image is a frame of the animation.

## Model boundaries

The ray table integrates the Schwarzschild null-ray equation in inverse radius, using horizon radii as the unit of length. The critical impact parameter is 3√3/2 in these units. The code tests two thin-plane intersections, including foreground emission on paths where the background is captured. Removing the emitting material now leaves no luminous outline. The inner fade includes an illustrative plunging region inside the last stable circular orbit. The model omits spin, radiative transfer, magnetic fields and higher-order images. It does not fit the EHT data or reproduce its angular resolution.

The [orbital times discussed by ESO](https://www.eso.org/public/news/eso2208-eht-mw/) range from minutes at Sgr A* to days or weeks at M87*. The 10 and 46 second animation cycles use different compression factors so both flows are visible. They have no common physical clock. Disk angle still moves both views to about 6° above the disk. The software cache discards one former float layer, saving four bytes per rendered pixel.

## Local verification

Run `node --test tests/black-holes.test.mjs tests/volumes.test.mjs tests/remnants.test.mjs`. From an isolated copy of `tests/rendering` with the corresponding `dist`, run `node lenses.mjs chrome firefox webkit` and repeat with `SOFTWARE=1`. Set `PAGES=1` to use the public site or `REQUIRE_GPU=1` to fail when no shader runs.

The local Chrome, Firefox and WebKit comparisons sampled both sources at reset, the preset and an oblique pose. The largest mean absolute premultiplied RGB difference between the shader and software was 0.086 per 8-bit channel at 448 × 448. In separate runs with WebGL disabled, both models still rendered and responded to controls. WebKit simulated unavailability by refusing WebGL contexts. The screen tests also opened and closed Full image, zoomed, dragged and verified a return to the model.

| Chrome, reduced motion at 1024 × 760 | Before vs revised | Disk angle vs reset | Full image vs reset | After archive return vs reset |
|---|---:|---:|---:|---:|
| Sagittarius A* | 60.57 | 32.73 | 75.64 | 0.00 |
| M87* | 61.28 | 33.81 | 49.98 | 0.02 |

Values above are mean absolute RGB differences over a 310 × 310 screen crop at (510, 200), on a 0–255 scale. They check visible changes and restoration. Scientific validity comes from the stated physical assumptions and observational sources. A separate simulated Chrome touch run at 320 × 640, DPR 2, opened both presets, archive views and info panels. Physical mobile devices and live deployment were outside these local checks.
