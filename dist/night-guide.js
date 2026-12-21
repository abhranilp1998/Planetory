// Only presets have a known time zone. Manual and device positions stay on UTC.
export const cities = [
  ["Kolkata", 22.57, 88.36, "Asia/Kolkata"],
  ["London", 51.51, -0.13, "Europe/London"],
  ["New York", 40.71, -74.01, "America/New_York"],
  ["Tokyo", 35.68, 139.69, "Asia/Tokyo"],
  ["Cape Town", -33.92, 18.42, "Africa/Johannesburg"],
  ["Sydney", -33.87, 151.21, "Australia/Sydney"],
];

// Keep the date on each line. An event can fall on different civil days,
// and UTC distinguishes repeated local hours at the end of summer time.
export function skyClock(zone) {
  const formatter = (timeZone) => new Intl.DateTimeFormat("en-GB", {
    timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23",
  });
  const utc = formatter("UTC");
  let local;
  if (zone) {
    try {
      local = formatter(zone);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  // Use the same compact separator on engines that insert "at" or a comma.
  function stamp(format, date) {
    const parts = Object.fromEntries(format.formatToParts(date).map(p => [p.type, p.value]));
    return parts.day + " " + parts.month + ", " + parts.hour + ":" + parts.minute;
  }
  return date => ({
    local: local ? stamp(local, date) : "",
    utc: stamp(utc, date) + " UTC",
  });
}

// This is a guide to the current chart, not a visibility prediction.
// Prefer a variety of familiar targets. The Sun is never a suggestion.
const familiar = new Set(["moon", "venus", "mars", "jupiter", "saturn"]);
export function suggestions(sky, catalog) {
  if (sky.light === "Daylight") return [];
  const options = [];
  for (const p of sky.targets) {
    if (p.id === "sun" || !(p.altitude >= 20)) continue;
    const mag = catalog.get(p.id)?.coordinates?.mag;
    if (familiar.has(p.id)) {
      options.push({...p, type:"local", reason: p.id === "moon"
        ? "Follow the Moon’s changing shape" : "Compare this planet with nearby stars"});
    } else if (Number.isFinite(mag) && mag <= 1.5 && !catalog.get(p.id).cluster) {
      options.push({...p, type:"star", reason:"Bright guide star · magnitude " + mag.toFixed(1)});
    }
  }
  options.sort((a,b) => b.altitude - a.altitude || a.id.localeCompare(b.id));
  const first = options.find(p => p.type === "local") || options[0];
  if (!first) return [];
  const other = options.find(p => p.type !== first.type);
  return [first, other, ...options.filter(p => p !== first && p !== other)].filter(Boolean).slice(0,3);
}
