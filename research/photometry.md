# What the lightcurves tell us

The eight least certain shapes can each be compared with a sphere using **Diameter only**. The sphere is a visual reference for the JPL effective diameter. **Gaia observations** opens the data rather than another simulation. Select a point to see the observing date, phase angle and reduced G magnitude. The lower chart shows visible reflectance. The shapes are framed separately and have no measured surface features.

## Evidence by object

| Number | Model shown | Evidence and limitation |
| --- | --- | --- |
| [288 Glauke](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=288) | Radar paper hypothesis | [Ostro et al.](https://echo.jpl.nasa.gov/asteroids/ostro%2B2001_glauke.pdf) assumed a 2.5 to 1 elongation. The radar confirmed slow rotation. The tested Gaia fits did worse than a phase-only baseline. |
| [294 Felicia](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=294) | Lightcurve illustration | [0.15 ± 0.01 mag in 2023](https://mpbulletin.org/issues/MPB_50-4.pdf#page=18). The free fit reached the equal-short-axes limit. |
| [358 Apollonia](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=358) | Experimental ellipsoid | The [25.304 h apparent period](https://minplanobs.org/MPB/issues/MPB_51-2.pdf#page=10) motivated a second trial alongside JPL's 50.6 h. Both fit the data. The shorter period gave a smaller error and similar axes. |
| [379 Huenna](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=379) | Lightcurve illustration | [0.07–0.12 mag](https://pmc.ncbi.nlm.nih.gov/articles/PMC7243826/). The [moon](https://doi.org/10.1051/0004-6361/202451124) can contribute to unresolved photometry. |
| [422 Berolina](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=422) | Lightcurve illustration | [0.06–0.16 mag](https://pmc.ncbi.nlm.nih.gov/articles/PMC7243826/). Height was unstable across refits. |
| [457 Alleghenia](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=457) | Lightcurve illustration | [0.20 ± 0.02 mag](https://mpbulletin.org/issues/MPB_42-1.pdf#page=30). Several fitted heights reached the allowed bound. |
| [465 Alekto](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=465) | Lightcurve illustration | [0.12 ± 0.02 mag](https://ui.adsabs.harvard.edu/abs/2013MPBu...40...33P/abstract). An ellipsoid cannot reproduce the three unequal peaks. |
| [469 Argentina](https://abhranilp1998.github.io/Planetory/cosmos.html#sol?belt=469) | Lightcurve illustration | [0.12 mag for the 17.573 h solution](https://adsabs.harvard.edu/pdf/2021MPBu...48...50C#page=3). Competing rotation hypotheses remain. |

For the six illustrations, we use the [equatorial projected area relation](https://doi.org/10.1088/0004-6256/147/3/56) a/b = 10^(0.4 Δm), with uniform albedo, equal short axes, no phase enhancement and the indicated amplitude (upper endpoint for a range). Real aspect, phase and surface variations break these assumptions. Only a contrast in projected areas is being illustrated. The polar axis is unconstrained.

## Experimental check

[ESA Gaia DR4](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_observation.html) supplied 4,069 CCD rows. We kept one median per visit with usable reduced photometry, giving 487 visits. The phase angle field uses radians despite the column metadata. The plot converts it to degrees. These are distance-corrected brightnesses, not a folded rotation curve. We did not interpret Gaia angular extents as radii because of [resolution and projection biases](https://gea.esac.esa.int/archive/documentation/GDR4/Data_analysis/chap_cu4sso/sec_cu4sso_QAV/ssec_cu4sso_QCcentrfit.html).

[Full validation table](gaia-fit-check.csv) · [Analysis code](../scripts/check-photometry.py)

We approximated viewing direction with the Sun-observer bisector at the asteroid and fit projected ellipsoid area plus a linear phase function, with robust loss. We approximated the Sun by the barycenter when correcting light time. Rotation was searched near the listed trial periods. An axis search starts from 120 directions. Five interleaved groups hold out visits in turn, keeping observations within a day together. The comparison is mean absolute error in magnitudes against an independently fitted linear phase-only model. Spans are ranges across the five refits and the all-data fit, not confidence intervals.

Apollonia's 25.31 h trial gave 0.0252 mag validation error compared with 0.0514 for the baseline and 0.0366 for the longer period. Both axis ratios stayed within spans of 0.06 for the short trial. We display its rounded 1 × 0.87 × 0.75 proportions as an experiment. The same folds informed model selection, so these descriptive errors do not independently establish the solution. No unique pole, phase or published shape is claimed. This simplified check is separate from the [Gaia team's inversion](https://gea.esac.esa.int/archive/documentation/GDR4/Data_analysis/chap_cu4sso/sec_cu4sso_processingsteps/cu4sso_shapes_and_rotations.html).

Run the [survey retrieval](README.md) first. With NumPy and SciPy available, run `python3 scripts/check-photometry.py /path/to/cache` to regenerate the validation table without modifying the displayed shapes.
