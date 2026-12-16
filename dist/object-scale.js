import { orbitalGuide } from "./orbit-camera.js";
// The reference lengths are explicit so the comparisons have a reproducible basis.
const AU = 149597870.7;
const LY = 9460730472580.8;
const SOLAR_RADIUS = 695700;
const BANANA_KM = 0.00018;
const units = {
  km: 1, AU, "light-years": LY, "light-minutes": LY / 525960,
  "solar radii": SOLAR_RADIUS, pc: LY * 3.26156378, kpc: LY * 3261.56378,
};
const formatter = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3, notation: "compact" });
const rulerFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const knownSizes = {
  sun: 2 * SOLAR_RADIUS,
  // Approximate visible extents. Quoted extents vary with the tracer used.
  // https://science.nasa.gov/universe/exoplanets/our-milky-way-galaxy-how-big-is-space/
  "milky-way": 100000 * LY,
  // https://science.nasa.gov/missions/hubble/hubble-zooms-into-the-rosy-tendrils-of-andromeda/
  andromeda: 152000 * LY,
};

function distance(value) {
  const m = String(value).replaceAll(",", "").match(/^≈?([0-9.]+)\s+(?:(million|billion) )?(km|AU|light-years|light-minutes|solar radii|pc|kpc)(?:\s*[·()]|$)/);
  return m ? Number(m[1]) * ({ million: 1e6, billion: 1e9 }[m[2]] || 1) * units[m[3]] : 0;
}

export function scaleFor(n) {
  if (!n) return null;
  const diameter = n.body?.diameterKm || n.sizeKm || knownSizes[n.id];
  if (diameter > 0) return {
    label: n.asteroid ? "Effective diameter"
      : n.satellite ? "Mean diameter"
      : n.body?.letter ? "Estimated diameter"
      : n.body ? "Equatorial diameter"
      : n.category === "galaxies" || n.id === "milky-way" ? "Approximate stellar span"
      : "Diameter",
    km: diameter,
  };
  if (n.system) {
    const outer = n.system.planets.at(-1);
    const km = outer?.distanceAU * AU;
    if (km > 0) return {
      label: outer.catalogDistanceAU != null
        ? "Outermost planet’s modeled semimajor axis"
        : "Outermost planet’s semimajor axis",
      km,
    };
  }
  for (const [key, value] of n.facts ?? []) {
    if (key === "Ring diameter" && /microarcseconds/.test(value)) {
      const distanceKm = distance(n.facts.find(([key]) => key === "Distance from Earth")?.[1]);
      const microarcsec = Number.parseFloat(value.replace("≈", ""));
      return {
        label: "Estimated bright-ring diameter",
        angular: value,
        km: distanceKm * microarcsec * Math.PI / (180 * 3600 * 1e6),
      };
    }
    if (/^(?:Mean |Effective )?Diameter$/.test(key) && distance(value)) return { label: key, km: distance(value) };
    if (/^(?:Primary star’s )?Radius$/.test(key) && distance(value)) return { label: "Diameter inferred from radius", km: 2 * distance(value) };
  }
  for (const [key, value] of n.facts ?? []) {
    if (/(?:distance from earth|cluster centre distance)/i.test(key) && distance(value))
      return { label: key, km: distance(value) };
  }
  return null;
}

export function scaleReading(km) {
  const bananaCount = km / BANANA_KM;
  const bananas = bananaCount >= 1e15
    ? new Intl.NumberFormat("en-US", { notation: "scientific", maximumSignificantDigits: 3 }).format(bananaCount)
    : formatter.format(bananaCount);
  const [divisor, unit] = km >= LY ? [LY, "ly"] : km >= AU * 0.1 ? [AU, "AU"] : km >= 1 ? [1, "km"] : km >= .001 ? [.001, "m"] : [.00001, "cm"];
  const value = km / divisor;
  return {
    text: "≈ " + rulerFormat.format(value) + " " + unit,
    bananas: "≈ " + bananas + (bananas === "1" ? " banana" : " bananas") + " end to end",
    ticks: [0, 0.5, 1].map((fraction) => rulerFormat.format(value * fraction)),
    unit,
  };
}

const make = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export function paintScale(root, measure, id, epoch = Date.now()) {
  root.hidden = !measure;
  if (!measure) {
    root.open = false;
    return;
  }
  const guide = orbitalGuide(id,{yaw:0,lat:0,roll:0},epoch);
  const heading = make("summary", guide ? "Scale & tilt" : "Scale");
  const body = make("div");
  body.className = "scale-caption";
  if (!measure.km && measure.angular) {
    body.append(make("b", measure.label), make("p", measure.angular), make("small", "Angular width as seen from Earth."));
  } else {
    const reading = scaleReading(measure.km);
    const ruler = make("div");
    ruler.className = "scale-ruler";
    ruler.setAttribute("aria-hidden", "true");
    ruler.append(...reading.ticks.map((label, index) => make("span", label + (index === 2 ? " " + reading.unit : ""))));
    body.append(
      make("b", measure.label),
      make("span", reading.text),
      ruler,
      make("span", reading.bananas),
      make("small", "Using an 18 cm banana."),
    );
    if (measure.angular) body.append(make("small", measure.angular + " on the sky. The estimate refers to the observed emission ring."));
  }
  if (guide) {
    const reference = id === "sun" ? "the ecliptic" : "the orbit";
    body.append(
      make("b", "Axial tilt ≈ " + guide.obliquity.toFixed(2) + "°"),
      make("small", "Gold marks north on the rotation axis. Blue shows the perpendicular to " + reference + ". The angle is measured in 3D."),
    );
  }
  root.replaceChildren(heading, body);
}
