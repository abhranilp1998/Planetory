# Science checks · 16 December 2026

These checks address [SCI-01, SCI-02 and OBS-01](README.md). Re-run the local assertions with `node --test tests/science.test.mjs`. Public services and their response times can change.

## SCI-01 · Composite exoplanet measurements

The [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html) explains why its composite rows can combine values from different publications. For each of 74 orbits, estimate the host mass in solar units as `(a / AU)³ / (P / 365.25 days)²`, neglecting planet mass. This is a consistency check using Kepler’s third law. The three systems with a maximum-to-minimum ratio above 1.2 receive a specific warning. The 20% threshold is an editorial screen. Smaller differences can also matter and a statistical test would require uncertainties and covariances.

| System | Lowest inferred mass | Highest inferred mass |
|---|---:|---:|
| TRAPPIST-1 | 0.090 | 0.090 |
| [Kepler-186](https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-186) | 0.232 | 0.637 |
| TOI-700 | 0.411 | 0.422 |
| HD 110067 | 0.800 | 0.801 |
| Kepler-444 | 0.750 | 0.752 |
| Kepler-102 | 0.803 | 0.804 |
| K2-138 | 0.934 | 0.935 |
| Kepler-62 | 0.691 | 0.699 |
| [Kepler-32](https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-32) | 0.479 | 1.270 |
| Kepler-18 | 0.970 | 0.973 |
| Kepler-11 | 0.947 | 0.966 |
| [Kepler-90](https://exoplanetarchive.ipac.caltech.edu/overview/KOI-351) | 0.946 | 1.237 |
| Kepler-33 | 1.289 | 1.292 |
| Kepler-223 | 1.041 | 1.043 |

Kepler-32 c has a catalog semimajor axis of 0.09 AU and a period of 8.7522 days. The resulting 1.27 solar masses differs substantially from the system’s 0.58. The [orbit review](exoplanets.md#sci-01--p1--orbit-consistency) retains those catalog fields and distinguishes the simulated semimajor axis. All 18 planets in the three flagged systems now use a common stellar mass per system for their circular orbits, scale and derived estimates. This fixes the internal mismatch in the display. It cannot resolve disagreements between the source studies or model transit timing variations.

## SCI-02 · Stellar classifications

Checked all 101 named chart positions against [NASA HEASARC’s Yale Bright Star Catalog](https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html), using the [TAP service](https://heasarc.gsfc.nasa.gov/xamin/vo/tap/) on 16 December 2026. Query used for the screening pass

```sql
SELECT hr, alt_name, spect_type, ra, dec, hd FROM bsc5p WHERE vmag < 3.3
```

Compared the J2000 positions within 0.002 degrees using RA hours × 15 and a cosine correction in declination. Rigil Kentaurus and Toliman fell outside that radius. Acrux and Castor each had two candidate rows. The other 97 yielded single candidates. This screen highlights disagreements, since classifications differ by component and study. The generated HYG v4.0 extract and its CC BY-SA attribution remain intact.

| HIP | Star | Problem | Sourced treatment |
|---|---|---|---|
| 24608 | Capella | M1 composite field used for the whole system | [Torres et al.](https://doi.org/10.1088/0004-637X/700/2/1349) measured the bright pair. G8 III + G0 III, approximately 104 days. [Relative radii](stellar.md) now show both giants |
| 54061 | Dubhe | F7 V companion/composite field | HR 4301, K0 IIIa. [Pointer stars](https://nightsky.jpl.nasa.gov/news/236/) |
| 9640 | Almach | B8 V conflicts with the orange primary | HR 603, K3− IIb. [Double-star observing guide](https://nightsky.jpl.nasa.gov/media/documents/attachments/tesmn16031.pdf#page=2) |
| 72105 | Izar | A0 conflicts with the warm primary | HR 5506, K0− II–III. The same observing guide identifies ε Boötis as a giant with a blue-green companion |
| 39429 | Naos | O5IAf failed the giant classification rule | [BRITE study](https://doi.org/10.1093/mnras/stx2671) gives O4 I(n)fp, a spectroscopic supergiant |

The atlas still uses combined catalog color indices when stars are unresolved. Surface detail and motion remain illustrative. The [later companion review](stellar.md) added two disks for Capella and separation diagrams for Almach, Dubhe and Izar. Naos retains a single illustrated photosphere. Other catalog differences, especially finer spectral subtypes and multiple systems, need further individual spectroscopy review. SIMBAD’s query endpoints did not return usable data in this run.

## OBS-01 · Age of NOAA observations

At 17:39:43 UTC on 16 December 2026 the [SWPC one-minute feed](https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json) returned 3,846 records. The app parser selected the active SOLAR1 observation at 17:36 UTC with overall quality 0, speed 381.9 km/s and density 1.86 cm⁻³. This was one network sample. It cannot establish continuous availability or the correctness of the bundled historical fallback.

Local deterministic tests cover expiry during a pending request, a tab hidden for over 15 minutes, an outage with no cache, a regressing timestamp, malformed dates, inactive spacecraft and bad quality. Live expires after 15 minutes even if a new request has yet to complete. Cache and archive states remain separate. The clock depends on the device’s UTC setting.

## Interaction evidence

In an isolated local Chrome software-rendering session, opened all five star profiles in Deep Sky and Kepler-32 c in Explorer at 390 × 844, then Kepler-186 in Deep Sky at 1280 × 800. Used I to open each profile, checked Overview, selected Sources, verified the destination URL in the panel and dismissed with Escape. Checked screenshots of Capella and both Kepler examples. These were simulated viewports with reduced motion and external requests blocked. Separate source checks used the services linked above.
