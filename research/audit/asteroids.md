# Asteroid provenance review · 17 December 2026 IST

## P1 · Missing study links

The belt inspector gave a database citation even for shapes with no associated study. It now distinguishes the database paper from individual studies, calls out missing links and shows [DAMIT's reliability indicator](https://damit.cuni.cz/projects/damit/pages/documentation) for the affected shapes. A flag is an archive assessment. It gives no statistical error on the shape or period.

We compared the 454 selected DAMIT identifiers against the [model-to-paper associations](https://damit.cuni.cz/projects/damit/exports/table/asteroid_models_references) and [bibliography](https://damit.cuni.cz/projects/damit/exports/table/references). Every set of IDs, short author name and year matched the shipped catalog. **63 records had no paper link in either source.** Their individual model pages also explicitly reported no references. An unlinked record leaves the publication history open. We retained the model links, alternative solutions and [DAMIT credit and license](https://damit.cuni.cz/projects/damit/pages/about_damit).

Of these 63 records, 61 carry flag 1.5/5 and version 2026-10-19. [Pomona](https://damit.cuni.cz/projects/damit/asteroid_models/view/16306) carries 3.5/5 and version 2024-10-11. [Gudrun](https://damit.cuni.cz/projects/damit/asteroid_models/view/5906) carries 3/5 and version 2020-12-04. The [per-model list](../../dist/damit-quality.js) includes five more DAMIT solutions with a period discrepancy and a linked paper. Dates describe model versions. Observation dates and independently published counterparts for the 63 remain unverified. An additional Zenodo comparison was blocked by HTTP 403.

## P1 · Rotation periods

All 480 shipped names and rotation periods matched the [JPL SBDB query](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) at catalog precision. Eleven selected model periods differ from the corresponding JPL period by more than 1% in magnitude. The threshold triggers review. The comparison preserves retrograde direction in playback. The inspector now derives both values from its active model and catalog record, avoiding duplicate rounded text. Alternate fits remain available where previously offered. None of these comparisons establishes a unique physical rotation solution.

| Register ID | Body | JPL h | Model h | Basis for playback |
| --- | --- | ---: | ---: | --- |
| SPIN/belt-181 | Eucharis | 52.23 | 62.136 | [DAMIT 16363](https://damit.cuni.cz/projects/damit/asteroid_models/view/16363) · flag 1.5, no study linked |
| SPIN/belt-241 | Germania | 15.51 | 11.49673 | [DAMIT 16383](https://damit.cuni.cz/projects/damit/asteroid_models/view/16383) · flag 1.5, no study linked |
| SPIN/belt-346 | Hermentaria | 28.523 | 17.789993 | [Wang et al.](https://doi.org/10.1017/S1743921315008777) · two pole solutions |
| SPIN/belt-358 | Apollonia | 50.6 | 25.31292 | [Atlas trial fit](../photometry.md) to 49 Gaia visits, prompted by a [25.304 h apparent period](https://minplanobs.org/MPB/issues/MPB_51-2.pdf#page=10) |
| SPIN/belt-366 | Vincentina | 12.7365 | 17.34844 | [DAMIT 16318](https://damit.cuni.cz/projects/damit/asteroid_models/view/16318) · flag 3 |
| SPIN/belt-397 | Vienna | 15.48 | 30.910463 | Gaia DR4 · flag 8, elevated residuals |
| SPIN/belt-410 | Chloris | 32.5 | 32.9963 | [DAMIT 4058](https://damit.cuni.cz/projects/damit/asteroid_models/view/4058) · flag 1 |
| SPIN/belt-429 | Lotis | 13.577 | 8.952947 | Gaia DR4 · flag 0 |
| SPIN/belt-449 | Hamburga | 36.516 | 18.0386 | [DAMIT 5401](https://damit.cuni.cz/projects/damit/asteroid_models/view/5401) · flag 1 |
| SPIN/belt-496 | Gryphia | 1072 | 1049.2 | [DAMIT 6122](https://damit.cuni.cz/projects/damit/asteroid_models/view/6122) · flag 1 |
| SPIN/belt-513 | Centesima | 4.79 | 5.32399 | [DAMIT 1542](https://damit.cuni.cz/projects/damit/asteroid_models/view/1542) · flag 2 |

The [ESA Gaia DR4 source table](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_source.html) returned the displayed Vienna and Lotis periods at six decimal places, another solution near 1045.186 h for Gryphia (flag 24) and blank periods with flag 2 for the other eight. DAMIT and Gaia use separate flag systems. The [Apollonia residuals](../gaia-fit-check.csv) favor the shorter trial in that analysis. Both fit the photometry. No model, catalog period or pole was replaced.

## Reproduction

Run from the repository root with Python 3, curl and Node. Use a separate empty cache for each fresh comparison. Reusing a directory replays saved responses.

```sh
python3 -B scripts/asteroid-provenance.py "$(mktemp -d)"
node --test tests/asteroid-provenance.test.mjs tests/rocks.test.mjs tests/belt-fits.test.mjs
```

The [verifier](../../scripts/asteroid-provenance.py) checks the join and bibliography for every selected DAMIT record. The bulk model table returned HTTP 500. For the 68 targeted records it instead checks the individual page for number, name, model ID, period, flag, version and any claimed missing reference. Use `--write` only after reviewing any change to flags or versions. This command refreshes the quality module alone. The offline tests check generated inspector disclosures, links and preview timing. They do not verify the physical pole, model geometry, visual layout or deployment.

## Inspector checks

Run `RESULTS="$(mktemp -d)" node tests/rendering/belt-studies.mjs chrome webkit firefox` with the rendering dependencies installed. Prefix the command with `PAGES=1` to compare the public deployment with the expected local records. The [browser test](../../tests/rendering/belt-studies.mjs) saves caption text, link destinations, overflow checks and screenshots. It checks external URLs without opening them.

The local run covered the 72 distinct affected inspectors in each browser. The sets overlap at Eucharis and Germania. In each run all required model, study, quality, alternative and JPL URLs were present where applicable. All 11 pairs of periods appeared with their catalog values. On Apollonia, toggling the diameter comparison twice restored the original caption.

| Local browser | Viewport in CSS pixels | Tallest caption in CSS pixels | Horizontal overflow |
| --- | ---: | ---: | --- |
| Chrome | 1366 × 850 | 129 | None detected |
| WebKit | 320 × 568 | 201 | None detected |
| Firefox with WebGL disabled | 390 × 844 | 163 | None detected |

At 320 × 568 the source text requires vertical scrolling. The Germania, Apollonia and Vincentina screenshots showed readable links after scrolling. The phone sizes are emulated viewports. These checks establish local display and link generation only.
