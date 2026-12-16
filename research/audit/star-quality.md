# Stellar rendering quality · 17 December 2026

The local review covered the 123 catalog star materials and the six additional component materials used in three Deep Sky size comparisons. No destinations or new astronomical measurements were added. The [pixel register](star-quality.csv) pairs the previous and revised Chrome captures for every material, scale and backend. All findings below have local implementation and regression evidence. Publication checks belong in the deployment record.

## STEL-08 · P1 · Overexposure, flat close views and hard rims

The original shader applied highlight compression only at high zoom. Its software counterpart clipped directly to display values. A hard clamp on broad convection could erase the finer surface underneath. The earlier 108 px tests sampled two poses but missed this loss of close detail.

In the original Chrome WebGL disk sample, 116 of 123 catalog materials saturated at least one component of the displayed RGB value on over 20% of central pixels. Mean saturation across those profiles was 37.68%. Including the six comparison materials brings the count to 122 of 129. All three channels reached 255 on 99.71% of the software Capella portrait close crop, 92.88% for Aljanah and 78.81% for Sirius B. Capella's Deep Sky pair has its own two materials, tested separately.

The new display response compresses bright values continuously in both renderers. Broad convection is bounded before the fine layer is applied. The former additive rim has been removed. The translucent shell fades more gently, with varied loop positions and narrower strands. A projected disk should darken toward its edge while retaining the distinction between hot and cool patches. The fitted equatorial gradients on Vega, Altair, Regulus and Achernar still have separate tests.

The [previous browser captures](evidence/star-quality-before.jpg) and [updated captures](evidence/star-quality-after.jpg) show a disk on the left and its central detail on the right for each star. See Capella, Arcturus and Dubhe. The latest Chrome, Firefox and WebKit samples showed zero fully saturated channels in the central test regions. This result excludes the outer corona, layer compositing, most camera poses and arbitrary exposure settings.

## STEL-09 · P1 · Repeated surface patterns

A different color, halo or phase was enough to pass the old image hash check. Elnath and Mintaka had near-identical small features. The normalized high-frequency similarity was 0.993. Gienah and Saiph reached 0.964, with the two Menkalinan components at 0.815. Offsets in the periodic lattice depended on a single shared phase, so different stars could sample almost identical regions.

The new material uses independently mixed offsets and separate permutations across bands. Early A stars, hot massive stars and cool giants use different degrees of contrast, convection and surface activity. Close approaches reveal boundaries between competing patches from three rotated fields. Features retain fixed positions in the body frame while magnification changes. The largest pairwise similarity was 0.091 across the revised 129 software materials in the same pose. The test takes a four-neighbor Laplacian of the green channel, then computes the dot product of normalized samples. It rejects scores at or above 0.35. This catches copied fine texture. Two physically similar blue stars can still look alike at ordinary scale.

[NSO's Inouye Solar Telescope observations](https://nso.edu/telescopes/dkist/first-light-full-field-movie/) motivate the brighter cells and darker lanes. [ESO's Antares observations](https://www.eso.org/public/news/eso1726/) show large-scale atmospheric structure. [Cantiello et al.](https://arxiv.org/abs/0903.2049) discuss subsurface convection in massive stars. [Hubble spectroscopy of Sirius B](https://esahubble.org/news/heic0516/) concerns the compact remnant. These references inform what can reasonably be depicted. They do not measure the particular features, colors, sizes of granules, active sites or surface motions rendered here. No telescope imagery is redistributed. The materials remain explanatory procedural illustrations, with the limitations in the [stellar audit](stellar.md).

## STEL-10 · P1 · Crab Pulsar beam projection

Both flat trapezoids used to be painted behind the disk. This hid the foreground beam's origin as its pole rotated toward the observer. The [revised scene](evidence/star-quality-pulsar.png) projects the normalized axis of the two emitting caps. The rear beam is drawn before the star and the front beam afterward. Tapered, translucent layers soften the edges. The sweep shares the rotation and roll of the caps and slows the motion for inspection. The test samples the actual sky canvas in opposite directions, drags the model, then checks the axis after reset.

The cones are a teaching diagram of rotating emission. Neither their color nor the two idealized antipodal caps represent an observation of this star. [NASA's Crab observation](https://science.nasa.gov/asset/webb/infrared-universe-the-crab-nebula/) supplies the astrophysical context. [NICER's map of another pulsar](https://www.nasa.gov/universe/nasas-nicer-delivers-best-ever-pulsar-measurements-1st-surface-map/) illustrates why simple antipodal caps cannot be assumed to reproduce real surface maps.

## Verification and cost

All 15 focused Node tests passed. Browser runs used Chrome 159 on Metal, Firefox 162 and WebKit 27.2, with WebGL enabled and disabled. The WebKit fallback simulates unavailable WebGL contexts. For each material the same production renderer drew a 512 × 512 canvas at radii 185 and 2,048 px, yaw 0.38 and latitude 0.19 radians, with the material clock at zero. The central test radii were 130 and 250 px. The register's Clip and White columns give fractions of pixels reaching 255 in at least one and all three channels respectively. Mean and SD describe brightness in 8-bit display units with RGB weights 0.25, 0.60, 0.15. Delta is the mean absolute horizontal difference in green. Measurements precede JPEG contact-sheet compression. The old and new columns denote the isolated pre-edit and revised renderers. All Chrome WebGL contact sheets were visually inspected, with selected full frames and scene captures checked separately.

The three browsers passed both rendering paths for the star quality, pulsar interaction, companion, Alpha Centauri and 108 px renderer agreement tests. The new fixture draws individual materials, independently of the complete system composition. The beam test and companion fixtures use the actual Deep Sky scene. These checks do not certify every camera trajectory, phone, browser configuration or hardware limit.

An alternating Node 26 software benchmark on an Apple M4 used a 384 × 384 pixel buffer for the Sun, Betelgeuse, Proxima Centauri, Rigel and Aljanah, cycling yaw. After 12 warm-ups and 40 samples per version, the median full material raster rose from 6.86 to 7.82 ms. At a radius of 2,048 px the median rose from 12.94 to 19.31 ms. The extra close-range fields cost real CPU time. These timings exclude browser upload, scene compositing and animation. The moving camera still uses its reduced raster budget and the settled frame retains more detail. Mobile performance remains unmeasured. A future performance pass should profile frame pacing and cache reuse on slower devices.

```sh
node --test tests/stellar*.test.mjs
cd tests/rendering
node stellar-quality.mjs chrome firefox webkit
node stellar-companions.mjs chrome firefox webkit
node stellar-pair.mjs chrome firefox webkit
STARS_ONLY=1 node run.mjs chrome firefox webkit
STARS_ONLY=1 node compare.mjs chrome firefox webkit
```

Set PAGES=1 to exercise the published modules. Use a separate RESULTS directory for public runs and the same directory for the run and compare commands. CAPTURES=1 retains additional uncompressed example frames for the quality fixture.
