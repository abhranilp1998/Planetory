# Belt model audit · 15 December 2026

[One row per asteroid](asteroid-audit.csv) covers all 86 diameter references and the dimension-based Gaspra approximation in f4c25da. Rows reflect the original archives, including alternate solutions and disagreements. A blank fit does not mean a spherical body.

- The [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) agreed with all 480 names, numbers, orbital elements and physical parameters at the precision displayed in the site catalog. The orbital epoch is JD 2461200.5 TDB. The audit date is separate.
- The [DAMIT catalog](https://damit.cuni.cz/projects/damit/exports) provided 98 candidate solutions for 64 targets. Search by number and verify the name. Substitute any model ID in [this model URL](https://damit.cuni.cz/projects/damit/asteroid_models/view/16306). The archive listed no linked article for many recent solutions. These need explicit archive attribution without guessing authors. See [Ďurech et al. 2010](https://doi.org/10.1051/0004-6361/200912693) and the [license](https://damit.cuni.cz/projects/damit/pages/about_damit).
- The [ESA Gaia DR4 Solar System table](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_source.html) contains spin and ellipsoid fits. Negative periods indicate retrograde rotation. Blank axis fields with flag 2 mean that the period was ambiguous. Bits 3 and 4 warn about residuals and periods outside the preferred range. Ratios are dimensionless. The table gives estimated errors. A single ellipsoid cannot describe both components of a binary.
- Also checked the [NASA PDS shape directory](https://sbn.psi.edu/pds/shape-models/files/), the [JPL radar model index](https://echo.jpl.nasa.gov/asteroids/shapes/shapes.html) and NASA PDS [Thomas](https://sbn.psi.edu/pds/resource/oshape.html) and [Stooke](https://sbn.psi.edu/pds/resource/doi/stkshape_1.0.html) collections. Their Gaspra entries distinguish the Galileo flyby products from lightcurve solutions.

Run `python3 scripts/asteroid_audit.py /path/to/empty-cache` from the root to recheck the cohort. The script saves raw archive responses outside the site, records SHA-256 fingerprints and refreshes the CSV. Use a fresh directory for a new retrieval. A changed SBDB record requires review before the audit will complete. The site never requests the research catalogs from a visitor's browser.

## DAMIT selection

[All 98 files](damit-solutions.csv) include the source URL, SHA-256 digest, pole coordinates, period, input and packed vertex counts, and whether the site displays that solution. Run `python3 scripts/damit-pack.py /path/to/cache --audit` after the audit. Each candidate must pass topology validation after quantization and welding. The site loads one file per selected object. The other solutions remain linked from the inspector.

The closest JPL period breaks most ties. For Gaspra we prefer the pole near 20° ecliptic longitude, consistent with the [Galileo encounter guide](https://planetarydata.jpl.nasa.gov/img/data/individual_investigation/go_nims_encounter_guide/document/go_1104-ganimsgd.pdf). Equal ranks use the lowest model ID for reproducibility. This selection does not resolve mirror-pole ambiguity. Gaspra uses DAMIT 771, not a Galileo plate file. Aline's longer solution agrees with JPL. For Eucharis and Germania, the selected DAMIT periods differ from JPL by more than 1%. The inspector distinguishes the model period from the catalog value.

## Additional models

- [VLT/SPHERE](https://observations.lam.fr/astero/3Dshape/) provided [three direct OBJ products](sphere-models.csv) from ESO programme 199.C-0074. Run `python3 scripts/sphere-pack.py /path/to/objects` with those filenames to normalize and quantize them using the same closed-surface checks as DAMIT. MPCD is the higher resolution reconstruction for Nemesis and Bamberga. The repository offers ADAM for Adeona. The displayed periods follow [Vernazza et al. 2021, Table A.1](https://doi.org/10.1051/0004-6361/202141781). For Nemesis, the archive parameter file reports 77.86188382 h, about twice the 38.9325 h listed by both the article and JPL.
- [Antiope](https://arxiv.org/pdf/1406.6555) uses the component semiaxes, separation (171 km) and synchronous period (16.5051 h) of the Descamps et al. Roche solution summarized in the introduction. The barycenter assumes equal density. The more recent SAGE reconstruction has a 176 ± 4 km separation and irregular components. Those parameters are not mixed into the older fit.
- Six ellipsoids use the first Gaia solution in the audit. Five have flag 0. Vienna has flag 8 and appears as tentative. Its rotation period and that of Lotis disagree with JPL. The two retrograde solutions use signed periods. The camera orientation and starting longitude are for inspection. These are normalized proportions with uncertainties, not measured topography.
- [Broughton's occultation compilation](https://www.asteroidoccultation.com/observations/Asteroid_Dimensions_from_Occultations.html) gives full triaxial estimates for Wilhelmina and Patientia. Eurydike uses the **inconclusive** Tun+02 entry in the [Poznań Asteroid Spin Vectors database](https://www.astro.amu.edu.pl/ASV/asv.csv). Its ratios are a/b and b/c. The renderer inverts the latter for c. The site does not infer three axes from a single projected ellipse.

## Individual review

[Open the 87-object index](objects.md) to go straight to an inspector or its source. There are 68 archival meshes, one binary fit, seven other ellipsoid estimates, three tentative ellipsoid estimates, one experimental fit, one radar hypothesis and six lightcurve illustrations.

- [Hermentaria](https://doi.org/10.1017/S1743921315008777) uses the published approximate axial proportions. The study gives two comparable poles with 17.79 h periods. JPL gives 28.523 h. This fit joins Vienna and Eurydike in the tentative group.
- [Glauke](https://echo.jpl.nasa.gov/asteroids/ostro%2B2001_glauke.pdf) displays the **assumption** used to interpret radar echoes in Ostro et al. 2001. The 2.5 to 1 elongation was motivated by a lightcurve amplitude. No radar surface map is implied. The Gaia solution with flag 24 fails the residual and period quality screens.
- [The eight least certain shapes](photometry.md) include the Apollonia experiment, Glauke hypothesis and six lightcurve illustrations. Compare each with its diameter reference and explore the data behind it.

## Reproduce the visual review

With the rendering test dependencies installed, run `node tests/rendering/asteroid-review.mjs --index` from the repository root. This regenerates the index and a standalone local report at `tests/rendering/test-results/asteroids.html` from actual paired renderings. The images are independently framed for inspection. The Markdown index is published without bundling the previews into the application.

The browser test in `tests/rendering/belt.mjs` opens each inspector, checks canvas visibility, compares the pixels after rotation and magnification, and verifies that Reset restores the opening image. It runs as part of the isolated rendering suite. Set `BELT_NUMBERS` to comma-separated catalog numbers for a subset or `PAGES=1` to check the published site. Run browser processes from an isolated temporary copy.

## 16 December 2026 · Survey cross-check and reflectance

The [Ďurech & Hanuš survey](https://doi.org/10.5281/zenodo.22812438) contains full and partial pole solutions. The partial archive supplies Undina's actual 574-vertex convex reconstruction, model 92_1. The period is 15.936194 hours. The pole longitude is undetermined. We preserve the published triangles, normalize the coordinates and quantize them to 16 bits under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The survey's single convex solution for Antiope cannot resolve its two components.

The two survey indexes and [MacLennan et al. 2026, Tables B.1 and B.2](https://vizier.cfa.harvard.edu/viz-bin/VizieR?-source=J/A%2BA/707/A131) have no matching shape solutions for 288, 294, 358, 379, 422, 457, 465 or 469. MacLennan gives additional ellipsoid fits for 228 and 459. Their periods agree closely with DR4, but the short axes are model dependent.

The renderer uses ESA/Gaia/DPAC [DR4 mean reflectance](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_reflectance_spectrum.html) at 480, 520, 560, 600 and 690 nm for 479 objects, accepting only flag 0. Laetitia has no DR4 spectrum. Its five values interpolate adjacent, good [DR3 bands](https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_reflectance_spectrum.html). The display weights the two red channels and the two green channels separately and applies a 2.2 gamma approximation after normalizing by peak response. The resulting tint describes relative reflectance under neutral light. Neither brightness nor terrain is a calibrated photograph.

Run `python3 scripts/belt-survey.py /path/to/cache` with a fresh cache to repeat the queries and verify the archive checksums. It downloads the partial archive (136 MB) outside the site. Visitors load a compact table and only the requested mesh.
