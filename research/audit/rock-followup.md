# Belt follow-up · 18 December 2026

Local checks supplement the [earlier baseline](rock-quality.md) and [render register](rock-quality.csv). Publication verification is separate.

| ID | Severity | Observed cause and expected behavior | Change and evidence | Remaining limits |
| --- | --- | --- | --- | --- |
| ROCK-09 | P1 | The old subpixel seam padding masked gaps while overlapping triangles still affected light and depth. Each displayed edge should have a matching reverse edge. | Implemented display-only retriangulation for Prymno and Modestia. Every belt mesh now passes directed edge pairing. Both repaired displays have Euler characteristic 2 and outward faces. | The two original meshes still have ten unmatched directed edges each. This is an explicitly disclosed display reconstruction. |
| ROCK-10 | P1 | Changing Sun angle rebuilt citations and repainted at full resolution. Smaller views could exceed the gesture budget until the diameter crossed 500 px. | Continuous relighting now shares the drag preview and restores full resolution on idle. Apply the budget by visible area. Five Chrome emulations at DPR 2 passed pinch, drag, keyboard slider changes and exact sampled reset. | Input was paced. No physical-device or sustained frame-rate claim. |
| ROCK-11 | P1 | Facts and rankings rounded the same JPL hours differently. Apollonia lost its period warning on switching to diameter. Users need the origin and playback choice in both modes. | Show the same stored JPL value in both places. Explain the time-compressed playback choice and preserve disagreement in the comparison. | Eleven periods remain scientifically unresolved, listed below. |

## Source geometry

Downloaded [6048](https://damit.cuni.cz/projects/damit/stored_files/open/65657/shape.txt) and [6085](https://damit.cuni.cz/projects/damit/stored_files/open/65863/shape.txt) again. Both SHA-256 values matched the bundled headers for [Prymno](../../dist/assets/rocks/damit-261.js) and [Modestia](../../dist/assets/rocks/damit-370.js). Credit goes to Hanuš et al. (2021) and [DAMIT](https://damit.cuni.cz/projects/damit/pages/about_damit) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Only the display index buffer changes. Two nearly coplanar triangle fans per body now use shared endpoints. The two overlapping end triangles are skipped. No vertex positions change. Normals, shadows and visible geometry use the same triangles. The earlier edge-padding workaround has been removed.

| Model | Zero-based vertex substitutions | Omitted zero-based faces | Archive → displayed triangles |
| --- | --- | --- | --- |
| 6048 | 235 → 231, 336 → 234 | 407, 592 | 2,042 → 2,040 |
| 6085 | 238 → 232, 338 → 237 | 409, 588 | 2,040 → 2,038 |

Chrome rendered all 488 presentations. Only those two opening image hashes changed. Neither position hash nor occupied pixel count changed. Across 96 poses per affected body at 1,280 px, zero transparent pixels had eight opaque neighbors. A separate before/after comparison at latitude 0.3 radians and yaw 120° for Prymno and 15° for Modestia found 41,344 and 4,198 changed green samples respectively, with identical alpha masks. An unchanged silhouette alone would miss these shading differences.

## Rotation evidence

Compared all 480 entries by numbered designation against [JPL SBDB Query](https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,name,rot_per&sb-ns=n&sb-kind=a&sb-class=MBA&sort=spkid&limit=951&full-prec=1) on 18 December 2026. 478 match numerically. Pallas and Vesta store rounded values of 7.81322 and 5.34213 h respectively. This comparison records the response on that date.

The table shows model magnitudes differing by more than 1% from JPL. The 1% threshold controls when the warning appears and carries no statistical significance. The preview preserves the selected shape solution and compresses a turn to 12–45 seconds. The discrepancy alone cannot establish the physical period.

| Object | Model source | Model hours | JPL hours |
| --- | --- | ---: | ---: |
| 181 Eucharis | [DAMIT 16363](https://damit.cuni.cz/projects/damit/asteroid_models/view/16363) | 62.136 | 52.23 |
| 241 Germania | [DAMIT 16383](https://damit.cuni.cz/projects/damit/asteroid_models/view/16383) | 11.49673 | 15.51 |
| 346 Hermentaria | [Wang et al. · Hermentaria](https://doi.org/10.1017/S1743921315008777) | 17.789993 | 28.523 |
| 358 Apollonia | [Apollonia photometry](https://minplanobs.org/MPB/issues/MPB_51-2.pdf#page=10) | 25.31292 | 50.6 |
| 366 Vincentina | [DAMIT 16318](https://damit.cuni.cz/projects/damit/asteroid_models/view/16318) | 17.34844 | 12.7365 |
| 397 Vienna | [ESA · Gaia DR4](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_source.html) | 30.910463 | 15.48 |
| 410 Chloris | [DAMIT 4058](https://damit.cuni.cz/projects/damit/asteroid_models/view/4058) | 32.9963 | 32.5 |
| 429 Lotis | [ESA · Gaia DR4](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_source.html) | 8.952947 | 13.577 |
| 449 Hamburga | [DAMIT 5401](https://damit.cuni.cz/projects/damit/asteroid_models/view/5401) | 18.0386 | 36.516 |
| 496 Gryphia | [DAMIT 6122](https://damit.cuni.cz/projects/damit/asteroid_models/view/6122) | 1049.2 | 1072 |
| 513 Centesima | [DAMIT 1542](https://damit.cuni.cz/projects/damit/asteroid_models/view/1542) | 5.32399 | 4.79 |

## Local regression evidence

The 24 rock and belt unit tests passed. Chrome, WebKit and Firefox each exercised 13 affected inspectors, then 72 provenance cases. The checks select JPL rotation from the comparison menu and verify the fact row on all 11 disagreements. Apollonia also retains the warning in diameter mode and restores its original caption. WebKit ran at 320 × 568 and Firefox at 390 × 844 for the provenance test.

The touch run used emulated widths 360, 390, 820, 900 and 1,024 CSS pixels. During expanded drags the observed preview buffers ranged from 139,707 to 140,288 pixels. After release, buffers ranged from 406,560 to 723,520 pixels. Median event-driven intervals were 33–34 ms with at least 20 ms input pacing. This cannot establish a 60 Hz guarantee.

Run from the repository root with rendering dependencies installed.

```sh
node --test tests/rock*.test.mjs tests/belt*.test.mjs
cd tests/rendering
export RESULTS="$(mktemp -d)"
node rock-quality.mjs chrome
node rock-touch.mjs
BELT_NUMBERS=261,370,181,241,346,358,366,397,410,429,449,496,513 node belt.mjs chrome webkit firefox
node belt-studies.mjs chrome webkit firefox
```
