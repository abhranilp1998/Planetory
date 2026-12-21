# Meteor showers · 17 December 2026 IST

## MET-01 · P1 · Peak finder and meteoroid illustrations

**Finding.** The previous finder moved one marker by a fraction of the sine of right ascension and a scaled declination. Its bright stars used a separate Earth camera. The shower’s actual radiant could not be identified against its star pattern. The tail could extend past the radiant at launch. On a paused date different streams could reuse the same example stone and wake, with speed only affecting motion. The inspector linked several parent associations to a general overview.

**Expected behavior.** A labeled radiant should sit among the relevant stars. Extrapolating any focused trail backward should reach it. The inspector should explain the measured shower properties and disclose which details are illustrations.

**Implemented locally.** The [finder](../../dist/explorer-sky.js) uses a tangent plane centered on each peak. Angular directions map to straight great-circle segments in this projection. East starts to the left and north at the top before roll. Pan, zoom and roll affect the marker, stars, linework and trails together. Tails stop on the outward side of the radiant. The selectable stars come from the existing [HYG subset](../../dist/bright-stars.js) by David Nash, CC BY-SA 4.0. With labels on, a shower loads the existing [Skymap transcription](../../dist/constellation-data.js) of IAU OAE patterns, credited there to Sinnott, Fienberg and MacRobert, CC BY 4.0. The guide uses only the named pattern and caches its projected coordinates. If the download fails, the bright stars and trail inspector remain available. A subsequent shower visit retries.

The [3D inspector](../../dist/meteor-model.js) still follows a simulated fragment. The event number, atlas time and shower code seed the mesh. Entry speed influences wake extent, color, travel and duration. The peak rate influences how often examples appear. These mappings are artistic. No measurement constrains the illustrated particle’s shape, spin, spectrum, shock structure, camera distance or brightness. The [NASA overview](https://science.nasa.gov/solar-system/meteors-meteorites/facts/) distinguishes a meteoroid from the visible meteor and any surviving meteorite.

## Sources and individual checks

The nine baseline windows, peaks, right ascensions, declinations, velocities and ideal rates in [astronomy.js](../../dist/astronomy.js) match the [American Meteor Society Class I table](https://www.amsmeteors.org/meteor-showers/2020-meteor-shower-list/). Its URL contains 2020, but the table heading at review was 2026. AMS credits the International Meteor Organization and Masahiro Koseki. Right ascension converts from hours and minutes using 15 degrees per hour. The two Aquarius streams use the same stars around different centers. The [inspector](../../dist/small-encounters.js) links each association below.

| ID | Shower | Peak RA, Dec in degrees | Entry km/s | Associated body and source |
| --- | --- | ---: | ---: | --- |
| shower-qua | Quadrantids | 230, +49.7 | 40.4 | [2003 EH1](https://science.nasa.gov/solar-system/meteors-meteorites/quadrantids/) |
| shower-lyr | Lyrids | 272, +33.3 | 46.6 | [C/1861 G1 Thatcher](https://science.nasa.gov/solar-system/meteors-meteorites/lyrids/) |
| shower-eta | Eta Aquariids | 337, −1.4 | 65.4 | [1P/Halley](https://science.nasa.gov/solar-system/meteors-meteorites/eta-aquarids/) |
| shower-sda | Southern Delta Aquariids | 340, −16.4 | 40.4 | [96P/Machholz, suspected](https://science.nasa.gov/solar-system/meteors-meteorites/delta-aquariids/) |
| shower-per | Perseids | 49.25, +58.1 | 58.8 | [109P/Swift–Tuttle](https://science.nasa.gov/solar-system/meteors-meteorites/perseids/) |
| shower-ori | Orionids | 96.25, +15.8 | 65.5 | [1P/Halley](https://science.nasa.gov/solar-system/meteors-meteorites/orionids/) |
| shower-leo | Leonids | 154, +21.8 | 69.7 | [55P/Tempel–Tuttle](https://science.nasa.gov/solar-system/meteors-meteorites/leonids/) |
| shower-gem | Geminids | 113.25, +32.4 | 33.8 | [3200 Phaethon](https://science.nasa.gov/solar-system/meteors-meteorites/geminids/) |
| shower-urs | Ursids | 219.5, +75.3 | 33.1 | [8P/Tuttle](https://www.amsmeteors.org/calendar/) |

**Limits.** AMS annual windows are applied to UTC calendar days, including the Quadrantids’ December rollover. The dates do not predict future maxima. The ideal zenithal hourly rate assumes dark skies and an overhead radiant. Peak coordinates are fixed near J2000 finder stars with no daily drift, epoch propagation, local horizon or observing conditions. Earth is shown separately for context. The photographic background, faint dust and ordinary Earth-view streaks are decorative. A paused shower opens with a single mid-flight example. Multiple active streams alternate on the ambient Earth view. Neither mode provides a live count.

## Verification

Run from the repository root after installing the rendering dependencies.

```sh
node --test tests/meteor-showers.test.mjs tests/meteor-model.test.mjs tests/camera.test.mjs
RESULTS="$(mktemp -d)" node tests/rendering/meteors.mjs chrome webkit firefox
```

Fourteen local tests passed. These include date boundaries, distinct projected patterns, direction of rotation, trail picking, pause and resume, geometry and depth. A fixed seed, camera and 400 × 200 frame yielded 3,020 far-wake pixels above the red-channel threshold at 33.8 km/s and 6,829 at 69.7 km/s. This detects visual differentiation only.

[Browser checks](../../tests/rendering/meteors.mjs) opened all nine routes with the clock paused and reduced motion enabled. Chrome at 1366 × 850, WebKit at 320 × 568 and Firefox with WebGL disabled at 390 × 844 each passed the log, inspector, source URL, text and overflow checks. Keyboard rotation changed rendered pixels and Home restored the starting frame. A mouse or touch selected a visible Quadrantid in each engine. The Firefox run interrupted the optional pattern request and observed a second request on a subsequent visit. Screenshots confirmed that the returned pattern was visible and the compact Earth label no longer collides with the season text.

The phone viewports were emulated. Prefix the browser command with `PAGES=1` after publication to test the deployed version. The public pass skips the simulated network failure.

### MET-02 and MET-03 · Calendar and short screens

The [short phone captures](evidence/p1-showers.png) pair the Geminids and Leonids above their respective inspectors. [Calendar tests](../../tests/rendering/shower-journey.mjs) fixed UTC to 14 December 2026. They entered Phenomena through its tab, selected the in-season Geminids, opened a trail with I and checked the associated body. With the clock paused, they returned through the calendar, selected the off-season Perseids and exercised label visibility, magnification, recenter, return to Earth and restoration of the current clock. All three engines recovered after one intentionally aborted constellation request in the local test. The finder and shower examples are simulations whether or not a stream is in season.

## Development update for 2027

The [IMO 2027 calendar, table 5, page 25](https://www.imo.net/files/data/calendar/cal2027.pdf#page=25) supplies the nine UTC peak days and activity windows for the 2027 calendar view. Choose the calendar by the year of the peak. The [Quadrantids entry](https://www.imo.net/files/data/calendar/cal2027.pdf#page=4) begins on 28 December 2026, peaks on 4 January 2027 and ends on 12 January. The December 2027 Quadrantids belong to the next January peak and fall back to typical dates. The other December showers keep their 2027 entries. The fallback labels the AMS 2026 dates as typical. The radiant, model velocity and rate retain the AMS values described above. Neither the date window nor its ideal rate predicts local visibility.

The [UTC boundary tests](../../tests/meteor-showers.test.mjs) cover every window and the December rollover. The [browser tests](../../tests/rendering/shower-journey.mjs) also switch the clock between 26 and 28 December 2026 and 26 December 2027, checking the caption and activity together. The browser journey opens the April 23 Lyrids in 2027 and checks both in-season and off-season choices in 2026.
