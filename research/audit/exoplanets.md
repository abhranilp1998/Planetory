# Transiting planets · 17 December 2026 IST

The baseline was [08d074a](https://github.com/abhranilp1998/Planetory/commit/08d074a). The [register](register.csv) lists the planetary papers under each atlas ID. The four reference columns in [planet-studies.js](../../dist/planet-studies.js) give the exact mapping. The 14 host entries use the same ordering of systems as the query. Stellar parameters come from the shortest-period planet’s row in each system.

## SCI-03 · P1 · Reconcile host data and show uncertainty

The older code used separate sources for the TRAPPIST-1 and Kepler-186 host profiles, illumination, transit silhouettes and the twelve generated systems. In particular Kepler-186 used 0.52 solar radii and 3881 K, a combination absent from the selected composite rows. Those rounded values affected received light and transit depth. The atlas now consistently uses the inner planets’ fit from [Quintana et al. 2014](https://ui.adsabs.harvard.edu/abs/2014Sci...344..277Q/abstract), 0.472 solar radii, 3788 K and 0.478 solar masses. The alternative outer-world row gives 0.523, 3755 K and 0.544. For TRAPPIST-1 the adopted stellar radius changed from 0.12 to 0.1192 solar radii, with 2566 K and 0.0898 solar masses from [Agol et al. 2021](https://ui.adsabs.harvard.edu/abs/2021PSJ.....2....1A/abstract). This choice makes the displayed star consistent within a system. Planet parameters can still depend on other host solutions.

The [NASA Exoplanet Archive](https://doi.org/10.26133/NEA45) is operated by Caltech under contract with NASA as part of the Exoplanet Exploration Program. The [PSCompPars table](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html) supplied 74 rows retrieved 16 December 2026 UTC and 22 distinct bibliographic records. The extraction uses the [archive column definitions](https://exoplanetarchive.ipac.caltech.edu/docs/API_PSCompPars_columns.html). All adopted periods in days, radii in Earth radii and semimajor axes in AU matched. Six TRAPPIST-1 transit epochs are rounded within 0.0000005 day of the extract. The 12 generated systems truncate stellar temperatures to whole kelvins. KOI-351 is displayed as Kepler-90. The transit epochs drive an approximate clock, unsuitable for planning observations.

[Planet info](evidence/p1-planet-refs.png) now gives the radius with the signed upper and lower errors as supplied, and groups each parameter by paper under Sources. Stellar mass, radius and temperature are attributed separately from planet inputs. This checks the archive’s field attribution. The studies have not all been independently refitted or reviewed for revised solutions. No propagated error interval is implied for diameter, flux, timing or geometric transit depth. The source resolver for Feedback now checks generated catalog membership directly. A test exposed the incorrect edit links when both previously special systems acquired temperatures.

## SCI-01 · P1 · Orbit consistency

[The mass screen](science.md) still flags Kepler-186, Kepler-32 and Kepler-90. For those 18 planets the overview compares the catalog value with the two-body estimate in AU, approximately the cube root of stellar mass in solar units times the squared period in Julian years. Planet mass is neglected. The 20% screen is an editorial threshold. In particular the inputs for Kepler-32 c are all attributed to [Fabrycky et al. 2012](https://ui.adsabs.harvard.edu/abs/2012ApJ...750..114F/abstract). With 0.58 solar masses and 8.7522 days the comparison gives 0.0693 AU. The listed 0.09 AU still drives the map, light time and estimated flux. The atlas does not assume that combining papers caused the discrepancy. A coherent dynamical fit remains open.

## VIS-02 · P1 · Distinguish illustrations and inferences

![Before above and after below](evidence/p1-models.png)

Chrome WebGL at the default orientation, with the old row above the revised row. Left to right are TRAPPIST-1 b and h, Kepler-186 d, TOI-700 d, Kepler-32 c, HD 110067 b, Kepler-90 h, Kepler-18 c, Vega and Regulus. The comparison uses actual isolated renderer frames.

Previously one colored noise field supplied 72 of the 74 views. The shared texture generator now samples body-fixed 3D fields using four drawing conventions. There are 12 flecked worlds below 0.9 Earth radii, 19 marbled at 0.9 to below 1.6, 31 veiled at 1.6 to below 4, and 10 banded from 4 up. These cutoffs are editorial. They say nothing about composition or the presence of gas, clouds or land. The palette interpolates in log incident light estimated from stellar radius, temperature and orbital size. Illumination, orientation, colors and fine patterns are illustrative. Similar radii can still look alike. The 512 × 256 generated textures and 128 × 64 previews remain deliberately bounded. High magnification cannot recover unresolved geography.

TRAPPIST-1 b and c retain independent 15 μm false-color models. Checked nominal analysis 1 in [Gillon et al.](https://arxiv.org/abs/2509.02128), using Webb/MIRI observations on 22–25 November 2023. Dayside brightness temperatures are 490 ± 17 and 369 ± 23 K respectively. Nominal nightside values are 197 ± 41 and 220 +38/−47 K. Neither nightside is a secure detection. The cosine interpolation conserves the fitted dayside radiance integrated across the projected disk. The observations do not resolve surface geography.

## Reproduction and limits

Run the data refresh only in a review checkout. A new query can change the snapshot. Use its real UTC date. The offline tests deliberately fail on any divergence in the adopted fields.

```sh
python3 scripts/planet-studies.py /tmp/atlas-planets.csv YYYY-MM-DD --download
node --test tests/planet-studies.test.mjs tests/identities.test.mjs tests/science.test.mjs
cd tests/rendering
node planet-studies.mjs chrome webkit firefox
```

Local phone-size browser checks opened all 74 profiles, compared the source links, checked horizontal overflow and closed the dialogs. The pixel fixture exercised both rendering paths at two orientations. The test of spatial correlation holds object ID and flux constant across all four drawing conventions. These tests cannot establish the appearance of an unobserved surface or the current availability of every external paper.
