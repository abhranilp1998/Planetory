// Camera targets are viewpoints on mapped paths, separate from building centres.
// East and south are positive. The local +z axis points out of the main façade.
export const kolkata = [
  {
    name: "Bowbazar",
    point: [22.57, 88.36],
    copy: "Bepin Behari Ganguly Street runs through Bowbazar. Look for louvred shutters, moulded window surrounds and shaded shopfronts.",
    note: "Building outlines are mapped. The façades interpret local architecture, not individual shop identities.",
    reference: "https://commons.wikimedia.org/wiki/Category:Bowbazar",
  },
  {
    name: "Victoria Memorial",
    point: [22.54592, 88.34275],
    center: [22.54495955, 88.34255285],
    angle: Math.PI + 0.19,
    width: 103,
    depth: 69,
    id: 36165294,
    model: "memorial",
    rise: 56,
    aim: 21,
    copy: "Four domed corner towers frame the great central dome. The Angel of Victory crowns this Makrana marble memorial.",
    note: "The building spans about 103 × 69 m. Its architectural details are reconstructed from photographs.",
    reference: "https://en.wikipedia.org/wiki/Victoria_Memorial,_Kolkata",
  },
  {
    name: "St Paul’s Cathedral",
    point: [22.54493, 88.34661],
    center: [22.54424165, 88.3466072],
    angle: Math.PI + 0.19,
    width: 76,
    depth: 34,
    id: 112025097,
    model: "cathedral",
    rise: 39,
    aim: 14,
    copy: "Pointed windows and buttresses flank the nave. After the 1934 earthquake, the tower was rebuilt in the style of Canterbury’s Bell Harry tower.",
    note: "The model follows the mapped outline. The present tower height is a visual estimate.",
    reference: "https://en.wikipedia.org/wiki/St._Paul%27s_Cathedral,_Kolkata",
  },
  {
    name: "Birla Planetarium",
    point: [22.54561, 88.34657],
    center: [22.54552285, 88.3473179],
    angle: Math.PI / 2 + 0.12,
    width: 49,
    depth: 60,
    id: 112025100,
    model: "planetarium",
    rise: 21.7,
    aim: 9,
    copy: "The Great Stupa at Sanchi inspired the rounded silhouette of M. P. Birla Planetarium. Inside, shows are projected onto a 23 m dome.",
    note: "The outer shell is estimated from photos. The 23 m dimension refers to the interior projection screen.",
    reference: "https://mpbirlaplanetarium.org/about-us/",
  },
];

export const presetAt = ([lat, lon]) =>
  kolkata.find((p) => p.point[0] === lat && p.point[1] === lon);

// Tile features can contain many unrelated ways. Match each individual ring
// by geographic position and dimensions rather than by a shared tile ID.
export function locateKolkata(city, target, grid) {
  const [lat, lon] = target;
  if (Math.abs(lat - 22.557) > 0.025 || Math.abs(lon - 88.352) > 0.025) return;
  const origin = grid(target, 14);
  city.bowbazar =
    Math.abs(lat - 22.57) < 0.005 && Math.abs(lon - 88.36) < 0.006;
  city.preset = presetAt(target);
  for (const place of kolkata.slice(1)) {
    const pt = grid(place.center, 14);
    const x = (pt.x - origin.x) * origin.size,
      z = (pt.z - origin.z) * origin.size;
    if (Math.hypot(x, z) > city.radius) continue;
    const block = city.blocks.find(({ rings }) => {
      const points = rings[0];
      if (Math.hypot(points[0][0] - x, points[0][1] - z) > place.width)
        return false;
      const xs = points.map((p) => p[0]),
        zs = points.map((p) => p[1]);
      const left = Math.min(...xs),
        right = Math.max(...xs),
        top = Math.min(...zs),
        bottom = Math.max(...zs);
      return (
        Math.abs((left + right) / 2 - x) < 3 &&
        Math.abs((top + bottom) / 2 - z) < 3 &&
        Math.abs(right - left - place.width) < place.width * 0.18
      );
    });
    if (!block) continue;
    block.landmark = { ...place, x, z };
    block.source = "landmark";
    block.h = place.rise;
    city.elevation = foundation(city.elevation, block.landmark);
    if (city.preset === place) {
      city.focus = block.landmark;
      city.trees = trees.map((p) => {
        const t = grid(p, 14);
        return [(t.x - origin.x) * origin.size, (t.z - origin.z) * origin.size];
      });
    }
  }
}

// The terrain samples are about 35 m apart and can include roof returns.
// Give the model a level base, feathering the correction over the next 18 m.
// Use the same elevation function for the mesh, shadows and walking camera.
export function foundation(terrain, { x, z, angle, width, depth }) {
  const level = terrain(x, z);
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const radius = Math.hypot(width, depth) / 2 + 24;
  return (east, south) => {
    const dx = east - x,
      dz = south - z;
    if (Math.abs(dx) > radius || Math.abs(dz) > radius)
      return terrain(east, south);
    const u = Math.abs(dx * c + dz * s) - width / 2;
    const v = Math.abs(dz * c - dx * s) - depth / 2;
    const t = (Math.max(u, v) - 3) / 18;
    if (t <= 0) return level;
    if (t >= 1) return terrain(east, south);
    return level + (terrain(east, south) - level) * t * t * (3 - 2 * t);
  };
}

// The eight individually mapped trees in the 88.339–88.350, 22.541–22.549 extract.
const trees = [
  [22.5430542, 88.34861],
  [22.5444171, 88.3436327],
  [22.544219, 88.3437271],
  [22.5442427, 88.3434782],
  [22.5442031, 88.3435297],
  [22.5441238, 88.3436928],
  [22.5471597, 88.345467],
  [22.5472377, 88.3455574],
];
export function frameLandmark(city) {
  if (!city.focus || !city.site) return;
  const { x, z, name, aim, width } = city.focus;
  const dx = x - city.site.x,
    dz = z - city.site.z;
  const distance = Math.hypot(dx, dz);
  Object.assign(city.site, {
    name,
    yaw: Math.atan2(dx, -dz),
    landmark: { distance, aim, width },
  });
}
