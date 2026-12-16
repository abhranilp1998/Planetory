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

Both paths now share the main granulation field and dark lanes. The software corona has a density falloff sensitive to envelope type, with a fade at the raster boundary. It still samples fewer depths. The existing pixel test averages absolute premultiplied RGB differences across channels and divides by projected disk area. Over 123 stellar entries at two angles, Chrome’s mean difference fell from 26.45 to 22.44 levels. Naos went from 32.51 to 22.11 and Vega from 20.98 to 11.71. Proxima worsened from 32.28 to 34.62. The paths still differ in active regions and extended gas. No threshold was relaxed. Comparing images measures agreement between implementations, with no implication of a calibrated observation.

## Reproduction

Run `node --test tests/stellar-science.test.mjs tests/stellar-geometry.test.mjs` from the repository root. From `tests/rendering`, run the following with the existing Playwright dependencies installed.

```sh
node stellar-pair.mjs chrome firefox webkit
node run.mjs chrome firefox webkit
node compare.mjs chrome firefox webkit
```

The local matrix used Chrome 159 on Metal, Firefox 162 and WebKit 27.2, each with WebGL available and then unavailable. WebKit’s fallback simulated context creation failure. The pair test used 1280 × 800 and 390 × 844 with reduced motion. The latter emulates touch. Physical phones were not tested. Direct renderer comparisons used two 108-pixel fixtures per body and renderer. Larger Chrome captures of Achernar, Regulus, Vega, Naos and Betelgeuse were visually inspected before and after. The test suite does not establish observational fidelity for every star or rule out artifacts at every scale.
