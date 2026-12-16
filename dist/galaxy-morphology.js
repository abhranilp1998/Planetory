// Quillen et al. (2009), table 1, ESP09 (9–39″) and QUI06 (40–150″).
// [ring radius in arcseconds, inclination, major-axis position angle].
// The fits constrain local planes, not dust opacity, colour or thickness.
// https://arxiv.org/pdf/0912.0632#page=7
const cenA = [
  [9,71,151], [12,69,150], [15,71,148], [18,74,145], [21,76,140],
  [24,77,133], [27,77,125], [30,77,117], [33,77,108], [36,77,101],
  [39,78,95], [40,89.7,92], [45,86.3,96], [50,83.7,102], [55,82.5,108],
  [60,82.9,114], [65,84.9,119], [70,88.4,124], [75,93,128], [80,98.7,131],
  [85,104.8,132], [90,110.3,131], [95,114.5,129], [100,117.1,127],
  [105,118.3,126], [110,118.5,125], [115,117.9,125], [120,116.7,125],
  [125,114.9,126], [130,112.7,127], [135,110.2,127], [140,107.6,127],
  [145,105,127], [150,102.6,126],
];

export function ringOrientation(radius) {
  const i = cenA.findIndex(([r]) => radius <= r);
  if (radius < 9 || i < 0) throw RangeError("Outside sampled Cen A disk");
  const [r0, tilt0, angle0] = cenA[Math.max(0, i - 1)];
  const [r1, tilt1, angle1] = cenA[i];
  const t = i ? (radius - r0) / (r1 - r0) : 0;
  return [tilt0 + (tilt1 - tilt0) * t, angle0 + (angle1 - angle0) * t];
}

// Shopbell & Bland-Hawthorn, table 3. Two cone diameters fitted to
// the southern outflow of M82. Interpolate the radius in parsecs,
// blending the overlapping rims around the join at 350 pc.
// https://sites.astro.caltech.edu/~shopbell/papers/apj/m82_1/node16.html
export function southernWindRadius(height) {
  if (!(height >= 0 && height <= 800)) throw RangeError("Outside modeled M82 flow");
  const inner = 187.5 + 12.5 * height / 350;
  const outer = 195 + 100 * (height - 350) / 450;
  const blend = Math.min(1, Math.max(0, (height - 330) / 40));
  return inner + (outer - inner) * blend;
}

// Author traces of broad ridges in the shipped archive images, in pixels
// from the top left. Not a source catalog or an astrometric measurement.
// See research/audit/galaxies.md for credits, processing and limitations.
// Scale, inclination and roll are choices for the illustrated 3D display.
export const tracedDisks = {
  // GALEX ultraviolet patches. Three of these marks also appear in
  // the observation guide. The intervening emission is illustrative.
  triangulum: {
    center: [799,792], radius: 739, scale: 0.451, tilt: 54, roll: -1.23,
    ngc604: [605,623],
    ridges: [
      [[780,793],[841,734],[789,640],[685,625],[605,623],[536,666],[472,743]],
      [[891,750],[810,635],[735,545],[684,427],[607,395],[504,457],[443,567],[385,662]],
      [[758,588],[730,492],[787,429],[794,355],[707,271],[673,205],[696,136]],
      [[967,660],[992,576],[966,483],[969,410],[902,319],[834,283]],
      [[780,739],[761,885],[818,954],[946,950],[1062,878],[1095,806],[1153,707]],
      [[708,856],[722,949],[808,990],[900,990],[1042,911],[1137,777]],
      [[852,887],[979,1004],[1060,960],[1113,875],[1082,808],[976,780]],
      [[604,712],[590,808],[665,950],[751,1063],[844,1191],[898,1266]],
      [[994,1143],[1126,1105],[1168,1037],[1180,888]],
      [[456,247],[484,195],[537,149],[581,145]],
    ],
    knots: [[472,743],[986,661],[1062,878],[696,136],[967,482],[841,1197],[607,395],[1180,888]],
  },
  // VISTA infrared view of NGC 253. Use the upper dust lane and the
  // inner arc rather than extrapolating a spiral into obscured regions.
  sculptor: {
    center: [621,426], radius: 394, scale: 0.428, tilt: 102, roll: -0.02, bar: 0.15,
    ridges: [
      [[648,430],[682,419],[671,409],[610,402],[535,397],[462,391],[383,393],[315,412],[280,430]],
      [[592,431],[565,442],[579,451],[633,452],[703,458],[770,453],[841,446],[896,435]],
      [[451,441],[525,420],[578,413],[641,414],[706,420],[788,442]],
      [[501,401],[572,394],[669,389],[742,404],[785,421],[886,427]],
    ],
    knots: [[462,391],[580,412],[644,408],[694,420],[751,454],[563,444]],
  },
  whirlpool: {
    center: [491,431], radius: 450, scale: 0.331, tilt: 23, roll: 0.41,
    origin: [-0.082,-0.012,0],
    ridges: [
      [[522,431],[493,492],[403,481],[352,417],[359,343],[430,268],[552,214],
       [690,243],[796,299],[810,384],[756,557],[664,699],[475,768],[252,779],[31,716]],
      [[452,397],[511,351],[593,367],[630,450],[606,555],[505,637],[412,665],
       [261,605],[187,516],[137,364],[165,275],[251,204],[352,139],[493,103],
       [643,77],[792,104],[933,148],[1031,197],[1106,238]],
    ],
    knots: [[796,299],[261,605],[251,204],[493,103],[628,449],[745,570]],
  },
  pinwheel: {
    center: [627,511], radius: 580, scale: 0.405, tilt: 18, roll: 0.27,
    ridges: [
      [[646,481],[711,470],[754,544],[740,660],[619,729],[488,677],
       [388,581],[360,398],[406,205],[495,60]],
      [[647,545],[596,585],[499,529],[455,448],[484,332],[573,248],
       [752,237],[934,313],[1116,448]],
      [[530,475],[597,398],[697,391],[801,501],[845,615],[831,767],[791,965]],
      [[433,431],[586,565],[710,573],[670,699],[552,866],[385,870],[206,765]],
      [[56,359],[86,482],[204,660],[333,715],[450,684],[594,705]],
      [[543,398],[641,322],[784,335],[889,436],[947,570],[938,742],[979,939]],
    ],
    knots: [[204,660],[831,767],[609,799],[75,383],[495,60],[322,838],[427,598]],
  },
  bodes: {
    center: [652,413], radius: 585, scale: 0.421, tilt: 56, roll: -0.07,
    ridges: [
      [[585,428],[580,371],[671,339],[829,368],[947,450],[927,562],
       [801,668],[644,717],[456,736],[298,703]],
      [[731,450],[666,520],[529,539],[377,484],[319,373],[357,271],
       [510,157],[689,107],[879,100]],
    ],
    knots: [[445,523],[1009,389],[942,340],[548,126],[295,455]],
  },
  "ngc-1300": {
    center: [624,345], radius: 600, scale: 0.417, tilt: 46, roll: -0.31, bar: 0.468,
    ridges: [
      [[886,430],[924,426],[961,376],[949,273],[869,191],[695,116],
       [499,83],[321,102],[185,164],[73,289]],
      [[361,261],[335,286],[332,351],[383,452],[499,559],[650,642],
       [843,675],[997,628],[1151,564],[1201,379]],
    ],
    knots: [[931,248],[351,207],[636,637],[918,448],[368,427]],
  },
};

// Lift a traced pixel to the illustrative disk plane. Undo the display
// perspective so the reference landmarks survive projection at reset.
export function diskPoint(spec, [x, y]) {
  const { center, radius, scale, tilt, roll, origin = [0, 0] } = spec;
  const u = (x - center[0]) / radius, v = (center[1] - y) / radius;
  const c = Math.cos(roll), s = Math.sin(roll), angle = tilt * Math.PI / 180;
  const across = u * c + v * s, along = v * c - u * s;
  const radial = scale * along;
  const offset = origin[1] * c - origin[0] * s;
  const depth = -radial / (1 / Math.tan(angle) - 0.36 * (radial + offset));
  return [
    across - 0.36 * depth * (across + (origin[0] * c + origin[1] * s) / scale),
    -depth / (scale * Math.sin(angle)),
  ];
}

// A Catmull–Rom spline passes through the marked locations. Resample by
// distance before emitting stars so closely spaced control points do not
// create artificial concentrations of light.
export function tracedRidges(spec) {
  return spec.ridges.map((points) => {
    const p = points.map((pixel) => diskPoint(spec, pixel));
    const path = [];
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 2] || p[0], b = p[j - 1], c = p[j], d = p[j + 1] || c;
      const n = Math.ceil(390 * Math.hypot(c[0] - b[0], c[1] - b[1]));
      for (let i = 0; i < n; i++) {
        const t = i / n;
        path.push(b.map((v, k) => v + 0.5 * t * (
          c[k] - a[k] + t * (
            2 * a[k] - 5 * v + 4 * c[k] - d[k] +
            t * (3 * (v - c[k]) + d[k] - a[k])
          )
        )));
      }
    }
    path.push(p.at(-1));
    return path;
  });
}
