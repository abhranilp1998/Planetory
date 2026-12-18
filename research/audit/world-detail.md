# VIS-02 · P1 · Unresolved worlds at two scales

**Implemented locally and browser tested. The wider model identity audit stays open.** In v1.3.0 all ten banded worlds had a strong repeating stripe pattern. Even distinct seeds produced the same visual rhythm. Fine shading alone could not disguise this. The goal was a recognizable large-scale pattern at a glance and related, smaller marks when turning or approaching a globe.

The revised painter samples low-frequency fields on a shared spherical grid and interpolates them across the map. It bends smaller features around individual broad structures and varies the spacing, strength and width of bands. Detail increases with projected radius on both renderers. The preview and full maps still occupy 128 × 64 and 512 × 256 pixels respectively. No extra network resource is needed.

The [source and interpretation limits](exoplanets.md) and [previous comparison](planet-quality.md) still apply. The 72 illustrations retain four editorial styles. Marks, hues and swirls are artistic choices. Neither the location of terrain nor the presence of weather can be inferred. No new physical claims or catalog values were introduced. Separate hashes compare both TRAPPIST-1 b and c thermal diagrams to the v1.3.0 pixels at both resolutions.

## Evidence

Left to right are TRAPPIST-1 h, TRAPPIST-1 e, Kepler-186 d, Kepler-32 c, HD 110067 b and Kepler-90 h. The first row uses a 119 px radius. The second row samples the rotated disk at an 812 px radius. Chrome captures use identical poses between versions. Measurements precede JPEG compression.

![Before](evidence/worlds-before.jpg)
![After](evidence/worlds-after.jpg)

* The strongest latitude frequency across the central 48 preview rows dropped from 8–14 cycles to 1–5 cycles in ten banded worlds. The new contrast threshold guards against a flat fill. Across the 2,556 illustrated pairs the maximum absolute correlation was 0.4248.
* The browser fixture turned all 74 disks and compared a central 256 px square at high magnification against software. The largest mean RGB discrepancy for a world was 0.283 on a 0–255 scale. Some base flecks are softer. Close shading still has finite detail.
* In the Deep Sky viewer, dragging Kepler-32 c changed mean absolute RGB by over 21 levels in the central 96 px square in all four configurations. Wheel zoom grew the disk over 15% and Center restored the width within 1 px. This used desktop mouse input and reduced motion. It does not assess touch or sustained frame pacing.

A local browser run measured one 512 × 256 map generation per world, including both diagrams. Times are median and 95th percentile milliseconds for the painter alone. Chrome used a local v1.3.0 baseline. WebKit and Firefox used the published v1.3.0 baseline. Browser timing precision, JIT and competing work affect these samples.

| Engine | Before | Revised |
| --- | --- | --- |
| Chrome, Metal | 12.6 / 16.6 | 6.3 / 7.7 |
| Firefox | 13 / 21 | 8 / 10 |
| WebKit | 13 / 16 | 13 / 15 |
| Chrome, WebGL off | — | 6.2 / 7.1 |

## Repeat locally

```sh
node --test tests/{planet-quality,planet-studies,identities,models,object-details,world-detail}.test.mjs
cd tests/rendering
node world-detail.mjs webkit chrome firefox
CPU=1 node world-detail.mjs chrome
node planet-quality.mjs chrome webkit firefox swiftshader
```

Use `PAGES=1` with the world-detail browser command for the public site. The generated per-world tables and contact sheets default to `tests/rendering/test-results`. The tests quantify structure and renderer consistency. Artistic quality still needs review across poses and devices.
