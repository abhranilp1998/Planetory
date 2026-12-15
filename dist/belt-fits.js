// Alternatives for the targets without DAMIT solutions. Source values and
// decisions are recorded in research/. Distances in km, spin periods in h.
const sphere = "https://observations.lam.fr/astero/3Dshape/";
const survey = ["Vernazza et al. (2021)", "https://doi.org/10.1051/0004-6361/202141781"];
const gaia = ["ESA · Gaia DR4", "https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_solar_system/ssec_dm_sso_source.html"];
const occultation = ["Occultation fits", "https://www.asteroidoccultation.com/observations/Asteroid_Dimensions_from_Occultations.html"];
const asv = ["Poznań · Spin vectors", "https://www.astro.amu.edu.pl/ASV/asvHome.php"];

function resolved(stem, hours, note = "") {
  const method = stem.split("_").pop().toUpperCase();
  return {
    mesh: true, hours,
    note: "VLT/SPHERE · " + method + " reconstruction from telescope observations. Shading is illustrative." + note,
    sources: [survey, [method + " · OBJ", sphere + stem + ".obj"]],
  };
}

function ratios(b, c, db, dc, hours, note = "") {
  return {
    axes: [1, b, c], hours,
    note: "Ellipsoid from Gaia DR4 photometry. Axis ratios b/a " +
      b.toFixed(2) + " ± " + db.toFixed(2) + ", c/a " +
      c.toFixed(2) + " ± " + dc.toFixed(2) + ". No resolved terrain." +
      (hours < 0 ? " Retrograde spin." : "") + note,
    sources: [gaia],
  };
}

function chords(...axes) {
  return {
    axes,
    note: "Ellipsoid estimated from stellar occultations. Approximate full axes " +
      axes.join(" × ") + " km. Surface relief is unknown.",
    sources: [occultation],
  };
}

// Conditional elongation from published peak-to-peak magnitude ranges.
// This is a uniform-albedo, equator-on illustration. No third axis follows
// from the amplitude. In this view we take c = b and offer a size comparison.
const compiled = ["Lightcurve compilation", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7243826/"];
function lightcurve(magnitude, reason, label, url, extra) {
  const stretch = 10 ** (.4 * magnitude);
  return {
    axes: [stretch, 1, 1], amplitude: magnitude, study: true,
    note: "Lightcurve illustration · " + reason + " Assuming uniform reflectance and an equatorial view, " +
      magnitude.toFixed(2) + " mag gives a length ratio of " + stretch.toFixed(2) +
      " ∶ 1. Depth is assumed equal to width.",
    sources: [[label, url], ...(extra ? [extra] : [])],
  };
}

export const beltFits = {
  75: {
    // ASV lists a/b and b/c, not b/a and c/a.
    axes: [1.19, 1, 1 / 1.6],
    note: "Tentative ellipsoid from a 2002 lightcurve study. The spin archive calls this fit inconclusive. Axis ratios a/b 1.19 and b/c 1.60.",
    sources: [asv],
  },
  90: {
    // Descamps et al. Roche fit, as tabulated by Bartczak et al. (2014).
    components: [[46.5,43.5,41.8], [44.7,41.4,39.8]],
    separation: 171, hours: 16.5051,
    note: "Binary · Two synchronously rotating ellipsoids, 171 km apart in the Roche fit. A later irregular-shape solution gives 176 ± 4 km. The view shows an illustrative orbital phase.",
    sources: [["Bartczak et al. (2014)", "https://arxiv.org/abs/1406.6555"]],
  },
  92: {
    mesh: true, hours: 15.936194,
    note: "Survey mesh · Convex reconstruction from ground and space photometry. The pole longitude is unconstrained. Surface detail is illustrative.",
    sources: [
      ["Ďurech & Hanuš (2026)", "https://doi.org/10.5281/zenodo.22812438"],
      ["Survey methods", "https://arxiv.org/abs/2610.06082"],
      ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
    ],
  },
  128: resolved("128_Nemesis_mpcd", 38.9325, " Playback follows JPL and Table A.1. The archive also lists a double-period solution."),
  145: resolved("145_Adeona_adam", 15.07081),
  228: ratios(.766069, .722481, .05, .081826, -6.486555),
  288: {
    // A hypothesis in the radar analysis, not a shape measured by radar.
    // Do not promote the flag-24 Gaia fit to a measurement.
    axes: [2.5,1,1],
    assumption: true, study: true,
    note: "Hypothetical ellipsoid · Ostro et al. assumed a 2.5 ∶ 1 ∶ 1 shape to interpret radar echoes. The radar confirmed slow rotation, but the outline remains unmeasured.",
    sources: [["JPL · Glauke radar study", "https://echo.jpl.nasa.gov/asteroids/ostro%2B2001_glauke.pdf"]],
  },
  294: lightcurve(.15, "Felicia varied by 0.15 ± 0.01 mag in the 2023 observations.",
    "Photometry · 2023", "https://mpbulletin.org/issues/MPB_50-4.pdf#page=18"),
  324: resolved("324_Bamberga_mpcd", 29.4403),
  346: {
    axes: [1.1,1,1], hours: 17.789993,
    note: "Tentative ellipsoid · Wang et al. found two pole solutions and approximate axis ratios of 1.1 ∶ 1 ∶ 1. Playback uses their 17.79 h solution. JPL lists 28.523 h.",
    sources: [["Wang et al. · Hermentaria", "https://doi.org/10.1017/S1743921315008777"]],
  },
  358: {
    axes: [1, .87, .75], hours: 25.31292, study: true,
    note: "Experimental ellipsoid · Our fit to 49 Gaia visits gives approximate proportions of 1 ∶ 0.87 ∶ 0.75. A 25.31 h rotation fits these data better than the 50.6 h JPL period. The solution is not unique.",
    sources: [["Apollonia photometry", "https://minplanobs.org/MPB/issues/MPB_51-2.pdf#page=10"],
      ["Fit and validation", "https://github.com/abhranilp1998/Planetory/blob/main/research/photometry.md"]],
  },
  379: lightcurve(.12, "Huenna varies by 0.07–0.12 mag. Its moon orbits in 80.22 days, outside this close view.",
    "Satellite orbit · 2025", "https://doi.org/10.1051/0004-6361/202451124", compiled),
  392: chords(94,73,36),
  397: ratios(.858714, .850243, .05, .05, 30.910463, " Tentative fit. Gaia flags elevated residuals and gives 30.91 h, about twice the JPL period."),
  398: ratios(.831697, .616617, .05, .05, 21.002347),
  422: lightcurve(.16, "Berolina varies by 0.06–0.16 mag across observations.",
    "Rotation study · 2017", "https://ui.adsabs.harvard.edu/abs/2017MPBu...44..112P/abstract", compiled),
  429: ratios(.807325, .724059, .05, .05, 8.952947, " Playback uses the 8.95 h Gaia solution. JPL lists 13.577 h."),
  451: chords(267,254,238),
  457: lightcurve(.20, "Alleghenia varied by 0.20 ± 0.02 mag in 2014.",
    "Alleghenia photometry", "https://mpbulletin.org/issues/MPB_42-1.pdf#page=30"),
  459: ratios(.774134, .624114, .05, .05, 5.534956),
  465: lightcurve(.12, "Alekto showed three unequal brightness peaks in 2012.",
    "Alekto lightcurves", "https://ui.adsabs.harvard.edu/abs/2013MPBu...40...33P/abstract"),
  469: lightcurve(.12, "Argentina has several competing rotation periods.",
    "Argentina lightcurves", "https://doi.org/10.1007/s11038-006-9094-6", ["2021 review", "https://adsabs.harvard.edu/pdf/2021MPBu...48...50C#page=3"]),
  510: ratios(.729334, .718104, .05, .05, -19.430199),
};
