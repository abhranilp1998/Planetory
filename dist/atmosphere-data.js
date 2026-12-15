export const earthRadiusKm = 6371;
export const layerSources = [
  ["NASA Science · The five main layers", "https://science.nasa.gov/earth/earth-atmosphere/earths-atmosphere-a-multi-layered-cake/"],
  ["NASA Goddard · Ionospheric overlap", "https://www.nasa.gov/image-article/earths-atmospheric-layers-3/"],
  ["UCAR · Why layer heights vary", "https://scied.ucar.edu/learning-zone/atmosphere/layers-earths-atmosphere"],
];
export const ionosphere = { low: 48, high: 965 };
export const flight = [
  {
    id: "exosphere", name: "Exosphere", low: 700, high: 10000, altitude: 8800,
    color: "#a7b3fb", tag: "The outer fringe",
    copy: "Hydrogen and helium particles here can travel great distances between collisions. Some escape Earth’s gravity. This layer gradually thins into space.",
    landmark: "10,000 km is the guide’s outer extent. Earth’s hydrogen geocorona can reach much farther.",
  },
  {
    id: "thermosphere", name: "Thermosphere", low: 80, high: 700, altitude: 420,
    color: "#83e8c4", tag: "Aurora and low Earth orbit",
    copy: "Solar ultraviolet and X-rays heat the rarefied gas. Auroras often shine in this region, and the International Space Station orbits within it.",
    landmark: "100 km · The Kármán line is a convention for the edge of space.",
  },
  {
    id: "mesosphere", name: "Mesosphere", low: 50, high: 80, altitude: 68,
    color: "#c6abff", tag: "The coldest part",
    copy: "Temperature generally falls with height. Many meteoroids glow and lose material as they enter this region. Near its top, ice crystals can form noctilucent clouds.",
    landmark: "Near 80 km · The mean temperature near the top can reach about −85 °C.",
  },
  {
    id: "stratosphere", name: "Stratosphere", low: 12, high: 50, altitude: 27,
    color: "#80aaff", tag: "Earth’s ultraviolet shield",
    copy: "Ozone absorbs much of the Sun’s ultraviolet radiation. That absorption warms the upper stratosphere and reverses the temperature trend of the layer below.",
    landmark: "Weather balloons carry instruments through this layer.",
  },
  {
    id: "troposphere", name: "Troposphere", low: 0, high: 12, altitude: 6,
    color: "#99dcff", tag: "Weather and clouds",
    copy: "Most weather and nearly all of the atmosphere’s water vapor are found here. The top of the layer is generally lower at the poles and higher near the equator.",
    landmark: "About 12 km · A typical global mean for the tropopause.",
  },
  {
    id: "rooftops", name: "Rooftops", low: 0, high: 0, altitude: .15,
    color: "#ffce97", tag: "Local relief",
    copy: "The camera tilts toward the horizon as mapped streets and building footprints rise into view.",
    landmark: "Ground elevation comes from a smoothed terrain grid. Heights and façades are approximate.",
  },
  {
    id: "surface", name: "Street level", low: 0, high: 0, altitude: .0017,
    color: "#ffce97", tag: "On the ground",
    copy: "Look along a nearby street from eye level. Drag the scene to look around, or ascend to trace the street from above.",
    landmark: "This 3D reconstruction uses mapped footprints and estimated heights. Façades and road markings are illustrative.",
  },
];

export function coordinates(latitude, longitude, precision = 2) {
  if (latitude == null || longitude == null || String(latitude).trim() === "" || String(longitude).trim() === "") return null;
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const scale = 10 ** precision;
  return [lat, lon].map((value) => Math.round(value * scale) / scale);
}

export function flightPose(latitude, longitude, altitude, overview, approach = true) {
  const radians = Math.PI / 180;
  const distance = 1 + altitude / earthRadiusKm;
  const targetLat = latitude * radians;
  const x = longitude * radians;
  const radialAt = (y) => [Math.cos(y) * Math.sin(x), Math.sin(y), Math.cos(y) * Math.cos(x)];
  const target = radialAt(targetLat);
  const lean = approach ? Math.max(0, Math.min(1, Math.log(700 / altitude) / 4.4)) : 0;
  // Bank toward the horizon during entry, then align with the terrain mesh.
  const landing = Math.max(0, Math.min(1, Math.log(altitude/.8)/Math.log(6/.8)));
  const tilt = .035 * overview + .31 * Math.sin(Math.PI * lean * .77) * landing * landing * (3 - 2 * landing);
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  // Move along the meridian as the camera pitches up so the center ray
  // continues to meet the selected coordinates.
  const ray = distance * cos - Math.sqrt(Math.max(0, 1 - (distance * sin) ** 2));
  const y = targetLat - Math.atan2(ray * sin, distance - ray * cos);
  const radial = radialAt(y);
  const east = [Math.cos(x), 0, -Math.sin(x)];
  const north = [-Math.sin(y) * Math.sin(x), Math.cos(y), -Math.sin(y) * Math.cos(x)];
  const sum = (a, v, b, w, c, z) => a.map((value, i) => value * v + b[i] * w + c[i] * z);
  return {
    origin: radial.map((value) => value * distance),
    target, east,
    up: sum(north, cos, radial, sin, east, 0),
    look: sum(north, sin, radial, -cos, east, 0),
    sun: sum(radial, 0.64, east, -0.65, north, 0.4),
  };
}
