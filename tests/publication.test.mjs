import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
function* files(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    assert.ok(!item.name.startsWith(".") && !item.isSymbolicLink(), path);
    if (item.isDirectory()) yield* files(path);
    else {
      assert.ok(item.isFile() && statSync(path).nlink === 1, path);
      yield path;
    }
  }
}

const appIcons = [
  ["assets/atlas-192.png", 192, "any"],
  ["assets/atlas-512.png", 512, "any"],
  ["assets/atlas-maskable.png", 512, "maskable"],
];

test("Pages receives only site files, with no hidden paths or links", () => {
  const html = [];
  for (const path of files(root)) {
    const name = relative(root, path);
    if (name === "manifest.webmanifest" || appIcons.some(([file]) => file === name)) continue;
    if (name === "assets/textures/mars-mola.png") {
      // Permit only the reviewed numeric slope map, never arbitrary PNGs.
      assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"),
        "7e4f3680a39d3f5c93d97badcfe64884e5b09d1a09c24f687bf51f0c1f476cec");
      continue;
    }
    if (["assets/kolkata/12212.pbf", "assets/kolkata/12213.pbf", "assets/kolkata/3052.png", "assets/kolkata/7136.pbf", "assets/kolkata/7137.pbf", "assets/kolkata/elevation.png", "assets/kolkata/heights.png"].includes(relative(root, path))) continue;
    assert.match(path, /\.(?:css|html|js|jpg|svg|txt|webp|woff2)$/);
    if (path.endsWith(".html")) html.push(relative(root, path));
  }
  assert.deepEqual(html.sort(), [
    "aligns.html",
    "assets/textures/credits.html",
    "atmosphere.html",
    "contents.html",
    "cosmos.html",
    "index.html",
  ]);
});

test("Each page enforces local code and styling, exact import maps and limited connections", () => {
  for (const file of [
    "index.html",
    "aligns.html",
    "cosmos.html",
    "contents.html",
    "atmosphere.html",
    "assets/textures/credits.html",
  ]) {
    const html = readFileSync(join(root, file), "utf8").replaceAll(
      "\r\n",
      "\n",
    );
    const policy = html.match(
      /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/,
    )?.[1];
    assert.ok(policy, file);
    const parts = policy.split("; ");
    const manifests = [...html.matchAll(/<link rel="manifest" href="([^"]+)" \/>/g)];
    const app = !file.endsWith("credits.html");
    assert.deepEqual(manifests.map(m => m[1]), app ? ["./manifest.webmanifest"] : [], file);
    assert.deepEqual(parts.filter(rule => rule.startsWith("manifest-src")),
      app ? ["manifest-src 'self'"] : [], file);
    for (const rule of [
      "default-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "object-src 'none'",
      "style-src 'self'",
      file === "atmosphere.html"
        ? "img-src 'self' https://tiles.maps.eox.at"
        : "img-src 'self'",
      "font-src 'self'",
    ]) {
      assert.ok(parts.includes(rule), file + " missing " + rule);
    }
    assert.ok(
      parts.includes(
        file === "cosmos.html"
          ? "connect-src https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json"
          : file === "atmosphere.html"
            ? "connect-src 'self' https://api.panoramax.xyz/api/search https://panoramax.openstreetmap.fr/derivates/ https://panoramax.ign.fr/derivates/ https://photon.komoot.io/api/ https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"
            : "connect-src 'none'",
      ),
    );
    assert.doesNotMatch(policy, /unsafe-|\*/);
    assert.match(html, /name="referrer" content="no-referrer"/);
    const map = html.match(
      /<script type="importmap">([\s\S]*?)<\/script>/,
    )?.[1];
    if (file.endsWith("credits.html")) {
      assert.ok(parts.includes("script-src 'none'"));
      assert.doesNotMatch(html, /<script\b/i);
    } else if (!map) {
      assert.ok(parts.includes("script-src 'self'"));
      assert.doesNotMatch(html, /<script(?! type="module" src="\.\/[^"\s]+"\s*>\s*<\/script>)/i);
    } else {
      const hash = createHash("sha256").update(map).digest("base64");
      assert.ok(
        parts.includes(`script-src 'self' 'sha256-${hash}'`),
        "Run node scripts/update-policy.mjs",
      );
      for (const value of Object.values(JSON.parse(map).imports)) {
        assert.match(value, /^\.\/[\w-]+\.js\?v=[\w-]+$/);
        assert.ok(statSync(join(root, value.split("?")[0])).isFile());
      }
    }
    for (const [, path] of html.matchAll(
      /<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"/g,
    )) {
      assert.ok(path.startsWith("./"), path);
      const asset = resolve(root, dirname(file), path.split("?")[0]);
      assert.ok(asset.startsWith(root) && statSync(asset).isFile(), path);
    }
  }
});

test("one standalone app starts in its own directory with Android launcher icons", () => {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Orbital Atlas");
  assert.equal(manifest.display, "standalone");
  assert.ok(!manifest.prefer_related_applications);
  for (const base of ["https://example.org/Planetory/", "http://127.0.0.1:4176/"]) {
    const url = new URL("manifest.webmanifest", base);
    assert.equal(new URL(manifest.scope, url).href, base);
    assert.equal(new URL(manifest.start_url, url).href, base);
  }
  for (const [file, size, purpose] of appIcons) {
    const icon = manifest.icons.find(item => item.src === "./" + file);
    assert.equal(icon?.type, "image/png", file);
    assert.equal(icon.sizes, size + "x" + size);
    assert.equal(icon.purpose ?? "any", purpose);
    const png = readFileSync(join(root, file));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test("all five entry pages resolve identical versioned catalogs and shared modules", () => {
  const modules = ["./belt-data.js", "./atlas-search.js", "./redshift-counts.js", "./redshift-field.js", "./redshift-data.js"];
  let expected;
  for (const page of ["index", "aligns", "cosmos", "contents", "atmosphere"]) {
    const html = readFileSync(join(root, page + ".html"), "utf8");
    const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
    const paths = modules.map(name => imports[name]);
    for (const [i, path] of paths.entries()) {
      assert.equal(path?.split("?")[0], modules[i]);
      assert.match(path, /\?v=[a-f0-9]{10}$/);
    }
    expected ??= imports;
    assert.deepEqual(imports, expected, page);
  }
});

test("fingerprinted module and stylesheet URLs agree with their source bytes across pages", () => {
  const files = new Set();
  for (const page of ["index", "aligns", "cosmos", "contents", "atmosphere"]) {
    const html = readFileSync(join(root, page + ".html"), "utf8");
    for (const [, path, rev] of html.matchAll(/"(\.\/[\w-]+\.(?:js|css))\?v=([a-f0-9]{10})"/g)) {
      files.add(path);
      const text = readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
      assert.equal(rev, createHash("sha256").update(text).digest("hex").slice(0, 10),
        page + " " + path + " needs node scripts/update-policy.mjs");
    }
  }
  for (const key of ["app.js", "cosmos.js", "atlas-search.js", "atlas-ui.css", "globes.js"])
    assert.ok(files.has("./" + key), key);
});
