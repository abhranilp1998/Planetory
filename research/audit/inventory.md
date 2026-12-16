# Object register and reproducible scope

Regenerate from the repository root with Node 24.2+ after changing catalog, routes, model inputs or search. The files stay outside the published site.

```sh
node scripts/atlas-audit.mjs
node --test tests/audit.test.mjs
```

- [Rendered views](model-quality.md) pairs three browser captures per Deep Sky route in two renderer configurations. Geometry and provenance stay separate from the pixel checks.
- [Register](register.csv) has one row per Deep Sky record, belt encounter, meteor shower, flight stage, Kolkata stop or constellation code. The first six columns identify the record, owning module under `dist/`, available routes and a matching Quick Jump link where checked. The following 19 columns correspond in order to the review dimensions.
- [Samples](samples.csv) keys secondary records by parent and local ID. Join `parent` to `id` in the register for the owning renderer, route and unresolved checks. Read long survey IDs as **text**. These records use the parent’s controls. A cluster pick, plot point, image feature, layer or preset does not imply a separate page or a unique physical body.
- [Route candidates](routes.txt) lists deduplicated paths relative to the site root including directory shortcuts and the credits page. Some require prior state. In particular, the globe handoff uses tab storage. This list does not assert that navigation or restoration succeeded in a browser.

## Reading the evidence

`?` marks a check requiring independent evidence. Blank means the generator recorded no value or the dimension does not apply. Do not infer a pass from either. Descriptive values characterize code or inputs. For example, a file on disk says nothing about interrupted downloads. The browser evidence and [issue register](README.md) supersede these conservative markers for the exact cases exercised.

| Dimension | What the generator checks or records | Still requires review |
|---|---|---|
| Science, info, source | Catalog descriptions, facts and evidence present. Reference URLs parse as HTTPS or point to local files. Published image metadata includes a source and credit. Register includes the main reference or source hint | Primary records, epochs, provenance, permission, current availability and conflicting measurements |
| Geometry, texture, surface, lighting, air, identity | Model selection, selected meshes present, WebP base map header dimensions, atmosphere class or guide, rendered stellar color inputs and model limits | Actual GPU resolution, illumination, seams, depth, polar gaps, close views and distinction from peers |
| Spin, orbit, parent, surroundings, scale | Epoch axis lengths and nonzero short spin steps where a frame exists. Sampled positions at 12–13 December 2026 UTC. Positive finite scales where supplied. Parent back-links, child counts and existence of related records | Physical hierarchy versus collection membership, orbital solution, perturbations, occlusions, uncertainties and unit derivations |
| Zoom, camera, pointer, loading, cross-screen | Deep Sky guide stop and whole-number lens reach at a 1080 px viewport for model records, reversible mathematical yaw step, local model inputs, search link membership for main objects, belt and showers | Independent route visits, other zoom modes, end-user gestures, clipping, failure recovery and parity across devices |

## Reconciliation and limits

The baseline includes 292 Deep Sky records, including collections and diagrams. Of 82 worlds, eight are Solar System planets and 74 orbit other stars. The 123 stellar records include the Sun and 14 exoplanet hosts. The two sky charts reuse the same 101 bright stars. Three primary records carry visual companions and link to separate companion records. The 15 satellite records include Earth’s Moon. Of six dedicated asteroid views, four repeat belt objects by minor planet number. Jupiter’s Io and asteroid 85 Io, for example, are distinct. Ceres appears in the 480-object belt. There is no separate survey of dwarf planets or standalone comet model. The nine shower routes use simulated events.

The 88 constellation codes have 89 labels because Serpens is split. The generator checks coordinate finiteness across 266 boundary paths and 752 figure segments with 745 distinct coordinate pairs. These vertices are drawing inputs. The 5,609 cluster samples and 1,134 field samples receive individual numeric and ID checks. Redshifts refer to apparent sources and may include multiple images. The remaining secondary rows cover 45 galaxy annotations, six Night Sky presets, four solar layers and the ionosphere. Flight stops and Kolkata destinations include Street level and Bowbazar, which share a URL. Streaming buildings, user-selected places, decorative particles, tile pixels and runtime meteor instances lack a finite catalog of individual destinations.

## Review flags

Flags identify review candidates, not established failures. Use the prefix and row ID together as the issue key. The evidence columns and owning module locate each case. Implementation and verification remain open unless superseded in the issue register.

| Key | Priority | Current behavior and reason | Expected follow-up and limit |
|---|---|---|---|
| VIS-02/id | P1 | Shared stellar, planetary or volume treatment. The original meteor and lens flags have separate findings below. Shape, geography or depth may be unresolved | Compare close views, label illustrative detail and use independent geometry only if justified. A shared technique alone does not establish pixel duplication |
| BH-01/id | P1 | Both sources share one non-spinning metric. Plasma structure and motion are inferred | See [separate EHT comparisons](black-holes.md). Display inclination is a model parameter |
| MET-01/id | P1 | Nine peak finders share a tangent-plane projection and illustrative trails | See [per-shower review](meteors.md). Surroundings name the associated or proposed parent. The finder is independent of a local sky forecast |
| LUN-01–03/id | P1 | Two northern coverage gaps, varying texture detail across twelve moons and clipped highlights on Triton | [Coverage review](moon-coverage.md) and [pixel results](moon-pixels.csv). A mask on a source texture cannot supply missing observations |
| BELT/id | P1 | Fitted shapes and alternate pole solutions rely on incomplete observational constraints | Compare against the linked model, [shape audit](../README.md) and [photometry](../photometry.md). Show alternate interpretations where defensible |
| SPIN/id | P1 | Absolute model period differs by over 1% from the bundled belt catalog. Signed rates preserve spin direction | Review both measurements and inspector disclosure. A difference does not justify overwriting either value |
| GEO/id | P1 | Heights at rooftop and street stops include estimates, particularly when footprints lack height data | Inspect the source overlay against representative surveyed buildings. Retain the fallback legend and avoid inferring unseen detail |
| SKY/id | P2 | Mensa and Microscopium have labels but no figure segments in the selected transcription | Explain coverage and check the original transcription before drawing any additional segments |

## Browser evidence snapshot

Create a fresh results directory per tested revision. Run `run.mjs`, `compare.mjs`, `catalog.mjs`, `layouts.mjs` and `belt.mjs` from `tests/rendering` with `RESULTS` set to its absolute path. Preserve exit codes and logs. Use the same directory only for tests against the same build. The default results directory may contain stale output. From the repository root import only the files from this run.

```sh
node scripts/atlas-evidence.mjs "$RESULTS" "$TESTED_REVISION" > research/audit/browser-snapshot.csv
```

The revision is an operator-supplied label. Use a candidate label for uncommitted builds. Verify the imported artifact totals against the logs. Source files do not carry a build hash. Only objects with evidence appear. Unreported modes, omitted rows and empty cells are unverified. A reported measurement can come from a failed suite. Check process results separately, particularly for `compare.mjs`, which writes metrics before reporting failures.

- **C** Chrome, **B** Chromium, **F** Firefox, **W** WebKit, **S** SwiftShader Chromium. Lowercase **g** denotes a WebGL-enabled run, **c** a fallback run. Some objects always use CPU rendering. WebKit fallback simulates unavailable WebGL. The codes do not establish physical GPU acceleration.
- **poses** records isolated 108 px captures per engine and mode. For example, Cg3 means three Chrome WebGL-run poses. **compare** counts paired poses per engine. **maxRGB** is the largest reported mean premultiplied channel difference per nominal disk pixel across available comparisons, in 8-bit channel units.
- **deep**, **local**, **planet**, **system** and **shower** identify route checks by engine, mode and viewport width in CSS pixels. Deep Sky also samples canvas contrast. The scripts check selected layout bounds and routing with reduced motion. **issues** preserves reported problems and flags whole result batches containing unattributed page errors.
- **encounter** records the isolated 80 px brightness and motion threshold checks on the belt or a simulated shower. **inspector** and **pagesInspector** identify local and Pages belt dialog exercises respectively. They test rotation, zoom, reset and lighting through the inspector. Only explicitly numbered results count. The other columns reflect local scripts.

## Snapshots from 16 December

Each file is a separate observation. Join by `id`. Do not sum rows. The duplicate Explorer paths for planet profiles and local scenes are intentional.

| File | Tested scope | Evidence boundary |
|---|---|---|
| [Model and inspector checks](browser-snapshot.csv) | 15 output files, 220 globe and stellar records, 480 numbered belt objects | Staged builds. Inspector run after Earth texture work, pixel pairs after the moon and star fixes. These two families ran at different stages. Only the applicable columns are populated |
| [Deep Sky checks](sky-checks.csv) | 30 files, all 292 records, including collections | Candidate for bb195b7 with the final Deep Sky layout and hit checks. Precedes the last Explorer-only CSS and frame changes |
| [Explorer checks](explorer-checks.csv) | 36 files, 326 routes across 244 distinct IDs, plus 489 encounters including nine shower IDs already on the route list | bb195b7 application files, including the final Explorer hit check. Encounter tests use isolated renderers. The six sets of 489 include all 480 belt bodies |

All three engines exercised both modes for each layout at 1366 × 850, 768 × 1024, 390 × 844, 360 × 740 and 844 × 390. A visible action must receive a center hit on its own element or a descendant. A local body must have its own active model target. The [verification log](verification.md) distinguishes local from public tests. The later flight fix changes only the atmosphere page, script and CSS.

The spin screen identified 11 objects with periods differing by more than 1%. All 11 generated model notes disclose the difference. The numbered DAMIT cases are 181, 241, 366, 410, 449, 496 and 513. The study or fit cases are 346, 358, 397 and 429. Retain both values and their source labels pending a study-level review. Of the 480 records, 34 have alternative pole links. A different fit alone does not prove an incorrect pole.
