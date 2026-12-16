// An import map is inline script content. Allow its exact bytes without
// enabling arbitrary inline JavaScript or requiring a per-request nonce.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { SOLAR_WIND_FEED } from "../dist/observations.js";

for (const file of [
  "index.html",
  "cosmos.html",
  "contents.html",
  "atmosphere.html",
  "assets/textures/credits.html",
]) {
  const url = new URL("../dist/" + file, import.meta.url);
  const original = readFileSync(url, "utf8").replaceAll("\r\n", "\n");
  // Update opt-in fingerprinted asset URLs before hashing the import map.
  // Keep named revisions on untouched legacy entries.
  const source = original.replace(
    /(\.\/[\w-]+\.(?:js|css))\?v=[a-f0-9]{10}(?=")/g,
    (_, path) => {
      const bytes = readFileSync(new URL(path, url), "utf8").replaceAll("\r\n", "\n");
      return path + "?v=" + createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    },
  );
  const map = source.match(
    /<script type="importmap">([\s\S]*?)<\/script>/,
  )?.[1];
  const hasLocalScript = /<script type="module" src="\.\//.test(source);
  const hash = map && createHash("sha256").update(map).digest("base64");
  const directives = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    hash ? `script-src 'self' 'sha256-${hash}'` : hasLocalScript ? "script-src 'self'" : "script-src 'none'",
    "style-src 'self'",
    "img-src 'self'" + (file === "atmosphere.html" ? " https://tiles.maps.eox.at" : ""),
    "font-src 'self'",
    "connect-src " + (file === "cosmos.html" ? SOLAR_WIND_FEED :
      file === "atmosphere.html" ? "'self' https://api.panoramax.xyz/api/search https://panoramax.openstreetmap.fr/derivates/ https://panoramax.ign.fr/derivates/ https://photon.komoot.io/api/ https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" : "'none'"),
  ];
  const clean = source.replace(
    /^ +<meta (?:http-equiv="Content-Security-Policy"|name="referrer") [^>]*>\n/gm,
    "",
  );
  const page = clean.replace(
    /^( +)<meta charset="utf-8"[^>]*>/m,
    (line, indent) =>
      [
        line,
        indent + '<meta name="referrer" content="no-referrer" />',
        indent +
          '<meta http-equiv="Content-Security-Policy" content="' +
          directives.join("; ") +
          '" />',
      ].join("\n"),
  );
  if (original !== page) writeFileSync(url, page);
}
