# Planet surfaces · 17 December 2026 IST

This pass covers the shared globe renderer in Explorer and Deep Sky, with [a6c22c6](https://github.com/abhranilp1998/Planetory/commit/a6c22c6) as the baseline. It extends [VIS-02](exoplanets.md) and the [object register](register.csv). Results below are local. Publication requires a separate check against Pages.

![Before on top and after below. The vertical stripe on Mars is gone. The canyon walls now respond to light. Three unresolved exoplanets show finer illustrative patterns.](evidence/planet-quality.webp)

Chrome WebGL captures, left to right, show Mars facing its map seam, Valles Marineris, Kepler-186 c, Kepler-32 c and Kepler-90 h. Each column keeps the same pose and scale. The second column isolates the terrain layer by comparing a failed download to a successful retry. The sheet uses resized WebP previews. Tests read the original RGBA pixels.

## PLN-01 · P1 · A stripe through the globe

At some camera angles, a two-pixel stripe crossed the disk from pole to pole. Across a longitude wrap the shader treated adjacent pixels as one map width apart, so hardware mip selection returned a global average. Centering the seam exactly between fragment quads could hide this bug. The shared WebGL shader now uses the shortest longitude difference for both derivatives of surface, cloud and night samples. Devices lacking explicit gradients apply a local mip bias near the cut. The fallback can still alias at a shallow angle. It was not independently measured on old hardware.

The regression places the cut just off center at yaw π + 0.0061, radius 164 px on a 360 px square. For each adjacent column pair near the cut, it averages absolute red-channel differences over 250 rows. The largest such average should resemble ordinary texture variation. These Chrome values use 8-bit channels and include the new Mars slope layer when loaded.

| Target | Baseline | Revised |
| --- | ---: | ---: |
| Mars | 18.5 | 2.94 |
| Jupiter | 15.2 | 2.22 |
| Uranus | 9.4 | 0.78 |
| Kepler-444 f | 25.1 | 5.22 |

The software renderer now uses bilinear sampling above a projected radius of 50 px, including the intermediate magnifications previously left on nearest-neighbor sampling. Small previews retain the lower cost path. Settling after zoom reproduced fresh CPU rasterizations of Earth and Saturn exactly in the existing scroll test.

## PLN-02 · P1 · Mars lacked surface relief under changing light

The globe previously shaded a color map on a smooth ellipsoid. Valles Marineris had baked color variations but its walls could not respond to the light direction. Both renderers now perturb the local lighting normal using east and north slopes from the [NASA Mars Global Surveyor MOLA elevation grid](https://doi.org/10.17189/1z1b-kv84). The ellipsoid, silhouette, axes and camera remain unchanged. This is an exaggerated relief illustration. It omits displacement, cast terrain shadows, atmosphere-dependent illumination and any attempt to recover subgrid landforms. Existing lighting in the color map may also affect apparent contrast.

### Data and processing

* D. E. Smith, NASA Goddard Space Flight Center and the MOLA team. [PDS Geosciences archive](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html), [version 1.1 label](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.xml) and [MEGT90N000EB binary](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.img), retrieved 16 December 2026 UTC. The PDS4 label spans 1997–2001. Its processing notes specify mapping from February 1999 through June 2001 plus off-nadir polar observations including spring 1998. The grid dates to 2003. The PDS4 label was revised in 2026.
* Elevations use meters relative to the areoid in the IAU2000 reference system. Source pixels cover 1/16 degree, stored as signed big-endian 16-bit values, 5760 × 2880. PDS supplies interpolations for empty bins. Near the equator about 55% of bins have a shot and track separations can reach 12 km. No finer measurements are implied by the display.
* [The generator](../../scripts/mars-relief.mjs) validates the raw SHA-256, aligns the source’s 0° eastern origin with the color map’s 180° seam, and computes area-weighted averages in equirectangular image space. Both maps increase eastward with north up. Two height checks locate Olympus Mons and Hellas. Centered slopes use the projection radius of 3,396 km and a latitude-dependent longitudinal spacing. The output has 2048 × 1024 samples, approximately 10.4 km per pixel at the equator. Polar slopes fade out as the meridians converge. Each component uses 15 levels clipped near ±0.121 rise/run. The indexed PNG is a numeric lookup table, 1,335,541 bytes. The 33 MB source stays out of the viewer.
* Registration was checked by maximizing correlation of log slope magnitude against log red-channel gradient magnitude in eight windows, searching offsets up to ±4 pixels. Each local maximum was within one pixel per axis in all four tested browser modes. Chrome scores were 0.114–0.414. Surface color is only a weak predictor of slope. These are consistency checks, not claims of subpixel geodetic accuracy.
* Background color imagery comes from [Solar System Scope by INOVE](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), resized and compressed as described in the [atlas credits](../../dist/assets/textures/credits.html). For the derived numeric layer see [NASA usage guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/). The PDS label contained no separate third-party restriction. The atlas credits NASA as the source of the measurements. NASA does not endorse this rendering.

### Loading and failure

Only a focused Mars globe above 140 px radius with its full base texture available requests the PNG. Browsers advertising Save-Data skip it. Slope exaggeration ramps to 2.5× at 290 px radius. The base texture remains usable during loading and after failure. Selecting **Retry HD** restores the layer. The compact 390 × 844 Deep Sky and 1280 × 800 Explorer checks deliberately aborted the first request, clicked the visible retry button, verified the new response and checked that the notice cleared. The mobile-size Sources tab exposed the DOI, interpolation and exaggeration. Adding relief changed mean absolute RGB by 3.91 levels on the selected canyon crop in Chrome.

## VIS-02 · P1 · Similar exoplanets and blurred close-ups

The original 72 illustration maps were already different at the pixel level. Similar palette, low local contrast and magnified 512 × 256 textures made many of them look alike. The new renderer varies the orientation and scale of folds, filaments and accent tones using a deterministic mix of the object ID. A surface-fixed 3D field adds finer strokes as the globe grows. The high-frequency component fades in between 260 and 535 px radius. A shared 34,848-byte WebGL lattice uses the otherwise unused cloud texture slot. The CPU samples the same field. Base map sizes and the five-entry cache stay bounded. Miniatures omit this layer.

All 2,556 pairings of the 72 generated 128 × 64 previews were compared after removing mean luminance and normalizing contrast. Peak absolute correlation was 0.454 before and 0.451 after. This rules out exact duplicates in that sample. It does not measure perceived identity. In the 31 veiled illustrations, mean horizontal luminance differences on the 512 × 256 maps rose from 1.34 to 2.42 levels, using (2R + 4G + B) / 7 and omitting 20 rows at each pole. Similar size and irradiance can still produce related treatments.

The [four drawing conventions and thermal models](exoplanets.md) retain their prior scientific scope. Radius sets an editorial pattern and estimated incident flux anchors the palette. The added forms, colors and lighting are illustrations of unresolved worlds. No geography, composition or weather is measured by these patterns. TRAPPIST-1 b and c bypass the brush entirely and retain their 15 μm false-color models.

## Reproduction

Run from the repository root. The first line rebuilds the asset from the separately downloaded binary and is unnecessary for routine testing.

```sh
node scripts/mars-relief.mjs /path/to/megt90n000eb.img
node --test tests/{planet-quality,models,explorer-zoom,identities,planet-studies,object-details}.test.mjs
RESULTS=/tmp/atlas-planets node tests/rendering/planet-quality.mjs chrome firefox webkit swiftshader
node tests/rendering/scroll-raster.mjs chrome
node tests/rendering/texture-limits.mjs chrome
node tests/rendering/planet-studies.mjs chrome
PAGES=1 RESULTS=/tmp/atlas-live-planets node tests/rendering/planet-quality.mjs chrome
```

All 40 targeted Node checks passed locally. The renderer and retry checks passed in Chrome using Apple M4 Metal, WebKit using Apple GPU, Chromium SwiftShader and Firefox with WebGL disabled. The largest mean absolute RGB difference from an independent CPU projection across five rotated zoom crops was 0.11 levels in Chrome and WebKit and 0.189 in SwiftShader. Firefox compared two software draws. The Chrome profile test visited all 74 transiting planets. Texture rejection and Earth atlas release checks passed. These viewport tests did not use physical phones. They do not establish performance on low-end devices or certify every view at extreme magnification.
