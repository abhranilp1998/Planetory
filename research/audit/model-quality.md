# Model review · 18 December 2026

**Verdict.** The viewer can render the available models at inspection scale. Several classes remain approximations. The tests cannot certify a universal AAA standard. Limitations include [two archive meshes requiring display repairs](rock-followup.md), shared asteroid outlines, unobserved terrain, illustrative stellar and exoplanet surfaces, and the cost of redrawing them on slower devices.

[Per-destination browser measurements](model-quality.csv) · [Asset and science register](register.csv) · [Rock measurements](rock-quality.csv) · [Stellar measurements](star-quality.csv) · [Publication record](verification.md)

The 18 December run refreshes the CSV and contact sheets. See the [motion measurements](motion-followup.md), [exoplanet changes](world-detail.md), [galaxy close views](volume-performance.md) and [two repaired display meshes](rock-followup.md). Chart pages remain diagrams. A changed frame identifies a rendering path and cannot judge whether every part of a surface is convincing.

## What was inspected

The Deep Sky catalog contains 292 routes. The following counts partition those routes. Several other views reuse the same bodies.

| Routes | Display and evidence | Limits |
|---|---|---|
| 123 stars | [Stellar disks, companions and beams](star-quality.md). Six additional disks are components of three comparisons. | The material test includes all six. Similar hot stars still share a visual family. Surface activity is simulated. |
| 82 planets | [Eight Solar System planets and 74 exoplanets](planet-quality.md). Close-up Mars uses a separately loaded slope map. | 72 unresolved planets have illustrative markings. The two fitted thermal gradients retain intentionally smooth regions. |
| 15 moons | Earth’s Moon uses the globe path. Twelve use [NASA maps](moon-coverage.md) and two use [rock meshes](rock-quality.md). | Titan shows visible haze. Miranda and Triton mark coverage gaps. The Mimas lighting map does not provide elevations. |
| 6 dedicated asteroids | [Rock inspection](rock-quality.md) includes four cross-checks against the same body in the belt. | Faceting and illustrative fine texture remain visible under magnification. |
| 29 volumes | 20 illustrative structures including [galaxies](galaxies.md), four [sampled remnants](../remnants.md), three redshift fields and two [black hole lenses](black-holes.md). | Redshift dots are sparse by design. Gas, depth and display colors have different evidentiary limits. |
| 4 clusters | Check every projected point against the loaded cluster catalog at each pose. | Some stellar distances are reconstructed. The index intentionally samples members at small sizes. |
| 15 systems | Check the host, the complete list of planets and the projected position of each. | Display spacing is compressed. Bodies may leave the frame at close range. |
| 4 expansion diagrams | Use the epoch control at 1.35 reference times. The four curves coincide by definition at 1. | They illustrate spacing in a model. |
| 14 charts | Home and zoom view, including M13 as the target on the cluster index. | These are sky or navigation diagrams. The repeated middle image is excluded from turn measurements. |

The [488 rock presentations](rock-quality.csv) comprise 480 numbered belt entries plus eight routes already counted above. They are not 488 distinct new bodies. [Nine shower simulations](meteors.md) were opened, paused, rotated and reset in each of Chrome, WebKit and Firefox. The event renderer illustrates a meteoroid. [Surface checks](ground-quality.md) cover four Kolkata areas. Building heights include nominal values. Flight layers, constellation outlines and individual catalog samples have separate entries in the [inventory](inventory.md). The tour does not turn every point, city polygon, orbit or illustration into an independently resolved 3D body.

## Visual inspection

Each sheet uses a 480 × 480 crop of the model layers reduced to a 200 px thumbnail, omitting the HTML interface. See the slot column of the CSV for row-major order. The last sheet has four entries.

[0 · Galaxies and expansion](evidence/models/sheet-0.jpg) · [1 · Sun and nearby stars](evidence/models/sheet-1.jpg) · [2](evidence/models/sheet-2.jpg) · [3](evidence/models/sheet-3.jpg) · [4](evidence/models/sheet-4.jpg) · [5 · Stars and remnants](evidence/models/sheet-5.jpg) · [6 · Solar System](evidence/models/sheet-6.jpg) · [7](evidence/models/sheet-7.jpg) · [8](evidence/models/sheet-8.jpg) · [9](evidence/models/sheet-9.jpg) · [10 · Exoplanets and lenses](evidence/models/sheet-10.jpg) · [11 · Moons and rocks](evidence/models/sheet-11.jpg) · [12 · Clusters and sky](evidence/models/sheet-12.jpg)

[Rotate and approach Mimas](evidence/models/mimas.jpg) and [Titan](evidence/models/titan.jpg). The difference between textured and smooth regions is especially visible here. The rock, ground, planet and stellar reports include targeted before and after comparisons. A thumbnail inspection can miss small defects at other orientations. In particular, the edges of a source mosaic may remain visible on a large display.

## Reproduce

Run from the repository root with Node 24 and the locked dependencies in tests/rendering. Browser outputs go to a temporary directory. Use a new directory to avoid mixing runs.

```sh
OUT=$(mktemp -d)
RESULTS="$OUT" node tests/rendering/quality.mjs chrome
RESULTS="$OUT" CPU=1 node tests/rendering/quality.mjs chrome
node scripts/model-quality.mjs "$OUT/chrome-gl" "$OUT/chrome-cpu"
RESULTS="$OUT" node tests/rendering/run.mjs chrome webkit firefox
RESULTS="$OUT" node tests/rendering/compare.mjs chrome webkit firefox
RESULTS="$OUT" node tests/rendering/rock-quality.mjs chrome
RESULTS="$OUT" node tests/rendering/rock-touch.mjs
RESULTS="$OUT" node tests/rendering/moon-touch.mjs
RESULTS="$OUT" node tests/rendering/ground-quality.mjs chrome webkit firefox
RESULTS="$OUT" node tests/rendering/meteors.mjs chrome webkit firefox
```

The route sweep uses the real page and hash navigation. It freezes the date, reduces motion and invokes the viewer’s own turn and zoom methods for reproducibility. It confirms the title, waits for primary assets, records renderer calls and samples the composited scene at home, after a turn where supported and at 2.65×. It checks visible signal against a background capture, changed pixels and exact duplicate sequences. The 278 turnable destinations include diagrams and systems. Orbit, moon, rock and street tests separately send browser input. Chrome gesture tests emulate touch devices. No physical phone or tablet was used.

The CSV pairs Chrome sessions with WebGL available and disabled. Some paths use Canvas in both sessions. Pixel counts refer to the 480 px square, with a minimum difference of seven in one RGB channel from the background. White counts use weighted brightness of at least 253. Deltas are mean absolute brightness differences per pixel, from home to turn and turn to zoom. Gradient measures local variation within the visible projection. A 32-bit image hash helps detect exact repeats. Different hashes cannot establish quality, scientific identity or the absence of small visual defects.

A first baseline Pages attempt timed out before the title became visible. The repeat with request logging finished all 292. No root cause was established. The old baseline also allowed a preview to count as loaded, so its frame sharpness cannot serve as a controlled comparison of two full maps. Use the dedicated crop tests for that comparison.
