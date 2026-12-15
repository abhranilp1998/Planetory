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
  92: ratios(.879445, .654492, .05, .163992, 15.936063),
  128: resolved("128_Nemesis_mpcd", 38.9325, " Playback follows JPL and Table A.1. The archive also lists a double-period solution."),
  145: resolved("145_Adeona_adam", 15.07081),
  228: ratios(.766069, .722481, .05, .081826, -6.486555),
  324: resolved("324_Bamberga_mpcd", 29.4403),
  392: chords(94,73,36),
  397: ratios(.858714, .850243, .05, .05, 30.910463, " Tentative fit. Gaia flags elevated residuals and gives 30.91 h, about twice the JPL period."),
  398: ratios(.831697, .616617, .05, .05, 21.002347),
  429: ratios(.807325, .724059, .05, .05, 8.952947, " Playback uses the 8.95 h Gaia solution. JPL lists 13.577 h."),
  451: chords(267,254,238),
  459: ratios(.774134, .624114, .05, .05, 5.534956),
  510: ratios(.729334, .718104, .05, .05, -19.430199),
};
