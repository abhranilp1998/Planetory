# Aligns · methods and integration

## Feasibility and scope

Existing [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/master/source/js), Night Sky city and device controls, fixed bright-star directions and the Atlas texture library cover the web planner locally. No ephemeris server, account, camera permission or background location is needed. Opening the web app still requires a network connection. The fifth page shares the install manifest, Contents, Quick jump, generated module revisions and site policy. The planner allows a same-origin module worker and has no external data connection.

1. **Discover** from the timeline or a month in 1900–2100. Initial searches span 120 days and can extend in 120-day increments. A selected-body search scans successive 180-day blocks up to 7,305 days for the next minimum. Some slow pairs have much longer cycles. An empty result says only that the selected criteria had no match in the range.
2. **Count down** to the earliest future start, local window boundary, closest instant or end. The calendar uses the city's civil date. User coordinates and rounded device positions use UTC. Calculations never assume that a civil day lasts 24 hours.
3. **Locate** using the same equatorial and horizontal frames as Night Sky. Select a window to inspect its midpoint. The calendar includes intervals overlapping a month even when their closest instant is outside it.
4. **Observe** by opening Night Sky at the displayed time. A validated, single-use session entry carries the location, instant and target identifiers, with a two-minute expiry check. Coordinates are excluded from URLs and bookmarks. If storage is unavailable, the planner explains why a timed transfer cannot proceed. The chart freezes the preview, accepts ±24 hours of adjustment and returns to live time with Now.

## What counts as an event?

| Event | Measured angle | Interval |
| --- | --- | --- |
| Apparent planet pair, Moon and planet, Moon and bright star | Earth-centred angular distance between sight lines | ≤5° |
| Apparent group | Largest angular distance among all pairs | ≤30° |
| Near new or full Moon | Deviation from parallel or opposite Earth-to-Moon and Earth-to-Sun geometric vectors | ≤6° |
| Earth, Sun and planet | Deviation from parallel or opposite Sun-to-Earth and Sun-to-planet geometric vectors | ≤5° |

These are explicit angular search criteria, not universal astronomical boundaries. A pair threshold corresponds to a compact patch of sky. The wider group threshold allows configurations spread along the ecliptic. The Moon's orbit is inclined roughly five degrees, so a six-degree limit includes near-axis configurations at both phases. [NASA on lunar inclination](https://science.nasa.gov/moon/eclipses/)

The percentage is the minimum measured angle divided by the event limit. Lower values mean tighter geometry. It does not measure brightness, probability or scientific significance. Physical angles use simultaneous vectors with no correction for photon travel. Distance is compressed in the diagram. Even a small angle can involve very widely separated objects. An apparent appulse can occur at a different time from a conjunction in longitude or right ascension. [USNO definitions](https://aa.usno.navy.mil/faq/asa_glossary)

**Coverage.** All seven planets other than Earth, the Moon, and bright stars Aldebaran, Elnath, Pollux, Regulus, Spica and Antares. The default groups are all three-planet subsets of Mercury through Saturn, the five bright planets. A custom selection of three or more planets measures the entire selection together. Earth and Sun are spatial reference bodies. The app does not predict eclipse contacts, occultation circumstances or meteor showers from alignment geometry.

## Numerics and viewing windows

[align-engine.js](../dist/align-engine.js) shares ephemerides at each sample in a dedicated worker. Changing the request terminates the previous worker. For apparent pairs, Astronomy Engine provides geocentric J2000 vectors including the library’s light-time and aberration corrections for planets. Its Moon direction uses GeoMoon directly. The star positions use the existing rounded J2000 HYG catalog, without epoch propagation, aberration or proper motion. For new/full geometry the program negates Earth's heliocentric direction. It independently computes the longitude-based [lunar phase](https://aa.usno.navy.mil/faq/moon_phases).

The search samples every three hours for the Moon and every twelve hours otherwise. It extends both ends of an open encounter until the actual threshold crossing is bracketed. Golden-section searches refine candidate minima and near-limit extrema, including short passes between samples. Bisection refines crossings. Brackets narrow to 0.3 seconds. A continuous interval with multiple minima uses the tightest one. The local minimum is a separate topocentric search within that same interval and may occur in daylight. A 24-second simulation can play through an event. Panning and zooming change the diagram without moving the event clock. The apparent diagram projects topocentric J2000 directions onto a north-up tangent plane. Scale adjusts to fit. Bodies, lighting and the star field are illustrative.

For viewing windows each target's apparent centre must be at least 10° above an ideal sea-level horizon, with normal refraction. The geometric solar centre must be at or below −6°. We compare the limiting altitude, darkness and lunar-clearance margins every 20 minutes and refine crossings and near-threshold extrema. The lunar limb exclusion adds 0.02° to the angular radius as a planning buffer. The Sun is never an observing target, and near-new-Moon geometry has no suggested window. For physical alignments the windows apply to the Moon or planet alone. [NASA observing guidance](https://science.nasa.gov/solar-system/skywatching/planetary-alignments-and-planet-parades/) and [USNO twilight](https://aa.usno.navy.mil/faq/RST_defs)

These are numerical estimates. Seconds help reproduce the calculation, with practical uncertainty of minutes or longer. Sparse extrema sampling can miss very short grazing passes or compound crossings. Changing refraction, obstructions, twilight glare, limiting magnitude, moonlight and weather affect actual visibility. Do not rely on this planner for solar viewing safety. [NASA safety guidance](https://science.nasa.gov/eclipses/safety/)

## Verification

[Benchmarks](aligns-references.md) include independent Horizons vectors and observer positions. [Engine tests](../tests/align-engine.test.mjs) exercise the public search, both spatial arrangements, phases, polar cases, split windows and agreement with Night Sky. [Browser checks](../tests/rendering/aligns.mjs) run at a fixed date under a Pages subpath with a different device time zone. They cover keyboard, touch, countdown, calendar, location changes, timed preview, return navigation and viewport sizing. The separate [transfer checks](../tests/rendering/align-handoff.mjs) cover a historical time, reload and live-time restoration.
