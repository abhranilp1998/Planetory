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

// These studies constrain spin, size or orbital motion, but do not give
// three usable axes. A round outline here is a diameter marker only.
function reference(reason, label, url) {
  return {
    note: "Size reference · Shape unresolved. " + reason,
    sources: [[label, url]],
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
    assumption: true,
    note: "Hypothetical ellipsoid · Ostro et al. assumed a 2.5 ∶ 1 ∶ 1 shape to interpret radar echoes. The radar confirmed slow rotation, but the outline remains unmeasured.",
    sources: [["JPL · Glauke radar study", "https://echo.jpl.nasa.gov/asteroids/ostro%2B2001_glauke.pdf"]],
  },
  294: reference("Felicia’s brightness variations constrain its rotation. They do not fix three dimensions.",
    "Photometry · 2023", "https://mpbulletin.org/issues/MPB_50-4.pdf#page=18"),
  324: resolved("324_Bamberga_mpcd", 29.4403),
  346: {
    axes: [1.1,1,1], hours: 17.789993,
    note: "Tentative ellipsoid · Wang et al. found two pole solutions and approximate axis ratios of 1.1 ∶ 1 ∶ 1. Playback uses their 17.79 h solution. JPL lists 28.523 h.",
    sources: [["Wang et al. · Hermentaria", "https://doi.org/10.1017/S1743921315008777"]],
  },
  358: reference("A 2024 study found a 25.304 h apparent period, roughly half the 50.6 h JPL value used here. Occultations constrain size.",
    "Apollonia lightcurve", "https://minplanobs.org/MPB/issues/MPB_51-2.pdf#page=10"),
  379: reference("Huenna’s satellite orbits in 80.22 days at a semimajor axis of about 3,489 km. This close view shows the primary only.",
    "Satellite orbit · 2025", "https://doi.org/10.1051/0004-6361/202451124"),
  392: chords(94,73,36),
  397: ratios(.858714, .850243, .05, .05, 30.910463, " Tentative fit. Gaia flags elevated residuals and gives 30.91 h, about twice the JPL period."),
  398: ratios(.831697, .616617, .05, .05, 21.002347),
  422: reference("Berolina’s measured rotation period is just over a day. Gaia did not find a unique period for a shape fit.",
    "Rotation study · 2017", "https://ui.adsabs.harvard.edu/abs/2017MPBu...44..112P/abstract"),
  429: ratios(.807325, .724059, .05, .05, 8.952947, " Playback uses the 8.95 h Gaia solution. JPL lists 13.577 h."),
  451: chords(267,254,238),
  457: reference("Photometry measures Alleghenia’s changing brightness. Gaia found competing rotation periods, so the axes remain uncertain.",
    "Alleghenia photometry", "https://mpbulletin.org/issues/MPB_42-1.pdf#page=30"),
  459: ratios(.774134, .624114, .05, .05, 5.534956),
  465: reference("Alekto’s lightcurve constrains rotation but leaves the polar dimension uncertain.",
    "Alekto lightcurves", "https://ui.adsabs.harvard.edu/abs/2013MPBu...40...33P/abstract"),
  469: reference("Complex brightness variations have prompted several spin hypotheses. The occultation estimates constrain size without resolving all three axes.",
    "Argentina lightcurves", "https://doi.org/10.1007/s11038-006-9094-6"),
  510: ratios(.729334, .718104, .05, .05, -19.430199),
};
