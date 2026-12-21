// Offline only. Evaluate the same ES modules the application uses.
// Assertions guard bookkeeping and model inputs, never the quality of a frame.
import assert from "node:assert/strict";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { objects, sourceFileFor, galaxyIds } from "../dist/cosmic-objects.js";
import { factsFor, referencesFor, relatedObjects } from "../dist/object-details.js";
import { scaleFor } from "../dist/object-scale.js";
import { SOURCES, PLANETS, METEOR_SHOWERS, orbitalPosition, exoplanetPosition } from "../dist/astronomy.js";
import { cities } from "../dist/night-guide.js";
import { lensRange } from "../dist/orbit-focus.js";
import { zoomLimit } from "../dist/close-view.js";
import { figure, homePose, turn } from "../dist/orientation.js";
import { moonOrbits, bodyFrame, spinYaw } from "../dist/planet-frames.js";
import { belt, beltPosition } from "../dist/small-encounters.js";
import { rockNote, rockSources, previewSpin } from "../dist/rocks.js";
import { spectra } from "../dist/belt-spectra.js";
import { damitQuality } from "../dist/damit-quality.js";
import { damitCatalog } from "../dist/damit-catalog.js";
import { beltFits } from "../dist/belt-fits.js";
import { hipparcos } from "../dist/hipparcos-flags.js";
import { stellarStyle } from "../dist/stellar-disc.js";
import { atmosphereOf, stellarEnvelope } from "../dist/atmospheres.js";
import { measurements, papers } from "../dist/planet-studies.js";
import { exoplanetView } from "../dist/materials.js";
import { moonRadii, moonNote, moonSources } from "../dist/moon-geometry.js";
import { polarMoon } from "../dist/polar-surface.js";
import { lensProfiles } from "../dist/volume-lensing.js";
import { volumeIds } from "../dist/volume-models.js";
import { tracedDisks } from "../dist/galaxy-morphology.js";
import { galaxyGuide } from "../dist/galaxy-guide.js";
import { clusters } from "../dist/cluster-catalog.js";
import { labels, figures, borders } from "../dist/constellation-data.js";
import { redshiftAsset, redshiftFields, redshiftPositions } from "../dist/redshift-field.js";
import { flight, ionosphere, layerSources } from "../dist/atmosphere-data.js";
import { kolkata } from "../dist/kolkata.js";
import {
  deepSky,
  explorer,
  earthDescent,
  beltLink,
  chapters,
  collections,
  scaleStops,
} from "../dist/atlas-destinations.js";
import { solarLayerNames } from "../dist/solar-layers.js";
import { searchAtlas } from "../dist/atlas-search.js";

const site = new URL("../dist/", import.meta.url);
const directory = new URL("../research/audit/", import.meta.url);
const epoch = Date.UTC(2026, 11, 12);
function asset(path) {
  const url = new URL(path, site);
  assert.ok(url.href.startsWith(site.href) && statSync(url).size > 0, path);
  return url;
}

// Only read dimensions from the first WebP chunk. Decoding is a browser check.
function texture(path) {
  const data = readFileSync(asset("assets/" + path + ".webp"));
  const tag = data.toString("ascii", 12, 16);
  if (tag === "VP8X") return [24, 27].map((i) => data.readUIntLE(i, 3) + 1).join("×");
  if (tag === "VP8L") return [0, 14].map((s) => ((data.readUInt32LE(21) >>> s) & 16383) + 1).join("×");
  assert.equal(tag, "VP8 ", path);
  return [26, 28].map((i) => data.readUInt16LE(i) & 16383).join("×");
}

function figureForRock(body) {
  const { number, name } = body;
  const fit = beltFits[number];
  const solution = damitCatalog[number];
  if (fit && !fit.mesh) {
    const axes = fit.components?.flat() ?? fit.axes;
    assert.ok(axes.length >= 3 && axes.every((axis) => axis > 0), name);
    return [fit.components ? "binary ellipsoids" : "ellipsoid", fit.note.split(" · ")[0].split(". ")[0]];
  }
  const slug = solution
    ? "damit-" + number
    : number === 92
      ? "survey-92"
      : fit
        ? "sphere-" + number
        : name.toLowerCase();
  asset("assets/rocks/" + slug + ".js");
  return [slug, solution ? "DAMIT " + solution[0] : fit ? "reconstruction" : "spacecraft shape"];
}

function length({ x, y, z }) {
  return Math.hypot(x, y, z);
}

function poseCheck(id) {
  const start = homePose(id);
  const pose = turn(turn(start, 0.41, 0), -0.41, 0);
  for (const axis of ["yaw", "lat", "roll"]) {
    assert.ok(Math.abs(Math.sin(pose[axis]) - Math.sin(start[axis])) < 1e-7, id);
    assert.ok(Math.abs(Math.cos(pose[axis]) - Math.cos(start[axis])) < 1e-7, id);
  }
  return "yaw inverse";
}

function inspect(n) {
  const { id, parent, body, children } = n;
  const name = n.displayName || n.name;
  const local = PLANETS.some((p) => p.id === id);
  const facts = factsFor(n);
  const refs = referencesFor(n);
  const scale = scaleFor(n);
  assert.ok(n.description && n.evidence && facts.length && facts.every(([k, v]) => k && v), id);
  assert.ok(!parent || objects.get(parent)?.children.includes(id), id);
  for (const child of [...children, ...relatedObjects(n)]) assert.ok(objects.has(child), child);
  for (const [, url] of refs) {
    if (url.startsWith("./")) asset(url);
    else assert.equal(new URL(url).protocol, "https:", id);
  }
  if (n.image) {
    assert.ok(n.credit && n.imageSource, id);
    asset(n.image);
  }
  if (n.thumb) asset(n.thumb);
  if (scale) assert.ok(scale.km > 0 && Number.isFinite(scale.km), id);
  const destinations = [deepSky(id)];
  if (body && !n.satellite) destinations.push(explorer("planet/" + id));
  if (body || n.satellite || n.starType) destinations.push(explorer("local/" + id));
  if (n.system) destinations.push(explorer("system/" + id));
  if (id === "earth") destinations.push(explorer());
  const hit = searchAtlas(name).find((row) => destinations.includes(row.href));
  const entry = {
    id,
    name,
    kind: n.kind,
    routes: destinations.join(" "),
    file: sourceFileFor(n),
    parent,
    surroundings: children.length,
    info: facts.length + " facts",
    source: n.source,
    scale: scale && scale.label + " " + Number(scale.km.toPrecision(6)) + " km",
    loading: n.image ? "photo present" : "",
    search: hit?.href,
    geometry: "diagram",
    identity: "schematic",
    texture: "",
    surface: "",
  };
  const frame = bodyFrame(id, epoch);
  if (frame) {
    assert.ok(
      [frame.x, frame.y, frame.z].every((v) => Math.abs(length(v) - 1) < 1e-8),
      id,
    );
    assert.ok(Math.abs(spinYaw(id, 60000)) > 0, id);
    entry.spin = "epoch pole";
  }
  if (local || n.satellite || body?.letter) {
    const orbit = moonOrbits.get(id);
    if (n.satellite) assert.equal(orbit.parent, parent);
    for (const t of [epoch, epoch + 86400000]) {
      const point = orbit ? orbit.position(t) : local ? orbitalPosition(id, t) : exoplanetPosition(body, t);
      assert.ok(length(point) > 0 && Number.isFinite(length(point)), id);
      if (body?.letter) assert.ok(Math.abs(length(point) - body.distanceAU) < 1e-8, id);
    }
    entry.orbit = orbit ? "mean period" : local ? "JPL elements" : "circular";
    entry.air = atmosphereOf(id)?.headline;
    if (body?.letter) {
      entry.geometry = "radius globe";
      entry.texture = exoplanetView(body).source ? "512×256 fitted gradient" : "512×256 spherical pattern + scale-dependent shading";
      entry.surface = exoplanetView(body).label;
      const values = measurements[id];
      assert.deepEqual(values.slice(0, 3), [body.radiusEarth, body.periodDays, body.catalogDistanceAU ?? body.distanceAU]);
      const links = new Set(values.slice(4, 8).map(index => papers[index][1]));
      entry.science = "PSCompPars 4 inputs / " + [...links].join(" + ");
      if (body.catalogDistanceAU != null)
        entry.orbit += " / SCI-01 two-body model / archive axis retained";
      entry.lighting = exoplanetView(body).source ? "15 μm disk fit" : "illustrative / flux palette";
      entry.identity = exoplanetView(body).source ? "Webb fit / unresolved map" : "VIS-02 illustration / unresolved surface";
    } else if (!["phobos", "deimos"].includes(id)) {
      const globe = local || id === "moon";
      entry.geometry = globe ? "globe" : id === "mimas" ? "NASA mesh" : "ellipsoid";
      entry.texture = texture((globe ? "textures/" : "models/") + id);
      entry.surface = id === "earth" ? "base + tiles" : "mapped";
      entry.identity = "body map";
      if (id === "mars") {
        const map = readFileSync(asset("assets/textures/mars-mola.png"));
        assert.deepEqual([map.readUInt32BE(16), map.readUInt32BE(20)], [2048,1024]);
        entry.texture += " + 2048×1024 MOLA slopes";
        entry.lighting = "exaggerated relief / mapped globe";
        entry.science = "MGS MOLA / doi:10.17189/1z1b-kv84";
      }
      if (moonRadii[id]) {
        const evidence = moonSources(id);
        assert.ok(evidence.length >= 2 && moonNote(id), id);
        entry.science = "LUN-02 / " + evidence.at(-1)[0] + " (context)";
        entry.texture += " VTAD";
        entry.texture += " / " + texture("models/" + id + "-small") + " preview";
        if (id === "mimas") entry.texture += " / " + texture("models/mimas-normal") + " normal";
        if (id === "mimas") entry.lighting = "LUN-04 / VTAD normal map in both renderers";
        if (id === "titan") entry.lighting = "LUN-04 / modeled limb haze in both renderers";
        if (id === "titan") entry.loading = "LOAD-02 / transient loss, retry tested";
        entry.surface = id === "titan" ? "visible haze" : "variable source resolution";
        entry.identity = "LUN-02 / " + moonNote(id);
        if (polarMoon(id)) {
          assert.match(n.medium, /PIA[0-9]{5}/);
          entry.surface = "LUN-01 / smooth northern gap, gold guide";
          if (id === "triton") entry.lighting = "LUN-03 / reduced exposure";
          entry.loading = n.medium + " / separate photo";
        }
      }
    }
  }
  if (n.asteroid || ["phobos", "deimos"].includes(id)) {
    [entry.geometry, entry.identity] = figureForRock(n);
    entry.surface = "illustrated detail";
  } else if (n.starType) {
    const style = stellarStyle(n);
    assert.ok(style.ratio > 0 && style.rgb.every(Number.isFinite), id);
    entry.geometry = n.companion ? "pair" : style.ratio < 1 ? "oblate star" : "stellar disk";
    entry.surface = style.color + " simulated";
    entry.air = stellarEnvelope(n);
    entry.spin ||= "illustrative";
    entry.identity = "STEL-09 / simulated stellar structure";
    const hip = Number(new Map(facts).get("Hipparcos ID")?.split(" ")[1]);
    if (hip) {
      entry.science = "HYG / ESA HIP " + hip + " V, B−V and archive spectrum";
      if (hipparcos[hip]) entry.science += " / " + hipparcos[hip];
      if (n.skyPair) {
        entry.identity = "STEL-06 Hipparcos J1991.25 diagram / representative disk";
        entry.science += " / " + n.skyPair.labels + " " + n.skyPair.separation + " arcsec";
      } else if (hip === 69673) {
        entry.identity = "STEL-06 disputed Hipparcos fit / one disk";
      }
      if (n.radiusPair) {
        entry.geometry = "Deep Sky pair / Explorer representative";
        entry.identity = "STEL-07 fitted radius ratio" + (n.skyPair ? " / STEL-06 historical diagram" : "");
        entry.science += " / " + n.radiusPair.reference[0];
        entry.surroundings = "illustrative separation";
      }
    }
    if (n.gravityDarkening) {
      const { pole, equator } = n.gravityDarkening;
      entry.lighting = pole + " / " + equator + " K fit";
      entry.identity = "STEL-02 interpolated gradient";
    } else if (n.id === "rigil-kentaurus" || n.id === "toliman") {
      entry.identity = "STEL-01 VLTI ratio / schematic separation";
      entry.surroundings = n.companionOf || n.companion.id;
    }
  } else if (n.system) {
    entry.geometry = "system map";
    entry.identity = "compressed orbits";
    assert.ok(children.includes(n.starId) && n.system.planets.every((p) => children.includes(p.id)), id);
  } else if (n.remnant) {
    for (const suffix of ["", "-preview"]) asset("assets/remnants/" + id + suffix + ".js");
    entry.geometry = "sampled volume";
    entry.identity = "research/remnants.md";
  } else if (n.cluster) {
    entry.geometry = "projected members";
    entry.identity = ["m13", "r136"].includes(id) ? "P1 modeled depth" : "mixed distances";
  } else if (volumeIds.has(id)) {
    entry.geometry = redshiftFields[id] ? "redshift field" : "particle volume";
    entry.identity = redshiftFields[id] ? "exaggerated width" : "P1 illustrative depth";
    if (galaxyIds.includes(id)) {
      const model = tracedDisks[id] ? "GAL-01 image ridges" : {
        "milky-way": "GAL-01 Spitzer concept",
        "centaurus-a": "GAL-02 34 ring fits",
        sombrero: "GAL-02 dust ring",
        cartwheel: "GAL-03 collision rings",
        "stephans-quintet": "GAL-03 compressed group",
        cigar: "GAL-05 wind cones",
        andromeda: "H I warp",
        lmc: "offset bar",
        m87: "jet",
      }[id];
      assert.ok(model, id);
      entry.science = "galaxies.md / " + model;
      entry.identity = model + " / illustrative depth";
      entry.lighting = "GAL-07 illustrative cores";
    }
  } else if (n.category === "black-holes") {
    const profile = lensProfiles[id];
    const facts = new Map(n.facts);
    assert.ok(profile && n.ringError > 0 && facts.get("Ring diameter").includes("±"), id);
    assert.ok(facts.get("Model axis at reset").startsWith(profile.tilt + "°"), id);
    entry.science = "EHT April 2017 / " + facts.get("Ring diameter");
    entry.geometry = "Schwarzschild / thin disk";
    entry.texture = "simulated emissivity";
    entry.surface = "no solid surface";
    entry.lighting = "Doppler approximation";
    entry.spin = "non-spinning metric / gas motion illustrative";
    entry.identity = "BH-01 / " + profile.tilt + "° display tilt / " +
      (id === "sgr-a" ? "rapid patchy flow" : "slower southern arc");
  }
  if (entry.geometry !== "diagram") {
    entry.zoom = "guide " + zoomLimit(n) + " / " + Math.floor(lensRange(n, 1080, zoomLimit(n))) + "× at 1080 px";
    entry.camera = poseCheck(id);
  }
  const { inner, outer } = figure(id);
  if (outer) {
    assert.ok(outer > inner && inner > 1, id);
    entry.geometry += local ? " + rings" : " + debris";
  }
  return entry;
}

const columns = [
  "id",
  "name",
  "kind",
  "routes",
  "file",
  "search",
  "science",
  "geometry",
  "texture",
  "surface",
  "lighting",
  "air",
  "spin",
  "orbit",
  "parent",
  "surroundings",
  "scale",
  "zoom",
  "camera",
  "pointer",
  "loading",
  "info",
  "source",
  "identity",
  "crossScreen",
];
function csv(keys, rows) {
  function quote(value) {
    const s = String(value ?? "");
    return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  }
  return (
    keys.join(",") + "\n" + rows.map((row) => keys.map((k) => quote(row[k])).join(",")).join("\n") + "\n"
  );
}

export async function buildAudit() {
  const rows = [...objects.values()].map(inspect);
  const samples = [];
  const sample = (parent, key, name, note) => samples.push({ parent, key, name, note });
  const overrides = new Map([...objects.values()].filter((n) => n.asteroid).map((n) => [n.number, n.id]));
  for (const b of belt) {
    const { name, number, rotation, diameter } = b;
    const [geometry, method] = figureForRock(b);
    const [reference, source] = rockSources(b)[0];
    assert.ok(diameter > 0 && spectra[number].every(Number.isFinite), name);
    assert.ok(previewSpin(b).seconds > 0, name);
    for (const t of [epoch, epoch + 86400000]) {
      const r = length(beltPosition(b, t));
      assert.ok(r >= b.a * (1 - b.e) && r <= b.a * (1 + b.e), name);
    }
    const hours = beltFits[number]?.hours || damitCatalog[number]?.[1] || rotation;
    const mismatch = Math.abs(Math.abs(hours / rotation) - 1) > 0.01;
    const solution = damitCatalog[number];
    const quality = solution && damitQuality[solution[0]];
    const alias = overrides.get(number);
    const rebuilt = [6048, 6085].includes(solution?.[0]);
    if (rebuilt) assert.match(rockNote(b), /retriangulated for display/);
    const routes = beltLink(number);
    rows.push({
      id: "belt-" + number,
      name: number + " " + name,
      kind: "belt",
      parent: "sol",
      routes,
      search: searchAtlas(number + " " + name).find((r) => r.href === routes)?.href,
      file: "belt-data.js",
      geometry: rebuilt ? geometry + " / ROCK-09 display retriangulation" : geometry,
      surface: "Gaia tint",
      orbit: "two-body",
      camera: poseCheck(name.toLowerCase()),
      spin: hours + " h" + (mismatch ? " / JPL " + rotation + " h P1 SPIN / ROCK-11" : ""),
      science: quality == null ? undefined : "DAMIT quality " + quality + "/5",
      scale: diameter + " km",
      info: reference,
      source,
      identity: [
        method,
        alias && "same as " + alias,
        solution && !solution[2].length && "P1 SRC-02 no linked study",
        beltFits[number] && "P1 fitted shape",
        damitCatalog[number]?.[3]?.length && "alternate poles",
      ]
        .filter(Boolean)
        .join(" / "),
    });
  }
  for (const shower of METEOR_SHOWERS) {
    const { id, name, ra, dec, speedKmS, zhr } = shower;
    assert.ok(ra >= 0 && ra <= 360 && Math.abs(dec) <= 90 && speedKmS > 0 && zhr > 0, id);
    const routes = explorer("shower/" + id);
    rows.push({
      id: "shower-" + id,
      name,
      routes,
      kind: "meteor shower",
      file: "astronomy.js",
      search: searchAtlas(name).find((r) => r.href === routes)?.href,
      parent: "earth",
      science: "AMS 2026 / peak RA " + ra + "° Dec " + dec + "° / ZHR " + zhr,
      geometry: "tangent plane / illustrative 3D meteoroid",
      surface: "procedural stone",
      air: "simulated wake",
      surroundings: shower.parentBody,
      camera: "finder and moving close-up",
      spin: "illustrative",
      info: shower.radiant,
      scale: speedKmS + " km/s",
      source: SOURCES.showers,
      identity: "MET-01 / " + shower.pattern + " peak finder / illustrative wake",
    });
  }
  for (const layer of flight) {
    rows.push({
      id: "flight-" + layer.id,
      name: layer.name,
      parent: "earth",
      kind: "descent",
      routes: earthDescent + "#" + layer.id,
      file: "atmosphere-data.js",
      geometry: layer.tag,
      scale: layer.altitude + " km",
      source: layer.high ? layerSources[0][1] : "assets/kolkata/credits.txt",
      identity: layer.high ? "illustrative layers" : "P1 estimated heights",
    });
  }
  sample("earth", "ionosphere", "Ionosphere", ionosphere.low + "–" + ionosphere.high + " km overlap");
  for (const place of kolkata) {
    rows.push({
      id: "place-" + (place.model || "bowbazar"),
      name: place.name,
      kind: "surface",
      parent: "earth",
      routes: earthDescent + (place.model ? "?kolkata=" + place.model : "") + "#surface",
      file: "kolkata.js",
      geometry: place.model || "streets",
      source: place.reference,
      identity: place.note,
    });
  }
  const endpoints = new Set();
  for (const [code, , a, b, c, d] of figures) {
    assert.ok([a, b, c, d].every(Number.isFinite), code);
    endpoints.add([a, b].join("/"));
    endpoints.add([c, d].join("/"));
  }
  assert.ok(borders.every((b) => b.length % 2 === 0 && b.every(Number.isFinite)));
  for (const [code, parts] of Object.entries(Object.groupBy(labels, ([code]) => code))) {
    const count = figures.filter(([c]) => c === code).length;
    rows.push({
      id: "sky-" + code,
      name: parts.map((p) => p[1]).join(" / "),
      kind: "constellation",
      parent: "star-chart",
      routes: deepSky("star-chart") + " " + deepSky("night-sky"),
      file: "constellation-data.js",
      geometry: count + " figure segments",
      source: "Skymap / IAU OAE",
      identity: count ? "overlay" : "P2 no figure strokes",
    });
  }
  for (const id of Object.keys(clusters)) {
    const { members } = await import("../dist/assets/clusters/" + id + ".js");
    for (const [key, name, x, y, z, mag, , ra, dec, distance, depth, band] of members) {
      assert.ok(
        [x, y, z, mag, ra, dec].every(Number.isFinite) &&
          ra >= 0 &&
          ra <= 360 &&
          Math.abs(dec) <= 90 &&
          (!distance || distance > 0) &&
          band &&
          depth,
        key,
      );
      sample(id, key, name, depth);
    }
  }
  await redshiftAsset().ready;
  for (const id of Object.keys(redshiftFields)) {
    for (const { name, ra, dec, x, y, z, depth } of redshiftPositions(id)) {
      assert.ok(
        [ra, dec, x, y, z, depth].every(Number.isFinite) &&
          ra >= 0 &&
          ra <= 360 &&
          Math.abs(dec) <= 90 &&
          z > 0,
        name,
      );
      sample(id, name, "", "z=" + z);
    }
  }
  for (const id of galaxyIds) {
    const { features, focus } = galaxyGuide(id);
    features.forEach(([name, copy], i) => {
      assert.ok(copy && focus[i].every((v) => v >= 0 && v <= 1), name);
      sample(id, "focus-" + i, name, "image guide");
    });
  }
  // Keep the published sample IDs stable when moving the shared city data.
  cities.forEach(([name], i) => sample("night-sky", "night-controls.js-" + i, name, "preset"));
  // The solar layers are private to the UI. Read names only, no DOM/eval.
  for (const [parent, file, pattern] of [
    ["sun", "solar-layers.js", /^    "([^"]+)",\n    "[^"]+",\n    "[^"]+",/gm],
  ]) {
    const matches = [...readFileSync(asset(file), "utf8").matchAll(pattern)];
    assert.ok(matches.length, file);
    matches.forEach((m, i) => sample(parent, file + "-" + i, m[1], "preset"));
  }
  const direct = new Set(
    [
      ...chapters.flatMap((c) => c.entries),
      ...scaleStops.flatMap((s) => s[1]),
      ...collections.flatMap((c) => c[2]),
    ].map((item) => item.href),
  );
  for (const row of rows) {
    for (const href of row.routes.split(" ")) direct.add(href);
    for (const field of ["science", "lighting", "zoom", "camera", "pointer", "loading", "crossScreen"])
      row[field] ||= "?";
  }
  for (const id of ["systems", "phenomena"]) direct.add(explorer(id));
  direct.add("./");
  direct.add("./assets/textures/credits.html");
  direct.add(earthDescent + "?from=globe#exosphere");
  for (const query of [...solarLayerNames, "Solar wind"]) direct.add(searchAtlas(query)[0].href);
  direct.add("./contents.html");
  direct.add("./contents.html#collections");
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.equal(new Set(samples.map((s) => s.parent + "/" + s.key)).size, samples.length);
  return {
    rows,
    samples,
    endpoints: endpoints.size,
    files: {
      "register.csv": csv(columns, rows),
      "samples.csv": csv(["parent", "key", "name", "note"], samples),
      "routes.txt": [...direct].sort().join("\n") + "\n",
    },
  };
}
if (import.meta.main) {
  const audit = await buildAudit();
  for (const [name, content] of Object.entries(audit.files)) writeFileSync(new URL(name, directory), content);
  console.log(
    audit.rows.length,
    "rows,",
    audit.samples.length,
    "subentries,",
    audit.endpoints,
    "figure endpoints",
  );
}
