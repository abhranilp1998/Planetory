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
