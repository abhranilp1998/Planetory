# Six P1 fixes for Orbital Atlas

Branch `development/ideas` · Baseline [796512c](https://github.com/abhranilp1998/Planetory/commit/796512ceecd2a7b57e3e9f6d43ac0ec74f8c1b33) · Local verification

All six failures were reproduced before editing the application. The original 269 Node tests passed on that baseline. The new checks exercise the public controls in a browser and interrupt individual requests on a local server.

## Acceptance checklist

- [x] Keep surface movement out of Quick jump and restore keyboard control after dismissal.
- [x] Move keyboard focus to the Explorer content without changing the current route or simulation.
- [x] Remember the immediate Explorer departure for every Deep Sky link and scripted trip.
- [x] Protect startup from failed or stalled modules and isolate deep-field samples from planet startup.
- [x] Allow new swipes and pinches during optional imagery loads while keeping terrain checks.
- [x] Recover from failed catalog and street module dependencies, including WebKit retries.

## Reproduce the checks

From the repository root, use Node.js 24 or newer, an installed Chrome and the Playwright browsers. The [README](../../README.md#browser-rendering-checks) covers installing test dependencies. The focused run includes Quick jump. The full run adds rendering, route, motion and layout checks.

```sh
node --test tests/*.test.mjs
npm --prefix tests/rendering test -- --p1
npm --prefix tests/rendering test
```

For a manual walkthrough, start the [local server](../../README.md#run-locally). The links below point to loopback. The automated cases use a temporary server on a free port. They block external requests, use fresh browser storage for each case and save screenshots under `tests/rendering/test-results/p1/`.

## 1. Quick jump on the street

Open [Street level](http://127.0.0.1:4176/atmosphere.html#surface) and choose **Explore surface**. Press `/` and type `andromeda` one key at a time. Previously the walking handler consumed letters, leaving `nrome`. Repeat with `saturn`. Both names must remain complete. Check the heading, walking status and miniature plan.

Press Escape to return to the surface canvas. Press W to walk three metres, then reopen Quick jump and press Enter on Andromeda. The [surface controls](../../dist/surface.js) ignore handled events, text composition, editable controls and dialogs. Opening a dialog also cancels queued steps.

## 2. Skip to explorer

On [Mars](http://127.0.0.1:4176/#/planet/mars), pause time and zoom in. Focus **Skip to explorer** and press Enter. The [Explorer handler](../../dist/app.js) focuses the main region without writing `#main` into the route. The URL, history length, paused time, camera and scroll position must stay unchanged.

Repeat on the [Solar system](http://127.0.0.1:4176/#/system/sol), [Geminids](http://127.0.0.1:4176/#/shower/gem) and [Star systems](http://127.0.0.1:4176/#/systems) library. Press Back from the library to revisit Geminids.

## 3. Return from Deep Sky

The [shared navigation handler](../../dist/navigation.js) records the departure before switching documents, including when motion is reduced. Deep Sky accepts only recognized Explorer route shapes. The return link restores the route. It does not save a camera pose or simulation time across documents.

Use one tab and select **Planet explorer** after each trip.

| Start in Explorer | Action | Deep Sky destination |
| --- | --- | --- |
| [Saturn](http://127.0.0.1:4176/#/planet/saturn) | Deep Sky header link | Universe |
| [Earth](http://127.0.0.1:4176/#/planet/earth) | Moon shortcut | Moon |
| [Vega](http://127.0.0.1:4176/#/local/vega) | Primary action | Vega |
| [Solar system](http://127.0.0.1:4176/#/system/sol) | Zoom out | Star systems |
| [Geminids](http://127.0.0.1:4176/#/shower/gem) | Quick jump to HIP 32349 | Sirius |

The [navigation tests](../../tests/rendering/p1-navigation.mjs) also exercise Back and Forward, a fresh direct link, and session storage throwing an exception. With no usable stored route, the link opens Earth.

## 4. Interrupted startup and telescope data

The [startup script](../../dist/startup.js) runs independently of the application modules. Explorer and Deep Sky keep controls inert and hidden until the first route is initialized. A failed import shows **Reload page**. A slow import offers the same choice after eight seconds. A late success removes the notice and returns keyboard focus to the main region if the reload button had focus. A failure of the recovery script alone leaves the application usable.

The [recovery tests](../../tests/rendering/p1-recovery.mjs) interrupt `scene.js`, `cosmic-scene.js` and `navigation.js`. They check the requested route, the model target and a working information dialog after recovery. The slow cases hold the download through the deadline, then allow the original request to finish.

A separate case observes requests while opening Earth, Mars and search. The 71,482-byte sample file loads on demand for spectroscopic models. A simulated 503 on [JADES](http://127.0.0.1:4176/cosmos.html#jades) leaves **Full image** usable. Retry requests a fresh sample URL. The Hubble Ultra Deep Field and SMACS 0723 then reuse the result in that document.

[Generated counts](../../dist/redshift-counts.js) come from the same published samples as the models. JADES has 929 sources, the Hubble field has 68 and SMACS 0723 has 137. The Veil Nebula uses an illustration. Run `node scripts/update-policy.mjs` after changing the samples.

## 5. Touch during slow downloads

The [touch tests](../../tests/rendering/p1-touch.mjs) send Chrome touch events at 390 × 844 with ordinary and reduced motion. They hold satellite requests open, swipe to 420 km and continue to the mesosphere. A long two-finger spread advances one stop. Pinching inward and swiping down reverse the flight.

The test also changes direction during a terrain load, checks that the surface stays closed until the mesh is ready, releases late satellite responses and enters the street. The [flight controller](../../dist/atmosphere.js) checks that each response still belongs to the current selection. On the street, one finger controls the viewing direction.

## 6. Search and street recovery

Fail the first request for each file separately. The [recovery tests](../../tests/rendering/p1-recovery.mjs) use a real HTTP 503 response and click the recovery controls.

| View | Entry files | Child dependencies | Working action after recovery |
| --- | --- | --- | --- |
| [Collections](http://127.0.0.1:4176/contents.html#collections) | `atlas-search.js` | `cosmic-objects.js` | Search for Sirius and open the result |
| [Victoria Memorial](http://127.0.0.1:4176/atmosphere.html?kolkata=memorial#surface) | `street-data.js`, `street-render.js` | `street-codecs.js`, `street-software.js` | Enter and leave the surface at the named landmark |

A new entry URL can still resolve to a failed child module in WebKit. After an unsuccessful retry, **Reload page** starts a new document at the same public address. Reopen search and retype the query. For manual or device locations, reloading restores the Kolkata sample. A separate test uses synthetic coordinates and two consecutive failures to verify that the URL never contains the private target.

## Two additional failures from the full suite

Both reproduced separately on the original `796512c` checkout. The six P1 fixes are in `11d51c8`. The follow-up changes are separate.

- [Feedback and location](../../tests/rendering/location.mjs) found that **Edit this entry** linked Kepler-90 to `astronomy.js`. The orbit calculation creates a copy of the source record. Matching the system ID now locates the measured catalog for Kepler-32 and Kepler-90. Only the source-file column changed in the [register](register.csv), covering 17 system, star and planet entries. The original browser test passed in Chrome, WebKit and Firefox. It inspects the link without opening the editor.
- [Explorer wheel navigation](../../tests/rendering/scroll-explorer.mjs) stalled on the return from the solar map to Earth. A delayed Sun preview opened over Earth's label. The wheel event reached the preview button. Changing levels now clears the old preview timer. The test checks that the card stays closed before zooming back into Earth. The full journey passed with both rendering modes in each browser.

## Verification scope

The focused command passed 58 P1 cases plus three Quick jump journeys with Node 26.0.0 and Playwright 1.66.0. Chrome 159 ran 22 P1 cases, including real touch events through the browser protocol. WebKit 27.2 and Firefox 162 each ran 18 P1 cases. The generated screenshots include the street search, paused Mars after Skip, the return to Earth, the interrupted and recovered models, the touch flight and WebKit's reload prompts.

All 271 Node tests passed. The Explorer sweep covered 326 routes and the Deep Sky sweep covered 292 destinations at each of five viewport sizes in three engines with two rendering modes. The sweeps reported zero layout problems in 18,540 observations. An additional rendering pass checked 13 relevant subjects in all six engine and rendering combinations.

All 37 tasks listed in the [standard runner](../../tests/rendering/isolated.mjs) passed across staged local runs. The initial broad run continued after the two failures described above. Both affected scripts passed on rerun, then the complete focused command passed again. The separate `fine-motion.mjs`, `preview-motion.mjs`, `volume-motion.mjs` and `world-detail.mjs` checks also passed in all three engines. The last check compared 74 exoplanet maps per browser.

These checks use headless desktop browsers and simulated mobile viewports. They do not measure a physical phone, OS keyboard, real touch hardware, live satellite availability or the frequency of network failures. No production failure was injected. This work is separate from the published Pages build.
