# LOAD-02 · Titan and outer moon loading

**P1, local mitigation verified.** All six [post-deployment visits](titan-pages.csv) showed a working Titan. Fault injection ran locally. The original [public loss of Titan](verification.md#black-holes-showers-and-outer-moons) still has no attributable network trace. In a separate read-only public check on 17 December 2026 IST, Chrome, WebKit and Firefox each loaded [Explorer](https://abhranilp1998.github.io/Planetory/#/local/titan) and [Deep Sky](https://abhranilp1998.github.io/Planetory/cosmos.html#titan). All six visits completed both WebP requests once with HTTP 200, rendered a selectable Titan and opened its haze explanation. This was a pre-publication baseline. The original cause remains open.

## Reproducible faults

The comparisons used the [8ff681b source](https://github.com/abhranilp1998/Planetory/commit/8ff681b) and the local candidate with the same fixtures. The [moon loader](../../dist/moon-model.js) serves all 12 mapped outer moons. Titan was the focus of the network tests.

| Case | Previous behavior and cause | Expected behavior and local result |
| --- | --- | --- |
| LOAD-02a · P1, Explorer | A connection reset on the preview plus an HTTP 200 containing only four bytes of the full map left the model unavailable. Both failed requests stayed cached until explicit Retry. | One shared fresh request per file restored the model without input on all three engines. A usable preview still allows an explicit Retry HD. |
| LOAD-02b · P1, Deep Sky | When only the preview failed, the selected globe appeared. The small marker path required the preview and painted a transparent center, alpha 0. | Reuse the decoded full image while resident. The marker returned ready with center alpha 255 across all three browsers, with no additional transfers. A marker alone never starts an HD fetch. |
| LOAD-02c · P1, rapid return | The six-entry cache evicted pending work. A controlled Image double recorded two allocations for one held Titan detail after seven other visits. A stale prepare could also start another request. Browsers coalesced the held URL even before the change. | Share pending requests until settlement and limit the settled detail cache to the six most recently used maps. Late completions inspect their own assets. The unit test now sees one Titan detail allocation. Each browser showed a usable preview while HD was held and loaded HD on return. |

The [asset deadline](../../dist/model-loading.js) stays at 15 seconds per attempt. Automatic recovery skips an expired pair and waits for a subsequent status check if the browser reports offline. It runs at most once per preview asset in the page. A continuing outage gives the user Retry. In the persistent Deep Sky fixture, two attempts per file settled, no requests followed during a 450 ms observation window and Enter restored both files on the third attempt. Unit tests also polled an unavailable model 90 times and exercised concurrent retry calls.

## Checks and limits

The [browser test](../../tests/rendering/moon-loading.mjs) ran at 360 × 740 with emulated touch and reduced motion in Chrome, WebKit and Firefox with WebGL disabled in Firefox. It sampled a 32 × 32 square centered on the visible model target. All 1,024 pixels met the amber haze threshold on each recovered frame. A separate probe verified decoded HD and drew a 50-pixel marker without starting another request. The test used touch to open the source note. It saves screenshots and request traces with filenames, retry flags and outcomes. This tests rendering presence and recovery, with no claim about haze fidelity.

The seven [loading tests](../../tests/moon-loading.test.mjs) failed in five cases before the change. All seven now pass, as do the 17 related model and coverage tests. The [Sources sweep](../../tests/rendering/moon-sources.mjs) checked all 12 moons on both screens across three browsers, including touch Retry after two deliberate failures of each Titan map. The [detail sweep](../../tests/rendering/moon-detail.mjs) passed all 72 close-up captures across the WebGL and software paths.

The [shared recovery suite](../../tests/rendering/recovery.mjs) passed Pallas, Miranda and Earth retries and the animated Miranda approach in all six browser/renderer combinations. Each default browser also recovered Tycho detail after its real deadline with one request.

Playwright routing affects browser caching. The fixtures simulate interruptions and corrupt bytes locally. They cannot reproduce ordinary network conditions or establish a server fault. Pending downloads may temporarily exceed the settled cache limit. Once a full image is evicted, a marker with a failed preview needs a successful subsequent load. No physical phone, long-running memory study or live fault injection is claimed.

## Repeating the checks

Run from the repository root with the rendering dependencies and browsers installed. Use `BASELINE=1` only with the test copied into an archived pre-change tree. It expects the old failure behavior. `PAGES=1` performs just the clean public visits.

```sh
export RESULTS="$(mktemp -d)"
node --test tests/moon-loading.test.mjs tests/models.test.mjs tests/moon-coverage.test.mjs
node tests/rendering/moon-loading.mjs chrome webkit firefox
node tests/rendering/moon-sources.mjs chrome webkit firefox
node tests/rendering/moon-detail.mjs chrome webkit firefox
node tests/rendering/recovery.mjs chrome webkit firefox
PAGES=1 node tests/rendering/moon-loading.mjs chrome webkit firefox
```
