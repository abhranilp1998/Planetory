# Stellar identity and companions · 17 December 2026

These P1 findings extend [VIS-02](README.md) and the [spectral classification review](science.md). The comparison baseline is `08d074a`. Local tests below cover the updated code. Publication checks belong to the deployment record.

## STEL-01 · Alpha Centauri

The two catalog positions were separate destinations. The scene assumed the companion ID always ended in `-b`, so selecting Rigil Kentaurus did not show Toliman. Both entries also fell into one display color bin. Keep the two existing HIP records, join them by ID, and compare their projected disks in Deep Sky. The independent Explorer globe continues to show one star.

[Kervella et al.](https://arxiv.org/pdf/1610.06185) observed the pair on 23, 27, 29 and 30 May 2016 with VLTI/PIONIER. The paper gives G2 V and K1 V classifications and radii of 1.2234 ± 0.0053 and 0.8632 ± 0.0037 solar radii for the same assumed parallax. The displayed diameter ratio is 0.7056. The distance between the disks is compressed, with illustrative orientation and no orbital epoch. [Proxima](https://cdn3.eso.org/public/announcements/ann16089/) lies far outside the close pair. It remains a separate destination.

Implemented explicit companion references, reciprocal navigation, fitted radii, a centered two-star composition and a continuous visual palette across the chart data. The [HYG v4.0 extract](../../dist/bright-stars.js) by David Nash retains its [CC BY-SA 4.0 attribution](https://creativecommons.org/licenses/by-sa/4.0/). Its B−V values of 0.71 and 0.90 now lead to visibly different tints. RGB values are editorial approximations. Unresolved sources can include the light of multiple stars. Detailed profiles with existing individual palettes retain them.

The first integration clipped 59 pixels of Toliman at both tested widths. After recentering the scene, the projected radii in CSS pixels were 159.96 and 112.86 on desktop, 79.66 and 56.20 in phone emulation. Tests checked projected bounds, visible pixels on both disks, a warmer secondary, desktop drag and recenter, and a mouse click or touch tap on the companion label. All twelve local combinations passed.

## STEL-02 · Rapid rotators

The existing shape fits were used to infer a brightness gradient from flattening alone. The new rendering uses published pole and equator temperatures from the respective fits. Each object’s information includes the fit and source. These values depend on the selected model and inclination.

| Star and model | Pole (K) | Equator (K) |
|---|---:|---:|
| [Vega, Monnier et al., model 3](https://arxiv.org/pdf/1211.6055#page=13) | 10,070 ± 90 | 8,910 ± 130 |
| [Altair, Monnier et al., free β](https://arxiv.org/pdf/0706.0867#page=11) | 8,450 ± 140 | 6,860 ± 150 |
| [Achernar, Domiciano de Souza et al.](https://www.aanda.org/articles/aa/pdf/2014/09/aa24144-14.pdf#page=9) | 17,124 | 12,673 |
| [Regulus, McAlister et al.](https://arxiv.org/pdf/astro-ph/0501261#page=44) | 15,400 ± 1,400 | 10,314 ± 1,000 |

WebGL and software use the Planck radiance ratio at 640, 540 and 460 nm, compressed with a display exponent of 1/2.2. A smooth interpolation in squared normalized polar height anchors the gradient to the body as the camera moves. These three wavelengths, the interpolation and the exposure are visual choices. They omit bandpass integration, line blanketing and detailed atmosphere models. Pole-on versus equator-on central pixel tests confirm the gradient on all four stars. The rendered surface features remain procedural.

## STEL-03 · Hot stars and renderer agreement

Naos and Rigel shared strong, large convection structures with cool giants. [Cantiello et al.](https://arxiv.org/abs/0903.2049) discuss subsurface convection in hot massive stars and its possible surface signatures. The models provide no resolved visible-light texture here. The atlas reduces granulation contrast on O/B profiles, suppresses solar-style active sites there and retains smaller irregularities. Betelgeuse keeps stronger large-scale structure. Neither spot locations nor stellar rotation rates are observational time series.

Both paths now share the main granulation field and dark lanes. The software corona has a density falloff sensitive to envelope type, with a fade at the raster boundary. It still samples fewer depths. The existing pixel test averages absolute premultiplied RGB differences across channels and divides by projected disk area. In the first pass over 123 stellar entries at two angles, Chrome’s mean difference fell from 26.45 to 22.44 levels. Naos went from 32.51 to 22.11 and Vega from 20.98 to 11.71. Proxima worsened from 32.28 to 34.62. The paths still differ in active regions and extended gas. No threshold was relaxed. Comparing images measures agreement between implementations, with no implication of a calibrated observation.

## STEL-04 · Cool dwarf surface disagreement

The first pass increased renderer disagreement on Proxima, TRAPPIST-1 and Barnard’s Star. At 108 pixels the mean error inside Proxima’s disk rose from 24.56 to 28.49 levels while the outer shell improved. Two causes were isolated. The granulation frequency tracked the size of each renderer’s internal buffer, so identical views sampled different features. Broad dark patches outside the modeled prominence sites were also exclusive to WebGL.

Both renderers now interpolate between fixed granulation bands in the rotating body frame. They share the broad active-region noise field. Small previews limit unresolved frequencies and the software path skips weak patches at contrast settings of 0.1 or less. These changes are common to the stellar materials. Dark regions remain illustrative, with no observational claim about their location.

The local comparison used the same test, camera angles and thresholds before and after this follow-up. Mean area-normalized RGB differences decreased for each of the 246 sampled stellar views in each engine.

| 108 px fixture | First pass | After follow-up |
|---|---:|---:|
| Chrome, all stars | 22.44 | 17.33 |
| Firefox, all stars | 22.17 | 17.02 |
| WebKit, all stars | 23.66 | 18.55 |
| Chrome, Proxima Centauri | 34.62 | 17.63 |
| Chrome, TRAPPIST-1 | 35.28 | 16.58 |
| Chrome, Barnard’s Star | 34.38 | 17.25 |

A further 336-pixel Chrome comparison of ten stars at both angles reduced the mean from 22.21 to 14.34. Visual inspection confirmed corresponding dark regions on all three cool dwarfs. A new CPU regression checks coincident pixel centers at 187 and 209 pixels and isolates the dark regions from prominence sites. Previously, corresponding channels differed by up to 126 levels. They now match exactly within this band.

The remaining difference is concentrated outside the disk. The software shell still approximates the shader’s depth integration. Blending two bands and sampling active regions can add CPU work at intermediate resolutions. These checks measure image consistency and do not establish sustained frame rates on mobile hardware.

## Reproduction

Run `node --test tests/stellar-science.test.mjs tests/stellar-geometry.test.mjs` from the repository root. From `tests/rendering`, run the following with the existing Playwright dependencies installed.

```sh
node stellar-pair.mjs chrome firefox webkit
node run.mjs chrome firefox webkit
node compare.mjs chrome firefox webkit
```

The local matrix used Chrome 159 on Metal, Firefox 162 and WebKit 27.2, each with WebGL available and then unavailable. WebKit’s fallback simulated context creation failure. The pair test used 1280 × 800 and 390 × 844 with reduced motion. The latter emulates touch. Physical phones were not tested. Direct renderer comparisons used two 108-pixel fixtures per body and renderer. Larger Chrome captures of Achernar, Regulus, Vega, Naos and Betelgeuse were visually inspected before and after. The test suite does not establish observational fidelity for every star or rule out artifacts at every scale.

## Performance and regression criteria

The follow-up [local pixel snapshot](p1-renderers.csv) includes 220 objects on four paths with WebGL enabled and disabled. Chrome, Firefox, WebKit and SwiftShader each improved their mean absolute error in every one of 246 stellar poses relative to the intermediate shader. SwiftShader averaged 22.59 before and 17.49 after. The renderer agreement test now rejects stellar errors of 35 and above, or 26 and above for the three affected cool dwarfs. The previous bound was 46. Individual stellar profiles still share a renderer and the colors are illustrative.

In an alternating Node 26 CPU microbenchmark on the Apple M4, each size used 10 warm-up and 50 timed draws per version, cycling Proxima, TRAPPIST-1, Rigil Kentaurus, Vega and Betelgeuse. Median times in milliseconds for the software pixel function alone rose from 0.55 to 0.61 at 108 px, 2.97 to 3.72 at 256 px, 4.99 to 6.39 at 336 px, and 9.42 to 11.58 at 460 px. This excludes canvas upload, compositing, animation and other scene work. Performance on mobile processors remains unmeasured.

Use a new results directory for each mode. With STARS_ONLY=1, run.mjs and compare.mjs use the 123 stellar profiles and the real Deep Sky entry document. PAGES=1 selects the same subset on the public site. Leave both flags unset for the full local renderer and Earth compositor tests.

## STEL-05 · Hipparcos component solutions

**P1, 101 named chart entries.** A single catalog row and one rendered disk could imply a single star. The HYG link alone did not identify the fit or distinguish an individual component from a system. The [chart comparison](hipparcos.csv) includes the archive fields and a position diagnostic for each star. The SIMBAD query returned an unavailable page during this review. We retrieved the [ESA Gaia Archive](https://gea.esac.esa.int/archive/) table `public.hipparcos` on 16 December 2026 UTC. This is the original 1997 Hipparcos catalog served through ESA. It is a historical check on the source fields, independent of the bundled HYG file. It provides no new Gaia astrometry.

All 101 V magnitudes, B−V indices and source spectral strings matched. That agreement does not validate the current spectral class of every individual component. The more specific [spectroscopy overrides](science.md) remain. See [ESA's field definitions](https://hipparcos-tools.cosmos.esa.int/pstex/sect2_01.pdf#page=24). H58 counts components of an entry, H59 identifies the solution family and H61 describes fit quality. In the 17 two-component entries, 15 were graded A, one B and one C. Quality applies to the historical fit. A component fit does not prove a gravitationally bound system. An H58 of 1 cannot establish singleness either. The two bright Alpha Centauri components each occupy a separate linked entry.

The first review identified these 17 cases in the notes and profile facts. STEL-06 and STEL-07 below add comparisons and change which disks are shown. The 37 nonblank H59 solutions include 20 component fits (including three linked entries), nine orbital, five acceleration and three stochastic fits. Every star has its own ESA catalog link. The browser checks exercise the atlas links, without opening all external services. The [Castor record](https://hipparcos-tools.cosmos.esa.int/cgi-bin/HIPcatalogueSearch.pl?hipId=36850) was also checked directly.

| Entry | Evidence and interpretation |
|---|---|
| [Arcturus](evidence/p1-arcturus.png) | [Lacour et al.](https://www.aanda.org/articles/aa/pdf/2008/26/aa09611-08.pdf#page=8) found no evidence for the proposed companion in infrared interferometry. The A grade on the historical solution does not confirm the companion. |
| Castor | [Torres et al.](https://arxiv.org/abs/2210.16322) describe three pairs. Deep Sky now compares Aa and Ba. |
| Mizar | [Mamajek et al.](https://arxiv.org/pdf/0911.5028#page=3) describe two pairs. The single disk stands in for this quadruple and excludes Alcor. |
| Algol | [Baron et al.](https://arxiv.org/abs/1205.0754) resolve the triple. The illustration represents the hot eclipsing primary. |

As a screening check, propagate the J1991.25 Hipparcos directions linearly for 8.75 years using the tangent-plane proper motions. Compare with the rounded HYG J2000 positions, accounting for the cosine of declination. All except two are within 3 arcseconds. HIP 71681 and HIP 71683 differ by 14.93 and 17.43 arcseconds respectively. This calculation ignores orbital accelerations, perspective and correlated errors. These are the original raw-extract results. [STEL-11](release-deepsky.md) subsequently traced the discrepancy and corrected the two chart positions using a published orbit, retaining the raw data. The chart remains unsuitable for precision astrometry.

Run `python3 scripts/hipparcos-review.py /tmp/atlas-hip.csv --download` to refresh and compare. Omit the download flag to reuse a saved response. The script writes the comparison and the compact H58/H59/H61 lookup for records with nonblank H59. Use `node --test tests/hipparcos.test.mjs` for offline checks. From tests/rendering, `node hipparcos.mjs chrome webkit firefox` exercises the chart profiles at 320 × 640. Other multiple systems still require component-by-component literature checks.

## STEL-06 · Historical double-star directions

**P1 · Verified locally and [on Pages](verification.md#orbit-navigation-and-system-models).** The original solution flags explained the single disk but did not show where Hipparcos placed the second source. Recovered [the 17 rows](stellar-pairs.csv) from the [ESA Gaia Archive](https://gea.esac.esa.int/archive/) on 16 December 2026 UTC. The 1997 Hipparcos catalog gives a historical fit at J1991.25. The image is a rendering of these measurements, independent of the chart's rounded J2000 positions. No telescope image was copied.

```sql
SELECT hip,ncomp,qual,m_hip,theta,rho,e_rho,dhp,e_dhp
FROM public.hipparcos
WHERE hip IN (9640,25930,26727,36850,41037,42913,50583,54061,60718,
              65378,68702,69673,72105,78401,84012,86228,93506)
ORDER BY hip
```

The [ESA definitions for H62–67](https://hipparcos-tools.cosmos.esa.int/pstex/sect2_01.pdf#page=28) specify brighter then fainter in Hipparcos light. The angle points from the first source to the second, counterclockwise from north on an east-left sky. The listed separation and magnitude errors are standard errors. The fitted bright-to-faint flux ratio is 10 raised to 0.4 times ΔHp. Equal-sized symbols keep brightness distinct from radius. Quality grades describe the fit, as summarized in [Perryman’s catalog summary](https://assets.cambridge.org/97805215/14897/excerpt/9780521514897_excerpt.pdf#page=6). They cannot confirm physical binding or count all members.

| Object | HIP | Letters | Angle | Separation (arcsec) | Grade |
|---|---:|---|---:|---:|---|
| Almach | 9640 | AB | 63° | 9.576 | A |
| Mintaka | 25930 | AD | 140° | 0.267 | A |
| Alnitak | 26727 | AB | 164° | 2.419 | A |
| Castor | 36850 | AB | 76° | 3.124 | C |
| Avior | 41037 | AB | 132° | 0.463 | A |
| Alsephina | 42913 | AB | 5° | 0.736 | A |
| Algieba | 50583 | AB | 124° | 4.581 | A |
| Dubhe | 54061 | AB | 270° | 0.672 | A |
| Acrux | 60718 | AB | 113° | 4.102 | A |
| Mizar | 65378 | AC | 152° | 14.431 | A |
| Hadar | 68702 | AB | 234° | 0.871 | A |
| Arcturus | 69673 | AB | 198° | 0.255 | A · excluded, see STEL-05 |
| Izar | 72105 | AB | 341° | 2.867 | A |
| Dschubba | 78401 | AB | 344° | 0.131 | A |
| Sabik | 84012 | AB | 251° | 0.466 | A |
| Sargas | 86228 | AB | 315° | 6.465 | B |
| Ascella | 93506 | AB | 273° | 0.404 | A |

Deep Sky shows 16 compact projections. Star info adds a calibrated map and a common angular scale retained across stars in the same document. At that scale 16 arcseconds span 100 SVG units. The [Dschubba capture](evidence/stellar-webkit-dschubba-common.png) illustrates merging symbols. These are drawn marker sizes, independent of telescope resolution. Letters refer specifically to H62, including AC for Mizar and AD for Mintaka. The diagrams remain fixed as the illustrative 3D scene turns. They cannot establish line-of-sight depth, current positions or an orbit. Each fit still requires independent scrutiny against later observations. Arcturus stays in the evidence file without adding a second symbol.

## STEL-07 · Relative stellar radii

**P1 · Verified locally and [on Pages](verification.md#orbit-navigation-and-system-models).** The Deep Sky renderer painted one object per chart entry even for systems with published component radii. The scene and its model previews now compare two disks in each of these systems. Only the relative diameters are calibrated from these fits.

| System | Radii in solar units | Interpretation |
|---|---|---|
| [Capella](evidence/stellar-firefox-gl-320-capella.png) | Aa 11.98 ± 0.57 and Ab 8.83 ± 0.33 | [Torres et al. 2015](https://arxiv.org/abs/1505.07461) derive about 4970 K and 5730 K. The larger giant is the cooler one. |
| Menkalinan | A 2.762 ± 0.017 and B 2.568 ± 0.017 | [Southworth et al.](https://arxiv.org/abs/astro-ph/0703634) fit β Aurigae's eclipses. The smaller star is about 93% as wide. |
| [Castor](evidence/stellar-chrome-gl-320-castor.png) | Aa 2.089 ± 0.005 and Ba 1.648 ± 0.011 | [Torres et al.](https://arxiv.org/pdf/2210.16322#page=10) constrain individual members of two subsystems. Four other stars are omitted. The historical Hipparcos AB fit concerns the subsystems. |

Both disks turn with the same camera in depth order. The initial Castor comparison follows the old AB direction for illustration. Spacing is compressed for inspection. The other viewing angles, surface patterns, tints and spins are illustrative. There is no orbital epoch, live eclipse prediction or inference of size from brightness. The ordinary chart, list portraits and Explorer use single representatives. No new catalog entries were created. WebGL reuses one drawing buffer and crops each viewport. Software rendering reuses at most two detail buffers to avoid continually reallocating for unequal radii.

Run `node --test tests/{science,hipparcos,stellar*}.test.mjs` and, from tests/rendering, `node stellar-companions.mjs chrome webkit firefox`. The local checks verified 16 directions, separations, common scale, return to fitted scale and removal of the diagram on Arcturus at 320 × 640. They checked visible pixels on both sides of each disk, the clear gap and Capella's changing projection on drag and reset at 1280 × 800. All three browsers passed with WebGL and the software fallback. The WebKit fallback simulates unavailable contexts. The phone viewport uses emulated touch. Screenshots caught a global 18 px icon rule shrinking the diagram and a narrow layout placing text over the star. The diagram now sizes independently and the smaller portrait layout reserves space for the controls. Physical phones remain untested.
