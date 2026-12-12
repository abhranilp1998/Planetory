# Orbital Atlas

[Open Orbital Atlas](https://abhranilp1998.github.io/Planetory/) · [Explore Deep Sky](https://abhranilp1998.github.io/Planetory/cosmos.html#universe)

Explore Earth and the Solar System, fly to nearby stars and galaxies, and compare objects using their measured properties. The atlas runs as a static website with native JavaScript modules. The complete app, including textures and fonts, lives in `dist/`.

Open **Feedback** in either view to email Abhranil Paul, suggest a change or edit a catalog entry. The [contribution guide](CONTRIBUTING.md) covers issues, data corrections, pull requests and private security reports.

## Run locally

From the repository root, start a local HTTP server.

```sh
python3 -m http.server 4176 --bind 127.0.0.1 --directory dist
```

Open [Earth](http://127.0.0.1:4176/#/planet/earth), the [Solar System](http://127.0.0.1:4176/#/system/sol) or [Deep Sky](http://127.0.0.1:4176/cosmos.html#universe). No package installation or build step is needed.

- Drag to rotate or pan. Scroll to zoom.
- Click a planet to open its page. Select the globe again for its measurements and related objects.
- Press `/` to search, `I` for information and `Esc` to dismiss a panel.
- Choose **Compare** to inspect two objects side by side.
- Pause the pointer over a target, focus it with the keyboard or hold it on a touchscreen for a quick look. On a giant planet, cycle through **Pole view**, **Edge-on** and **Tilted view**.
- The [Star chart](https://abhranilp1998.github.io/Planetory/cosmos.html#star-chart) projects 101 named stars onto two celestial hemispheres, using equatorial coordinates at J2000. Zoom into either disk and drag to pan.
- In Deep Sky, switch between [Worlds](https://abhranilp1998.github.io/Planetory/cosmos.html#worlds), [Stars](https://abhranilp1998.github.io/Planetory/cosmos.html#stars), [Systems](https://abhranilp1998.github.io/Planetory/cosmos.html#solar-neighborhood) and [Black holes](https://abhranilp1998.github.io/Planetory/cosmos.html#black-holes). Page arrows step through larger collections.

## Run the checks

Run the test suite with Node.js 24 or newer from the repository root. It covers the catalog, comparisons, modeled light travel times and the public file set.

```sh
node --test tests/*.test.mjs
```

## Publication

GitHub Pages publishes `dist/` after the checks pass on `main`. The browser policy allows local modules and styles. Only Deep Sky connects to the NOAA data feed. After editing an import map, run `node scripts/update-policy.mjs` to refresh its SHA-256 hash before running the tests.

## Data and imagery

Solar System positions use [JPL orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html). Exoplanet orbits use [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) measurements with a circular approximation. Surface illustrations and the spacing of objects on the maps are for exploration.

Deep Sky displays [NOAA solar wind](https://www.spaceweather.gov/products/solar-wind) observations with measurement times. If the feed is unavailable, the panel identifies the fallback reading. Open **Sources** in an object profile for its science references and image credits. [Planet texture credits](dist/assets/textures/credits.html) and font licenses are included under `dist/assets/`.

The maps are curated, schematic views. The eight Solar System planets use planetary maps and [JPL planetary radii](https://ssd.jpl.nasa.gov/planets/phys_par.html). The main rings of each giant lie in its equatorial plane. Ring contrast and narrow features are enhanced. The camera, lighting, rotation phase and apparent sizes are illustrative. An exoplanet’s texture is generated for exploration. The observations do not resolve surface features.

- The new transiting systems use the [NASA Exoplanet Archive composite table](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html). Orbital phase uses a reference transit and a constant period. The model ignores transit timing variations.
- The [bright star extract](dist/bright-stars.js) contains selected and rounded [HYG v4.0](https://www.astronexus.com/projects/hyg) entries by David Nash, distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Color approximates B−V. Catalog values can differ from newer measurements.
- The EHT Collaboration reconstructed the images of [Sagittarius A*](https://www.eso.org/public/images/eso2208-eht-mwa/) and [M87*](https://www.eso.org/public/images/eso1907a/) from 2017 radio observations. The atlas scales them and blends the edges on maps. Images via ESO under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

To regenerate the two catalog extracts, run `python3 scripts/catalog.py --download` and review the diff for catalog changes before publication. The static site works independently of those downloads.
