// Limb colours and optical falloffs are visual cues. They do not encode
// atmospheric scale heights or measured broadband spectra.
const nasa = "https://science.nasa.gov/";
function world(id, rgb, strength, falloff, headline, detail, feature, path = id + "/facts/") {
  return { rgb, strength, falloff, headline, detail, feature, source: nasa + path };
}
const worlds = new Map([
  ["mercury", world("mercury", [0,0,0], 0, 0, "A nearly empty exosphere",
    "Solar wind and tiny impacts knock atoms loose from the surface. Oxygen, sodium and other atoms travel through space around Mercury with very few collisions.",
    "There is too little gas for a visible atmospheric rim in this view.")],
  ["venus", world("venus", [255,210,138], .55, 76, "A roof of acid clouds",
    "Sulfuric acid droplets reflect sunlight high above a dense carbon dioxide atmosphere. From space, the bright cloud deck hides the ground.",
    "Near the surface, the pressure is about 93 times the pressure at sea level on Earth.")],
  ["earth", world("earth", [95,172,255], .56, 80, "Our blue limb",
    "Nitrogen and oxygen dominate the lower atmosphere. Air scatters short wavelengths of sunlight more strongly than long wavelengths.",
    "Look along the edge of the globe to see sunlight travel through a longer column of air.")],
  ["mars", world("mars", [255,159,106], .32, 117, "Dust in thin air",
    "Carbon dioxide dominates the thin atmosphere. Suspended mineral dust gives the daytime sky its warm colour.",
    "Dust storms sometimes grow large enough to cover much of the planet.")],
  ["jupiter", world("jupiter", [255,226,187], .37, 100, "Belts and zones",
    "Ammonia and water clouds trace fast winds in an atmosphere rich in hydrogen and helium. Neighbouring jets flow in opposite directions.",
    "The stripes mark weather systems. There is no solid ground at the visible cloud tops.")],
  ["saturn", world("saturn", [255,221,161], .4, 91, "A polar jet with six sides",
    "Winds drive cloud bands through a deep hydrogen and helium atmosphere. The north polar jet follows an enormous hexagonal path.",
    "The glow follows Saturn’s flattened cloud tops as you rotate the planet. The rings orbit outside the atmosphere.")],
  ["uranus", world("uranus", [139,241,240], .43, 86, "A methane filter",
    "The atmosphere is mostly hydrogen and helium. Methane absorbs some of the red light on its journey through the gas, leaving a blue-green appearance.",
    "The planet spins almost on its side. Each pole experiences long stretches of continuous sunshine and darkness.")],
  ["neptune", world("neptune", [110,175,255], .47, 84, "Winds over an ice giant",
    "Hydrogen and helium dominate, with methane absorbing red light. High clouds track some of the fastest winds in the Solar System.",
    "The atmosphere merges into the hot, dense interior. There is no solid surface at the cloud tops.")],
  ["titan", world("titan", [255,173,81], .54, 48, "Orange photochemical haze",
    "Sunlight breaks apart methane and nitrogen high above Titan. The resulting chemistry produces particles that veil the surface.",
    "Methane forms clouds and rain here, feeding rivers and lakes.", "saturn/moons/titan/facts/")],
  ["triton", world("triton", [154,198,255], .14, 121, "Wisps above nitrogen ice",
    "Voyager 2 saw dark plumes rising through an exceptionally thin atmosphere. Nitrogen ice on the ground can turn directly into gas.",
    "The subtle highlight is exaggerated to make this thin atmosphere visible.", "mission/voyager/fact-sheet/")],
  ["sun", world("sun", [255,183,103], .65, 22, "From light to solar wind",
    "The photosphere gives off most of the visible light. Above it, the chromosphere leads through a thin transition region to the much hotter corona.",
    "During a total solar eclipse the Moon hides the bright disk, revealing the corona’s faint streamers.")],
]);
for (const suffix of ["d","e","f"]) {
  const id = "kepler-11-" + suffix;
  worlds.set(id, { rgb: [172,204,255], strength: .28, falloff: 76,
    headline: "An inferred envelope",
    detail: "This planet’s low density suggests a substantial envelope of light gases. Models explore how rapidly hydrogen could escape under stellar radiation.",
    feature: "The tint is illustrative. The mass and radius do not tell us the colour of the sky.",
    source: "https://academic.oup.com/mnras/article/430/2/1247/2892450", citation: "MNRAS · Atmospheric escape" });
}
export const atmosphereOf = (id) => worlds.get(id);

export function stellarEnvelope(star) {
  if (star.starType === "pulsar") return "compact";
  if (star.kind === "White dwarf") return "remnant";
  if (star.starType === "giant" || star.starType === "variable") return "extended";
  return star.id === "sun" ? "solar" : "stellar";
}

export function airGuide(subject) {
  if (!subject) return null;
  const known = atmosphereOf(subject.id);
  if (known) return known;
  if (!subject.starType || stellarEnvelope(subject) === "compact") return null;
  if (stellarEnvelope(subject) === "remnant") return {
    headline: "A compact stellar remnant",
    detail: "White dwarfs often retain a thin outer layer of hydrogen or helium above a dense interior. Strong gravity draws heavier elements downward.",
    feature: "This rendering keeps the outer glow faint. Its width is illustrative.",
    source: nasa + "exoplanets/glossary/",
  };
  if (subject.id === "betelgeuse") return {
    headline: "A supergiant’s extended atmosphere",
    detail: "Betelgeuse has an enormous, uneven envelope of gas. Astronomers tracked a disturbance moving through it as a companion passed through the outer atmosphere.",
    feature: "The moving filaments suggest that turbulent envelope. They do not trace the measured wake.",
    source: nasa + "missions/hubble/nasa-hubble-helps-detect-wake-of-betelgeuses-elusive-companion-star/",
  };
  return {
    headline: "Reading starlight",
    detail: "The photosphere is the region from which most visible light escapes. Gas farther out absorbs particular wavelengths, leaving dark lines in the spectrum.",
    feature: "The lines help astronomers identify elements in the gas. The moving glow is a model of the outer layers, not a resolved observation.",
    source: nasa + "asset/webb/types-of-spectra-continuous-emission-and-absorption/",
  };
}
