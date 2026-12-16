import { objects, asteroidIds, galaxyIds, moonIds, starIds, fieldIds, holeIds } from "./cosmic-objects.js";
import { PLANETS, METEOR_SHOWERS } from "./astronomy.js";
import belt from "./belt-data.js";
import { beltLink, chapters, deepSky, explorer, collectionsPage, contentsPage } from "./atlas-destinations.js";

import { flight } from "./atmosphere-data.js?v=39";
import { solarLayerNames } from "./solar-layers.js";
import { kolkata } from "./kolkata.js";

const sections = [
  ...chapters.flatMap(({ title, entries }) => entries.map((entry) => ({ ...entry, group: title }))),
  { label: "Contents", href: contentsPage, group: "Atlas navigation" },
  { label: "Collections", href: collectionsPage, group: "Atlas navigation", keywords: "illustrated" },
];
const labelFor = (o) => o.displayName || o.name;
const categories = new Map(
  [
    ["Planets", [...objects.values()].filter((o) => o.body && !o.satellite).map((o) => o.id)],
    ["Moons", moonIds], ["Stars", starIds], ["Star clusters", objects.get("clusters").children],
    ["Systems", objects.get("solar-neighborhood").children], ["Galaxies", galaxyIds],
    ["Black holes", holeIds], ["Telescope", fieldIds], ["Supernovae",objects.get("supernovae").children], ["Asteroids", asteroidIds],
  ].flatMap(([kind, ids]) => ids.map((id) => [id, kind])),
);
const localIds = new Set(PLANETS.map(({ id }) => id));
function catalogAliases(o) {
  const names = [o.id, o.aliases];
  for (const [key, value] of o.facts) {
    if (/catalog|designation/i.test(key)) names.push(value);
    if (key === "Hipparcos ID") {
      const number = value.replace(/^HIP\s*/i, "");
      names.push(value, "Hipparcos " + number, number);
    }
  }
  if (o.system) names.push(o.name + " system", o.name + " star system");
  if (o.starType) names.push(o.name + " star");
  if (o.id === "rigil-kentaurus") names.push("Alpha Centauri A", "Alpha Cen A");
  if (o.id === "toliman") names.push("Alpha Centauri B", "Alpha Cen B");
  if (o.id === "proxima-centauri") names.push("Alpha Centauri C", "Alpha Cen C");
  if (o.id === "sgr-a") names.push("Sgr A*");
  if (o.id === "m87-star") names.push("M87 black hole");
  if (o.id === "m87") names.push("M87 galaxy");
  return names;
}
const targets = [
  ...flight.slice(0, -1).map(({ id, name }) => ({
    label: name, href: "./atmosphere.html#" + id, group: "Earth flight",
    keywords: ["Earth " + name],
  })),
  ...solarLayerNames.map((label, index) => ({
    label, href: deepSky("sun?layer=" + index), group: "Solar atmosphere",
    keywords: ["solar " + label],
  })),
  { label: "Solar wind", href: deepSky("sun?wind"), group: "NOAA observations" },
  ...kolkata.map(({model,name}) => ({
    label: name, group: "Kolkata · Earth surface",
    href: "./atmosphere.html" + (model ? "?kolkata=" + model : "") + "#surface",
  })),
  ...[...objects.values()].map((o) => ({
    label: labelFor(o),
    href: localIds.has(o.id) && o.id !== "earth" ? explorer("planet/" + o.id) : deepSky(o.id),
    group: o.kind,
    filter: categories.get(o.id),
    keywords: catalogAliases(o),
  })),
  ...METEOR_SHOWERS.map((o) => ({
    label: o.name, href: explorer("shower/" + o.id), group: "Meteor shower", filter: "Meteor showers",
    keywords: [o.id, o.radiant, o.code],
  })),
  ...belt.map(([number, name]) => ({
    label: number + " " + name, href: beltLink(number), group: "Main-belt asteroid", filter: "Main belt",
    keywords: [String(number), name],
  })),
];
const clean = (value) => (value ?? "").normalize("NFD").toLowerCase().replace(/[^a-z0-9*]/g, "");
const compare = new Intl.Collator("en", { numeric: true });
const record = (target) => ({
  ...target,
  nameKey: clean(target.label),
  aliases: [target.keywords].flat().filter(Boolean).flatMap((x) => x.split("·")).map(clean),
  kindKey: clean(target.group),
});
const sectionRecords = sections.map(record);
const destinationIds = new Set(sections.map(({ label }) => clean(label)));
const results = targets.map(record);
export const filters = ["All", "Planets", "Moons", "Stars", "Star clusters", "Systems", "Galaxies", "Black holes", "Supernovae", "Telescope", "Asteroids", "Main belt", "Meteor showers"];
const rank = ({ nameKey, aliases, kindKey }, q) => {
  if (nameKey === q) return 0;
  if (aliases.includes(q)) return 1;
  if (nameKey.startsWith(q)) return 2;
  if (aliases.some((key) => key.startsWith(q))) return 3;
  if (nameKey.includes(q) || aliases.some((key) => key.includes(q))) return 4;
  return kindKey.includes(q) ? 5 : 6;
};
export function searchAtlas(query, filter = "All") {
  const q = clean(query);
  if (!q && filter === "All") return sectionRecords;
  const source = filter === "All"
    ? [...sectionRecords, ...results.filter(({ nameKey, filter }) => filter !== undefined || !destinationIds.has(nameKey))]
    : results.filter((item) => item.filter === filter || (filter === "Telescope" && item.filter === "Supernovae"));
  const seen = new Set();
  return source.map((item) => [item, q ? rank(item, q) : 0])
    .filter(([, score]) => score < 6)
    .sort(([a, x], [b, y]) => x - y || compare.compare(a.label, b.label))
    .flatMap(([item]) => {
      if (seen.has(item.href)) return [];
      seen.add(item.href);
      return [item];
    });
}
