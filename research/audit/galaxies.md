# Galaxy morphology audit

Baseline 08d074a. Reviewed all 15 galaxy destinations in the shared volume renderer at reset and two turned views beside their shipped images. The chart and the detailed view sample the same scene at different densities. The image viewer and its observation guides still show the original reference. The Milky Way reference itself is an artist’s concept. All models are static illustrations. Particle positions, brightness, dust opacity, thickness, colors and the spacing of companions are interpretive. Rotation changes the view, with no simulated passage of time.

## Findings and disposition

| ID | Priority | Observed defect and cause | Expected behavior and change | Verification and limits |
|---|---|---|---|---|
| GAL-01 | P1 | Seven disks shared logarithmic paths. Changing pitch and particle colors missed uneven ridges, M51 had a luminous connector and the Milky Way gave similar emphasis to major and minor arms. | Preserve characteristic arm paths when turning. Six sets of Hubble, GALEX and VISTA traces drive stars, gas and extinction. M51’s lane passes in front of its companion. The Milky Way now has two stronger arms, two fainter arms and a local spur. | Implemented. Reset projection and cluster checks at both densities, plus turned browser frames. The Milky Way retains schematic arms. Sparse traces do not constrain unseen segments. |
| GAL-02 | P1 | The single-plane annulus shared by Cen A and M104 could not convey Cen A’s changing tilt. The Sombrero’s sky orientation also differed from the reference. | Use tilted rings over the fitted Cen A range and orient M104 to the image at its six-degree opening. | Implemented. Fit endpoints, interpolation, limits and rotated views checked. The halo and jet have independent illustrative geometry. |
| GAL-03 | P1 | All five Quintet members used the same spiral construction, even NGC 7317. Regular Cartwheel spokes and oversized framing obscured the relation to nearby companions. | Respect the elliptical member and foreground disk. Reframe the Cartwheel and vary the shape and length of its spokes. | Implemented. Three poses inspected for each. Foreground separation is compressed. Satellite detail and the remaining four Quintet members are still schematic. |
| GAL-04 | P2 | A shared note left unclear which model features were constrained by data. | Identify the observations and interpretation per object. Link the Cen A geometry and NGC 7317 classification directly in Sources. | Implemented. Distinct notes exercised for every galaxy. Sources support specific features only. Display colors are not photometry. |
| GAL-05 | P1 | M82 borrowed the jet generator from active galaxies. Long radial strands made its wind resemble spokes. | Place short filament patches on a broad wind shell. Follow the southern two-cone radius profile and include broken foreground dust lanes. | Implemented. Southern radius, continuity at the join, range and angled views checked. Both lobes are enlarged and all filaments are procedural. |

## Per-object review

The last column gives the mean absolute difference per RGB channel on a 0–255 scale between the old and revised 270 × 270 reset frames in Chrome. Zeroes identify unchanged models whose interpretation notes changed. These differences locate changes and serve as controls. They do not measure scientific accuracy.

| Object | Observation or reconstruction and remaining limitation | Difference |
|---|---|---:|
| Milky Way | [Spitzer concept](https://science.nasa.gov/photojournal/our-milky-way-gets-a-makeover-artist-concept/). The local spur crosses the navigation marker. Arm lengths and placements are schematic. | 18.52 |
| Andromeda | [GALEX](https://science.nasa.gov/photojournal/andromeda-galaxy/) and [H I warp](https://arxiv.org/abs/0909.3846). The modeled outer rings compress radius. | 0.00 |
| Triangulum | [GALEX](https://science.nasa.gov/photojournal/anatomy-of-a-triangulum/). Ten traces follow broken UV patches. The [NGC 604](https://science.nasa.gov/asset/hubble/close-up-views-of-triangulum-galaxy-m33/) marker and modeled nursery share the approximate upper-left knot. Its depth is illustrative. | 18.12 |
| Large Magellanic Cloud | [Swift](https://svs.gsfc.nasa.gov/11293/). Offset bar and Tarantula stand out. The survey footprint does not describe the physical edge. | 0.00 |
| Whirlpool | [Hubble](https://esahubble.org/images/heic0506a/) and [NASA on NGC 5195](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/). Two traced arms. Projected overlap constrains ordering, with uncertain depth. | 18.43 |
| Sombrero | [Hubble geometry](https://esahubble.org/news/heic2506/). Near edge-on dust ring. Fine dust substructure remains smooth. | 4.82 |
| Pinwheel | [Hubble](https://esahubble.org/images/heic0602a/). Six traced segments pick out a lopsided, broken pattern. They do not imply six independent arms. | 16.91 |
| Centaurus A | [ESO](https://www.eso.org/public/images/eso1221a/) and the ring fits below. The warped band replaces a flat dust screen. Jet colors are schematic. | 11.85 |
| M87 | [Hubble](https://esahubble.org/images/heic2411b/). A single bright jet identifies the elliptical galaxy. Its knots lack measured positions. | 0.00 |
| Sculptor | [VISTA](https://www.eso.org/public/images/eso1025a/). Four hand traces follow infrared arcs in the inclined disk. The dust depth and apparent central bar are illustrative. | 12.71 |
| Cigar | [Hubble](https://esahubble.org/images/heic0604a/). An irregular, hollow wind replaces the jet. [Shopbell and Bland-Hawthorn](https://sites.astro.caltech.edu/~shopbell/papers/apj/m82_1/node16.html) constrain the southern flow only. | 6.96 |
| Bode’s | [Hubble](https://esahubble.org/images/heic0710a/). Two traced lanes curl around the broad core. Fainter outer structure is incomplete. | 20.16 |
| Cartwheel | [Webb](https://science.nasa.gov/asset/webb/cartwheel-galaxy-nircam-and-miri-composite-image/). Two rings, irregular spokes and both neighbors in frame. The upper-left companion lacks its own spiral detail. | 24.54 |
| Stephan’s Quintet | [Webb](https://science.nasa.gov/asset/webb/stephans-quintet-nircam-and-miri-composite-image/) and [CFHT](https://www.cfht.hawaii.edu/en/news/StephansQuintetLSB/). NGC 7317 is spheroidal. NGC 7320 appears nearer. This view cannot show the actual distance ratio. | 12.59 |
| NGC 1300 | [Hubble](https://esahubble.org/images/opo0501a/). Two traces start at the bar ends. The reference resolves the small nuclear spiral omitted by the volume. | 25.60 |

## Data processing and credits

The four Hubble traces adapt the linked [ESA/Hubble images under CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). M51 credits NASA, ESA, S. Beckwith (STScI) and The Hubble Heritage Team (STScI/AURA). M101 credits ESA and NASA. M81 and NGC 1300 credit NASA, ESA and the Hubble Heritage Team (STScI/AURA), with M81 acknowledgments to A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics). Archive links and credits are retained in the catalog. These are archival composites from multiple exposures. No current epoch or single acquisition date is assigned to a trace.

M33 traces adapt NASA/JPL-Caltech GALEX ultraviolet imagery. NGC 253 traces adapt ESO/J. Emerson/VISTA infrared imagery with acknowledgment to Cambridge Astronomical Survey Unit, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No new image assets are served.

M82 uses the southern wind model in [Shopbell and Bland-Hawthorn, table 3](https://sites.astro.caltech.edu/~shopbell/papers/apj/m82_1/node16.html). At heights from 0 to 350 parsecs the diameter grows from 375 to 400 parsecs. The outer cone grows from 390 to 590 parsecs by 800 parsecs. The display blends these two profiles over 40 parsecs around the join. Its scale relative to the galaxy is exaggerated. The northern shell, filament paths, orientations and optical brightness are illustrative. There is no velocity model.

Control points in `dist/galaxy-morphology.js` mark visually selected ridges and knots in the shipped mosaics, in pixels from the top left. An inverse projection puts them on an illustrative tilted disk. Catmull–Rom curves guide a seeded distribution of luminous and absorbing particles. Inclination and roll for these four views are display choices. Projection agreement measures preservation of the chosen points, with no claim to astrometry.

Centaurus A uses 34 tabulated fits in [Quillen et al., table 1](https://arxiv.org/pdf/0912.0632#page=7). The model interpolates inclination and major-axis position angle in degrees across ESP09 at 9–39 arcseconds and QUI06 at 40–150 arcseconds, including the transition between fits. It stops there. Other tracers and radii may give different planes. Neither the displayed size nor the apparent amount of dust comes from the fit.

## Reproduction

Run `node --test tests/galaxy-morphology.test.mjs tests/galaxy-guide.test.mjs tests/volumes.test.mjs`. In an isolated copy of `tests/rendering` with the corresponding `dist` tree, run `node galaxies.mjs chrome firefox webkit`. For Pages use `PAGES=1`. The script enters through `cosmos.html#andromeda`, draws the actual volume renderer on a separate canvas and saves three sheets per engine. The columns show the reference image, reset and two turns. Local Chrome, Firefox and WebKit passed. These checks exercise the renderer directly. They do not establish touch handling, mobile panel layout, deployment or physical-device fidelity.

## Interface and image evidence

![Original and revised galaxy volumes](evidence/p1-galaxies.png)

Left to right are Whirlpool, Centaurus A, M82 and Cartwheel. Top row is 08d074a. Bottom row is the revised Chrome renderer at the same reset pose. Each cell is an isolated 270 × 270 output from the galaxy fixture. See the table for the observations and modeling limits.

The local interface test dragged all 15 galaxy scenes, compared the model area, tapped Center and opened Sources on each one. It covered Chrome at 390 × 844, WebKit at 768 × 1024 and Firefox at 1366 × 850. Sampling only four frames after the reset initially failed on WebKit. The renderer spends 115 ms in the moving preview and may take 90 ms between reduced-motion frames. Comparing after 340 ms preserved the original pixel criterion and passed all three runs. The test does not bound frame time during movement.

```sh
cd tests/rendering
node galaxies.mjs chrome webkit firefox
node galaxy-journey.mjs chrome webkit firefox
```
