# Aligns astronomical reference checks

## Which angle is smallest?

An **appulse** minimizes the angle between two sight lines. A conjunction matches apparent ecliptic longitude or right ascension. These can occur at different times. The chosen viewpoint matters, particularly for the Moon. New and full Moon occur at geocentric Moon–Sun longitude differences of 0° and 180°. A phase alone cannot establish an eclipse. [USNO Astronomical Almanac glossary](https://aa.usno.navy.mil/faq/asa_glossary)

For a **spatial** check, compare simultaneous geometric position vectors from the Sun. A small angle puts the planets near the same ray from the Sun. Near 180° they lie on opposite sides. Neither case measures their physical distance from each other. The apparent grouping of several planets near the ecliptic is common. Any cutoff for group width, event duration or observing quality is a stated planning choice. [NASA on planetary alignments](https://science.nasa.gov/solar-system/planetary-alignments-and-planet-parades/)

## Independent ephemeris checks

The reference minima below were calculated from [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) on 29 December 2026. The comparison uses the [bundled Astronomy Engine 2.1.19](../dist/vendor/astronomy-2.1.19.js) directly, sampled every second near each minimum. Times are UTC. Extra digits make the checks reproducible. The largest differences in this sample were 114 seconds and 0.00081°. This sample does not establish an error bound for other events.

| Bodies | Viewpoint | Date | Horizons minimum | Angle | Engine minimum | Angle |
|---|---|---|---|---:|---|---:|
| Venus, Jupiter | Earth center | 2025-08-12 | 06:39:11 | 0.860463° | 06:37:17 | 0.860389° |
| Venus, Jupiter | Kolkata | 2025-08-12 | 06:37:10 | 0.860686° | 06:35:17 | 0.860608° |
| Moon, Jupiter | Earth center | 2027-01-23 | 23:21:27 | 1.355953° | 23:21:19 | 1.355342° |
| Moon, Jupiter | Kolkata | 2027-01-23 | 23:52:45 | 1.987918° | 23:52:36 | 1.987114° |
| Moon, Regulus | Earth center | 2027-01-24 | 08:53:35 | 1.348210° | 08:53:29 | 1.348334° |
| Moon, Regulus | Kolkata | 2027-01-24 | 08:39:52 | 1.780584° | 08:39:46 | 1.780840° |
| Earth, Mars | Sun center | 2027-02-19 | 16:05:21 | 1.815534° | 16:05:53 | 1.815537° |

For the [Kolkata Moon](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=301&CENTER=coord%40399&SITE_COORD=%2788.36,22.57,0%27&COORD_TYPE=GEODETIC&START_TIME=%272027-01-23%2023:52%27&STOP_TIME=%272027-01-23%2023:54%27&STEP_SIZE=1m&QUANTITIES=%272,4%27&CSV_FORMAT=YES&ANG_FORMAT=DEG&EXTRA_PREC=YES) and [Jupiter](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=599&CENTER=coord%40399&SITE_COORD=%2788.36,22.57,0%27&COORD_TYPE=GEODETIC&START_TIME=%272027-01-23%2023:52%27&STOP_TIME=%272027-01-23%2023:54%27&STEP_SIZE=1m&QUANTITIES=%272,4%27&CSV_FORMAT=YES&ANG_FORMAT=DEG&EXTRA_PREC=YES) at 23:53 UTC on 23 January, the airless azimuth and altitude pairs are (272.493°, 28.781°) and (273.894°, 30.352°). In Kolkata this is 05:23 on **24 January**. Atmospheric refraction slightly raises their displayed altitudes.

### Reproducing the comparisons

1. Use the [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) with one-minute steps, decimal degrees, extra precision, no atmospheric refraction, and the same timestamps for both objects. Use IDs 299, 301, 399, 499 and 599 for Venus, Moon, Earth, Mars and Jupiter respectively.
2. Request apparent RA and declination (quantity 2) from `500@399` for geocentric or `coord@399` with geodetic coordinates `88.36,22.57,0` for Kolkata. Quantity 4 adds azimuth and elevation. For Regulus, compare the Moon's apparent ICRF direction (quantity 45) with the [Atlas catalog](../dist/bright-stars.js) direction, RA 10.1395 h and declination +11.967°. This checks the lunar calculation only. The fixed catalog direction omits stellar proper motion and annual aberration.
3. For Earth and Mars use `EPHEM_TYPE=VECTORS`, `CENTER=500@10`, `VEC_TABLE=1`, `VEC_CORR=NONE`, `TIME_TYPE=UT`. Use all three position components.
4. Normalize both vectors and take the inverse cosine of their clamped dot product. Fit a parabola to the squared angles at the smallest sample and its two neighbors. Use its vertex for the refined minimum. Compare with `GeoVector`, `Equator` or `HelioVector` for the corresponding viewpoint.

## Phase and shadow checks

The original time standards are retained below. Compare UT and UT1 to UTC at minute precision. Different models of Earth rotation, shadow size and lunar topography can shift contact times.

| Event | Reference | Astronomy Engine |
|---|---|---|
| [Full Moon, 3 March 2026](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) | 11:38 UT | 11:38:32 UTC |
| [Total lunar eclipse, 3 March 2026](https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2026Mar03T.pdf) | Penumbral start 08:44:22, greatest 11:33:37, penumbral end 14:22:59 UT | 08:44:02, 11:33:40, 14:23:19 UTC |
| [New Moon, 12 August 2026](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) | 17:37 UT | 17:37:11 UTC |
| [Global total solar eclipse, 12 August 2026](https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2026Aug12Tbeselm.html) | Greatest 17:45:53.8 UT | 17:45:47 UTC |
| [Fort Worth, 8 April 2024](https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=12024&height=100&label=Fort+Worth%2C+TX&lat=32.725&lon=-97.321&submit=Get+Data), 100 m | First contact 17:22:24.0, maximum 18:41:36.7, last contact 20:01:41.7 UT1 | 17:22:28, 18:41:41, 20:01:44 UTC |

## Observation limits

Civil, nautical and astronomical twilight use geometric solar center altitudes of −6°, −12° and −18°. Terrain, clouds, haze, glare, artificial light and observer eyesight affect visibility within a calculated window. [USNO twilight definitions](https://aa.usno.navy.mil/faq/RST_defs)

Never use these predictions to decide when to remove solar protection. Direct solar viewing requires a proper solar viewer. Cameras, binoculars and telescopes need purpose-built filters secured to the front of the optics. Eclipse glasses cannot substitute for those filters. [NASA eclipse safety](https://science.nasa.gov/eclipses/safety/)
