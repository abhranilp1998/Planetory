# Object register and reproducible scope

Regenerate from the repository root with Node 24.2+ after changing catalog, routes, model inputs or search. The files stay outside the published site.

```sh
node scripts/atlas-audit.mjs
node --test tests/audit.test.mjs
```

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
| Zoom, camera, pointer, loading, cross-screen | Base Deep Sky zoom cap for model records, reversible mathematical yaw step, local model inputs, search link membership for main objects, belt and showers | Independent route visits, other zoom modes, end-user gestures, clipping, failure recovery and parity across devices |

## Reconciliation and limits

The baseline includes 292 Deep Sky records, including collections and diagrams. Of 82 worlds, eight are Solar System planets and 74 orbit other stars. The 123 stellar records include the Sun and 14 exoplanet hosts. The two sky charts reuse the same 101 bright stars. Three primary records carry visual companions and link to separate companion records. The 15 satellite records include Earth’s Moon. Of six dedicated asteroid views, four repeat belt objects by minor planet number. Jupiter’s Io and asteroid 85 Io, for example, are distinct. Ceres appears in the 480-object belt. There is no separate survey of dwarf planets or standalone comet model. The nine shower routes use simulated events.

The 88 constellation codes have 89 labels because Serpens is split. The generator checks coordinate finiteness across 266 boundary paths and 752 figure segments with 745 distinct coordinate pairs. These vertices are drawing inputs. The 5,609 cluster samples and 1,134 field samples receive individual numeric and ID checks. Redshifts refer to apparent sources and may include multiple images. The remaining secondary rows cover 45 galaxy annotations, six Night Sky presets, four solar layers and the ionosphere. Flight stops and Kolkata destinations include Street level and Bowbazar, which share a URL. Streaming buildings, user-selected places, decorative particles, tile pixels and runtime meteor instances lack a finite catalog of individual destinations.

## Review flags

Flags identify review candidates, not established failures. Use the prefix and row ID together as the issue key. The evidence columns and owning module locate each case. Implementation and verification remain open unless superseded in the issue register.

| Key | Priority | Current behavior and reason | Expected follow-up and limit |
|---|---|---|---|
| VIS-02/id | P1 | Shared stellar, planetary, meteor, lens or volume treatment. Shape, geography or depth may be unresolved | Compare close views, label illustrative detail and use independent geometry only if justified. A shared technique alone does not establish pixel duplication |
| VIS-01/id | P1 | Miranda and Triton have polar coverage gaps | Check rotated and default mapped views, preserve explicit uncertainty |
| BELT/id | P1 | Fitted shapes and alternate pole solutions rely on incomplete observational constraints | Compare against the linked model, [shape audit](../README.md) and [photometry](../photometry.md). Show alternate interpretations where defensible |
| SPIN/id | P1 | Absolute model period differs by over 1% from the bundled belt catalog. Signed rates preserve spin direction | Review both measurements and inspector disclosure. A difference does not justify overwriting either value |
| SKY/id | P2 | Mensa and Microscopium have labels but no figure segments in the selected transcription | Explain coverage and check the original transcription before drawing any additional segments |
