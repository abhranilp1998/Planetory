# Transiting planets · 17 December 2026 IST

The baseline was [08d074a](https://github.com/abhranilp1998/Planetory/commit/08d074a). The [register](register.csv) lists the planetary papers under each atlas ID. The four reference columns in [planet-studies.js](../../dist/planet-studies.js) give the exact mapping. The 14 host entries use the same ordering of systems as the query. Stellar parameters come from the shortest-period planet’s row in each system.

## SCI-03 · P1 · Reconcile host data and show uncertainty

The older code used separate sources for the TRAPPIST-1 and Kepler-186 host profiles, illumination, transit silhouettes and the twelve generated systems. In particular Kepler-186 used 0.52 solar radii and 3881 K, a combination absent from the selected composite rows. Those rounded values affected received light and transit depth. The atlas now consistently uses the inner planets’ fit from [Quintana et al. 2014](https://ui.adsabs.harvard.edu/abs/2014Sci...344..277Q/abstract), 0.472 solar radii, 3788 K and 0.478 solar masses. The alternative outer-world row gives 0.523, 3755 K and 0.544. For TRAPPIST-1 the adopted stellar radius changed from 0.12 to 0.1192 solar radii, with 2566 K and 0.0898 solar masses from [Agol et al. 2021](https://ui.adsabs.harvard.edu/abs/2021PSJ.....2....1A/abstract). This choice makes the displayed star consistent within a system. Planet parameters can still depend on other host solutions.

The [NASA Exoplanet Archive](https://doi.org/10.26133/NEA45) is operated by Caltech under contract with NASA as part of the Exoplanet Exploration Program. The [PSCompPars table](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html) supplied 74 rows retrieved 16 December 2026 UTC and 22 distinct bibliographic records. The extraction uses the [archive column definitions](https://exoplanetarchive.ipac.caltech.edu/docs/API_PSCompPars_columns.html). All adopted periods in days, radii in Earth radii and semimajor axes in AU matched. Six TRAPPIST-1 transit epochs are rounded within 0.0000005 day of the extract. The 12 generated systems truncate stellar temperatures to whole kelvins. KOI-351 is displayed as Kepler-90. The transit epochs drive an approximate clock, unsuitable for planning observations.

[Planet info](evidence/p1-planet-refs.png) now gives the radius with the signed upper and lower errors as supplied, and groups each parameter by paper under Sources. Stellar mass, radius and temperature are attributed separately from planet inputs. This checks the archive’s field attribution. The studies have not all been independently refitted or reviewed for revised solutions. No propagated error interval is implied for diameter, flux, timing or geometric transit depth. The source resolver for Feedback now checks generated catalog membership directly. A test exposed the incorrect edit links when both previously special systems acquired temperatures.

## SCI-01 · P1 · Orbit consistency

**Implemented and checked locally against the 8ff681b baseline.** [The mass screen](science.md) flags Kepler-186, Kepler-32 and Kepler-90. Their 18 planets previously used mutually inconsistent central estimates to draw the orbits, calculate light travel times and estimate starlight. In Kepler-32 c, for example, the 0.09 AU catalog value and 8.7522-day period imply about 1.27 solar masses. The atlas adopts 0.58 for its star. The 20% spread used to identify the three systems is an editorial screen. It says nothing about statistical significance or the correctness of individual fits.

**Provenance.** On 16 December 2026 UTC the generator retrieved 74 composite records with signed errors for stellar mass, period and axis. All earlier values and paper links survived the refresh. The separate [Planetary Systems table](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) returned 252 rows for the three flagged hosts, including alternative studies. For each of 18 planets, the period, axis and host mass in its composite record matched an individual fit with the cited ADS bibcode and both error fields. These 54 checks allow different papers per field. The stellar mass used in the simulation comes from the innermost planet’s record. A missing uncertainty stays missing. Replacing one missing error with zero in a test copy caused the verifier to reject that fit.

**What changed.** [Kepler’s third law](https://science.nasa.gov/resource/orbits-and-keplers-laws/) gives the model axis from the adopted host mass and each archived period. With mass in solar units, period in days and [JPL units](https://ssd.jpl.nasa.gov/astro_par.html), the calculation is `a = cbrt(1.3271244e20 × mass × (86400 × period / (2π))²) / 149597870700` AU. The viewer keeps the archived axis and its errors separate. Positions, map scale, comparisons, light time, flux and the illustrative palette use the same unrounded model value. The notes vary both mass and period together to their lower and upper reported values to illustrate sensitivity. That range has no confidence level. The other 56 orbits retain their original axes.

| Planet | Archive axis and quoted errors (AU) | Derived axis (AU) | New / prior flux |
|---|---:|---:|---:|
| Kepler-32 f | 0.013 · unlisted | 0.01339 | 0.943 |
| Kepler-32 e | 0.033 · unlisted | 0.03316 | 0.990 |
| Kepler-32 b | 0.05 · unlisted | 0.05330 | 0.880 |
| Kepler-32 c | 0.09 · unlisted | 0.06931 | 1.686 |
| Kepler-32 d | 0.13 · unlisted | 0.1312 | 0.982 |
| Kepler-186 b | 0.0343 ± 0.0046 | 0.03783 | 0.822 |
| Kepler-186 c | 0.0451 ± 0.007 | 0.05741 | 0.617 |
| Kepler-186 d | 0.0781 ± 0.01 | 0.08608 | 0.823 |
| Kepler-186 e | 0.11 ± 0.015 | 0.1216 | 0.818 |
| Kepler-186 f | 0.432 +0.171/−0.053 | 0.3926 | 1.211 |
| Kepler-90 b | 0.074 ± 0.016 | 0.07616 | 0.944 |
| Kepler-90 c | 0.089 ± 0.012 | 0.08810 | 1.020 |
| Kepler-90 i | 0.1201380843 · unlisted | 0.1234 | 0.948 |
| Kepler-90 d | 0.32 ± 0.05 | 0.3178 | 1.014 |
| Kepler-90 e | 0.42 ± 0.06 | 0.4236 | 0.983 |
| Kepler-90 f | 0.48 ± 0.09 | 0.5197 | 0.853 |
| Kepler-90 g | 0.71704 ± 0.00729 | 0.7365 | 0.948 |
| Kepler-90 h | 0.97062 ± 0.00986 | 0.9963 | 0.949 |

The flux ratio is the square of the archive axis divided by the derived axis, with the host held fixed. Digits here aid reproduction. For Kepler-32 c the atlas now gives 34.6 seconds of light travel time and 12.2 times Earth’s irradiance. The period and stellar mass limits give a sensitivity range of 0.0673–0.0713 AU.

- **Kepler-32.** The [archive](https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-32) attributes the period, 0.09 AU axis and 0.58 ± 0.05 solar masses to [Fabrycky et al.](https://doi.org/10.1088/0004-637X/750/2/114). Even a single citation can contain estimates that fail this test. [Swift et al.](https://arxiv.org/pdf/1301.0023#page=4) give c an axis of 0.067 ± 0.001 AU with a different host mass of 0.54 ± 0.02. This uncertainty belongs to the Swift solution alone.
- **Kepler-186.** [Bolmont et al., section 2 and Tables 1–2](https://arxiv.org/pdf/1404.4368#page=3) explain the mismatch between transit-only and stellar constraints. All five modeled axes reproduce their set B to four decimal places with 0.478 solar masses. The atlas retains the archive radii and epochs. Its Kepler-186 f radius still comes from another stellar solution.
- **Kepler-90.** The [KOI-351 archive](https://exoplanetarchive.ipac.caltech.edu/overview/KOI-351) and [Weiss et al.](https://www.ipac.caltech.edu/publication/2024ApJS..270....8W) include an alternative 1.108-solar-mass series. The atlas keeps its 1.2 ± 0.1 host. The periods for g and h come from [Shaw et al.](https://arxiv.org/pdf/2507.13588#page=8), whose analysis fits transit timing variations and radial velocities. The atlas’s circular clock cannot reproduce those variations.

**Limits.** This resolves the common orbital scale in the visual model. Stellar fits remain uncertain. Planet masses, mutual perturbations and correlated errors are omitted. No photometric or dynamical refit was performed. Timing, transit silhouettes and surface colors remain illustrations.

## VIS-02 · P1 · Distinguish illustrations and inferences

![Before above and after below](evidence/p1-models.png)

Chrome WebGL at the default orientation, with the old row above the revised row. Left to right are TRAPPIST-1 b and h, Kepler-186 d, TOI-700 d, Kepler-32 c, HD 110067 b, Kepler-90 h, Kepler-18 c, Vega and Regulus. The comparison uses actual isolated renderer frames.

Previously one colored noise field supplied 72 of the 74 views. The shared texture generator now samples body-fixed 3D fields using four drawing conventions. There are 12 flecked worlds below 0.9 Earth radii, 19 marbled at 0.9 to below 1.6, 31 veiled at 1.6 to below 4, and 10 banded from 4 up. These cutoffs are editorial. They say nothing about composition or the presence of gas, clouds or land. The palette interpolates in log incident light estimated from stellar radius, temperature and orbital size. Illumination, orientation, colors and fine patterns are illustrative. Similar radii can still look alike. The 512 × 256 generated textures and 128 × 64 previews remain deliberately bounded. High magnification cannot recover unresolved geography.

TRAPPIST-1 b and c retain independent 15 μm false-color models. Checked nominal analysis 1 in [Gillon et al.](https://arxiv.org/abs/2509.02128), using Webb/MIRI observations on 22–25 November 2023. Dayside brightness temperatures are 490 ± 17 and 369 ± 23 K respectively. Nominal nightside values are 197 ± 41 and 220 +38/−47 K. Neither nightside is a secure detection. The cosine interpolation conserves the fitted dayside radiance integrated across the projected disk. The observations do not resolve surface geography.

## Reproduction and limits

Run the data refresh only in a review checkout. A new query can change the snapshot. Use its real UTC date. The offline tests deliberately fail on any divergence in the adopted fields.

```sh
python3 scripts/planet-studies.py /tmp/atlas-planets.csv YYYY-MM-DD --download --solutions /tmp/atlas-fits.csv
node --test tests/planet-studies.test.mjs tests/identities.test.mjs tests/science.test.mjs
cd tests/rendering
node planet-studies.mjs chrome webkit firefox
```

The local and [public](verification.md#orbit-navigation-and-system-models) Chrome, Firefox and WebKit runs used a simulated 360 × 740 touch viewport. They opened all 74 profiles, checked radius errors and bibliographic links, inspected both axis values and light time for all 18 revised profiles, tapped Compare, checked overflow and closed each dialog. At 1366 × 850 the runs also opened Explorer’s orbital data for Kepler-32 c. These are browser checks. Physical devices remain untested. The earlier pixel fixture exercised both rendering paths at two orientations. The test of spatial correlation holds object ID and flux constant across all four drawing conventions. These tests cannot establish the appearance of an unobserved surface or the current availability of every external paper.
