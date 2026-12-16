# Outer moon coverage · 17 December 2026

The baseline is `c9c2c79`. This pass covers the twelve models listed in [moon-geometry.js](../../dist/moon-geometry.js). Earth’s Moon uses the globe renderer. Phobos and Deimos use separate shape models.

## LUN-01 · P1 · Miranda and Triton

**Finding.** The north of each stored map includes a continuous area of flat color. The old renderer filled it with several scales of random noise. In a northern view that material looked like observed terrain. The old edge detector ignored the green channel, allowed differences of seven levels in two channels and feathered past the detected boundary by 11 rows on Miranda and 23 on Triton. The result could cover source detail. The preexisting test checked the synthetic map only three rows beyond the boundary.

**Expected behavior and implementation.** Explorer and Deep Sky use a plain slate cap. A dashed gold guide sits inside the gap. The caption names the convention and the encounter year. The cap rotates with the body. A shaded gap gives no evidence of color, landforms, elevation or surface composition. The guide is an approximation tied to the compressed map. It cannot establish the exact limits of Voyager’s cameras.

[polar-surface.js](../../dist/polar-surface.js) now stops at the first differing red, green or blue value in each column. It applies the guide and its transition only inside that prefix. If the expected continuous cap is absent, the image passes through unchanged. A separate display filter interpolates the four texels across the longitude join to reduce thin dark edge stripes. Near the south pole it averages an approximately square physical sample along each increasingly compressed parallel, tapering out over the last five degrees. These filters resample the displayed mosaic and can soften fine details. They do not modify the stored imagery. The marked area never extends into the southern texture.

| Model | Decoded full map | First nonuniform row by longitude, zero based | 256 × 128 preview | Remaining join difference |
|---|---:|---:|---:|---:|
| Miranda | 1,024 × 512 | 260–326 | 63–81 | 15.4% |
| Triton | 2,048 × 1,024 | 235–345 | 25–39 or 26–39 | 18.0% |

Rows describe decoded texture samples. A one-row difference on the Triton preview depends on the browser decoder. The final column gives Chrome’s sum of absolute green-channel differences between first and last texels after filtering divided by the same sum before, over rows south of the longest blank prefix. It measures continuity at the join alone. Some streaking and source illumination remain visible at high zoom.

## LUN-02 · P1 · Texture and observation provenance

**Finding.** A generic warning about uneven coverage did not identify gaps, explain individual image products or distinguish a haze visualization from a surface map. Both viewers now associate each model with its NASA source, specific limitations and a comparison observation or map. The underlying [VTAD converter](../../scripts/moon-models.mjs) extracts the base color texture from a NASA glTF file, removes alpha and writes two WebPs. The detailed image is capped at 2,048 pixels wide without enlargement. Eleven models use [JPL PCK 11 principal radii](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc). Mimas retains the NASA mesh, UV atlas and a normal map. Its shading adds no measured elevations.

The coverage references below are separate products. Their dates, resolution and processing cannot be assigned to the packaged textures without a documented pixel lineage. The 3D model credits identify NASA Visualization Technology Applications and Development. This pass adds no third-party imagery and makes no new licensing claim. The local converter records filenames but does not pin hashes of the original GLBs or preserve a per-texel source index.

| Model source | What the archive supports |
|---|---|
| [Miranda](https://science.nasa.gov/resource/miranda-3d-model/) | [Voyager 2](https://science.nasa.gov/photojournal/miranda-highest-resolution-color-picture/) photographed the southern hemisphere on 24 January 1986. [USGS](https://astrogeology.usgs.gov/search/map/miranda_voyager_image_control_network) documents a southern photomosaic. The separate [PIA18185](https://science.nasa.gov/photojournal/mirandas-icy-face/) image retains spacecraft framing. |
| [Triton](https://science.nasa.gov/resource/triton-3d-model/) | [USGS and JPL](https://science.nasa.gov/3d-resources/neptune-triton/) describe limited Voyager coverage. The [2014 map](https://science.nasa.gov/resource/map-of-triton/) uses 1989 data and enhanced color. Full image is a reduced [PIA00317](https://science.nasa.gov/resource/global-color-mosaic-of-triton/) synthesized-color mosaic. |
| [Io](https://science.nasa.gov/resource/io-3d-model/) | [Galileo](https://science.nasa.gov/photojournal/highest-resolution-mosaic-of-io/) combined several orbits. Illumination can emphasize shadows. Active volcanic features change with time. |
| [Europa](https://science.nasa.gov/resource/europa-3d-model/) | [Galileo and Voyager comparison](https://science.nasa.gov/science-research/europa-voyager-to-galileo-comparison/) shows the local resolution difference. |
| [Ganymede](https://science.nasa.gov/resource/ganymede-3d-model/) | [Global map](https://science.nasa.gov/photojournal/global-map-of-ganymede/) combines Galileo and both Voyager missions. |
| [Callisto](https://science.nasa.gov/resource/callisto-3d-model/) | [Galileo](https://science.nasa.gov/photojournal/view-of-callisto-from-voyager-and-galileo/) imaged a gap left by Voyager in the trailing hemisphere. |
| [Mimas](https://science.nasa.gov/resource/mimas-3d-model/) | The [June 2017 Cassini map](https://science.nasa.gov/resource/mimas-global-map-june-2017/) uses a cylindrical projection. The two islands of the packaged mesh texture have a different layout. Its gray margins lie outside the mesh. |
| [Enceladus](https://science.nasa.gov/resource/enceladus-3d-model/) | The [2008 map](https://science.nasa.gov/photojournal/map-of-enceladus/) uses Voyager imagery in Cassini gaps. |
| [Dione](https://science.nasa.gov/resource/dione-3d-model/) | The [October 2010 version](https://science.nasa.gov/resource/map-of-dione-october-2010/) also fills Cassini gaps using Voyager data. |
| [Rhea](https://science.nasa.gov/resource/rhea-3d-model/) | [Six Voyager frames](https://science.nasa.gov/resource/map-of-rhea-november-2009/) cover high northern gaps in the November 2009 version. |
| [Titan](https://science.nasa.gov/resource/titan-3d-model/) | [Visible haze](https://science.nasa.gov/photojournal/titan-in-natural-color/) hides surface features. Low color variance alone cannot establish a missing region. |
| [Iapetus](https://science.nasa.gov/resource/iapetus-3d-model/) | [May 2008 map](https://science.nasa.gov/resource/map-of-iapetus-may-2008/) includes Voyager fill and parts illuminated by reflected Saturn light. |

## Verification and remaining limits

Local checks on Chrome 159, Firefox 162 and WebKit 27.2 ran with WebGL available and unavailable. WebKit’s fallback simulates context creation failure. Touchscreens and mobile sizes were emulated. The public deployment is a separate check.

- `node --test tests/moon-coverage.test.mjs tests/models.test.mjs tests/object-details.test.mjs tests/identities.test.mjs` passed 28 tests, including a one-level, green-only boundary and a replacement image without a cap.
- From `tests/rendering`, `node moon-coverage.mjs chrome webkit firefox` checked the actual preview and detailed textures. The cap step changed zero pixels beyond the first differing sample. Both poles, home view, the longitude join and Explorer captions were captured. The test reads each frame before reusing the software projection because WebKit can defer copying a shared canvas.
- `OBJECTS=miranda,triton node model-journey.mjs chrome webkit firefox` exercised rotation, zoom, Mapped side, Full image, Escape, source links and credits. Each of twelve visits returned to its previous model pose. Tested viewports were 390 × 844, 768 × 1,024 and 1,366 × 850.
- `node moon-detail.mjs chrome firefox webkit` passed 72 close-up checks of twelve moons. `node run.mjs chrome firefox webkit` followed by `node compare.mjs chrome firefox webkit` passed the existing 220-object renderer comparison. A rejected blue grid prototype tripped the preexisting polar regression. Its test thresholds remain unchanged.

The source maps have no validated pixel-level uncertainty masks. A new polar observation would require reviewing coverage and re-registering the texture. The atlas still cannot resolve terrain finer than the packaged image.

[Comparison](evidence/p1-moons.png) shows Miranda on the left and Triton on the right. The first two rows use the same drag in the baseline and the revised build. The final row looks directly at each north pole. The smooth dark region on Miranda fills that view because the coverage boundary lies beyond the visible limb.

The separate full-frame [Miranda photo, PIA18185](https://science.nasa.gov/photojournal/mirandas-icy-face/), is byte-identical to NASA’s 571 × 574 original. The [Triton comparison, PIA00317](https://science.nasa.gov/resource/global-color-mosaic-of-triton/), uses synthesized colors from three filters. Against a browser resize of the 4,500 × 3,500 original to the bundled 654 × 509, its mean absolute RGB difference was 4.91 levels per channel out of 255. The record identifies a reduced mosaic. The original resampling method remains unknown. The [two-viewer check](../../tests/rendering/moon-sources.mjs) tapped Sources and checked each moon’s note, reference URLs and panel width on all three local engines.

## LUN-03 · P1 · Triton’s southern highlights

The first candidate retained the shared 1.15 exposure multiplier. [South pole crops](evidence/p1-triton.png) show why this lost detail in bright ice. Of pixels within radius 128 of the 300 × 300 Chrome WebGL crop, 12.57% were pure white. With Triton’s display gain set to 0.96 in the shared projection code, 0.247% clipped. Every tested path stayed below the new 0.5% limit, including SwiftShader and no-WebGL fallbacks. The test measures highlight retention only. The texture has residual polar streaking and mixed illumination. Brightness cannot be used to infer reflectance.

## LUN-04 · P1 · Lost relief and limb light

Mimas used the [NASA VTAD model](https://science.nasa.gov/resource/mimas-3d-model/) in both paths, but software ignored its 1024 × 1024 normal map. The GPU also attenuated that map at high magnification. Its tangent basis used screen derivatives whose lengths fall as the view grows. The former lower bound on their squared lengths flattened the lighting. Now only a degenerate basis needs protection. The software projection interpolates normals, reconstructs the tangent frame from each triangle, samples the two maps at their own resolutions and shares the same light and rim response. A test reverses the triangle winding and turns the camera through half a revolution. Fine shading changes, the silhouette and source elevations do not.

Titan's [visible haze](https://science.nasa.gov/photojournal/titan-in-natural-color/) remains smooth. Software now includes the blue limb term and the same terminator as WebGL. It does not display radar topography through visible clouds. All twelve mapped moons now select a smaller filtered source for small software projections. At 108 px the largest mean RGB disagreement for the twelve across Chrome, WebKit and Firefox fell from 13.85 to 9.27 or less on this machine. This compares the same local fixtures before and after the filtering step. Renderer agreement alone cannot demonstrate astronomical accuracy.

In the 768 × 432 off-center crop of a 3,240 px projection, the original Chrome software versus GL mean absolute green-channel error was 0.42 for Mimas and 0.25 for Titan. Adding the missing software relief initially raised Mimas to 1.51. Fixing the shader brought it down to 0.03. Titan finished at 0.01. These final values held to two decimals across all three engines. The regression ceiling is now 0.20 for these two objects. The [Mimas sequence](evidence/models/mimas.jpg) still shows changes in source sharpness across the face. Further zoom cannot recover unsampled information.

## GPU-03 and LOAD-03 · Upload failure and pending detail

A failed WebGL upload could silently leave an old texture active, including a different moon. The moon pass now checks new uploads, respecting the device texture limit. A failure draws the current body through the software path. The next successful upload returns to WebGL. The texture-limits fixture forced a native invalid upload while switching Titan to Mimas and checked the CPU frame and subsequent GL recovery in all three engines.

The HD readiness helper used to count a first in-flight request as ready. The UI keeps the preview usable, reports a pending state immediately and shows the message after 400 ms to avoid flashes. A held request, failed preview, lost detail, repeated visits and manual recovery were exercised in the browser. This covers failure handling and does not establish the original network cause of LOAD-02.

Run the following from tests/rendering after installing its locked dependencies.

```sh
node moon-detail.mjs chrome webkit firefox
node moon-loading.mjs chrome webkit firefox
node moon-coverage.mjs chrome webkit firefox
node texture-limits.mjs chrome webkit firefox
node moon-touch.mjs
```

## LOAD-04 · P1 · Enlarged Moons index

The full-size moon images are shared by the index and the main viewer. At 1080 × 720 and 2.65×, eight visible cards needed nine maps, including the Mimas normal map. A six-entry cache evicted active images. A traced local run requested Io, Callisto and Mimas again. One Pages retest failed to settle within 22 seconds even though the preview cards were visible. Leaving a frame early made this easy to miss in screenshots.

The index now records which detail images it actually draws and protects those from eviction. Pending images retain their deadline. The normal cache limit of six settled maps resumes when users zoom back out or leave. This trades temporary decoded image memory for stable detail. It does not increase startup transfers.

A regression test draws a nine-map group twenty times, verifies no duplicate images and then proves that leaving the group releases the older entries. A cold gallery in Chrome, WebKit and Firefox without WebGL requested twelve small maps and nine detail images once each. A warm visit after opening several moons required five additional maps. The browser fixture waits for requested detail and fails on a repeated asset URL in the same gallery visit.

```sh
node --test tests/moon-loading.test.mjs
ONLY='^moons$' node tests/rendering/quality.mjs chrome
ONLY='^moons$' node tests/rendering/quality.mjs webkit
ONLY='^moons$' CPU=1 node tests/rendering/quality.mjs firefox
```
