# Kolkata at street level

| Issue | Evidence and cause | Fix and status |
| --- | --- | --- |
| GROUND-01 · P1 | The planetarium sign was a blank slab without WebGL. The software rasterizer ignored the sign mesh’s texture coordinates. Bowbazar shop signs used the same material. | Sample the existing WebGL lettering sheet with perspective correction and depth testing. The height-source overlay retains its category colors. Verified locally in three browsers. Glyph availability still depends on system fonts. |
| GROUND-02 · P1 | The Victoria Memorial path broke into coarse steps. Nearest-neighbor sampling magnified the local paving texture and the moving camera’s 225,000-pixel limit also applied at rest. | Rasterize the same paths at 12 pixels per metre over the central 64 m, blend into the block and district maps and use bilinear sampling with four mip levels. Retain the moving budget and refine once after 155 ms of inactivity to about 640,000 pixels. Verified locally. Distant geometry edges can still shimmer. |

## Visual evidence

Chrome, WebGL unavailable, same default cameras and 390 × 844 CSS viewport.

| Subject | Before | After |
| --- | --- | --- |
| M. P. Birla Planetarium | [Blank sign](evidence/ground-before-sign.png) | [Lettering](evidence/ground-after-sign.png) |
| Victoria Memorial | [Path steps](evidence/ground-before-paving.png) | [Filtered path](evidence/ground-after-paving.png) |

Chrome canvas measurements at rest. The sign test counts adjacent green-channel differences above 28 in the busiest interior row. The path test measures each row’s largest horizontal green-channel difference in the lower left, then records the mean and peak. These are localized checks for lost contrast and sharp stair steps. Neither establishes overall image quality.

| Viewport | Drawing buffer before → after | Sign strokes before → after | Path mean / peak before → after |
| --- | --- | --- | --- |
| 390 × 844 | 322 × 698 → 544 × 1177 | 0 → 81 | 22.84 / 100 → 2.61 / 12 |
| 1280 × 800 | 600 × 375 → 1012 × 632 | 0 → 94 | 94.35 / 116 → 22.07 / 45 |

The largest retained software texture set including lettering is about 16.3 MiB of RGBA pixels, up from 8 MiB. At rest the color and depth arrays together use about 4.9 MiB. These estimates exclude the browser’s surfaces, temporary canvases and geometry. The idle draw costs extra CPU time. This test does not measure frame rates or establish low-end device performance.

## Coverage and limits

The fixture enters all four presets, including St Paul’s Cathedral and Bowbazar, through the atmosphere page. It checks the sign, the violet landmark overlay without lettering, the path, walking, reset and the rooftop round trip. At desktop size it interrupts a bundled vector tile request and checks recovery via Retry. Chrome and Firefox run with WebGL disabled. WebKit simulates context creation failure. The narrow viewport uses emulated touch. No physical phone, location permission, remote imagery or external street photography is involved.

From the repository root, with the rendering test dependencies installed, run

```sh
node --test tests/{street,kolkata,atmosphere}.test.mjs
cd tests/rendering
RESULTS=/tmp/atlas-ground node ground-quality.mjs chrome firefox webkit
PAGES=1 RESULTS=/tmp/atlas-ground-pages node ground-quality.mjs chrome firefox webkit
```

The 25 unit checks and six local browser layouts passed. Run the Pages command separately after publication.

The [bundled data credits](../../dist/assets/kolkata/credits.txt) document OpenStreetMap footprints, elevation and estimated heights. No geographic data or geometry changed. The three landmarks are architectural interpretations. Generic shop categories do not identify tenants. The software path still simplifies materials and omits satellite blending. Sharper paving does not increase the geographic accuracy of the source paths.
