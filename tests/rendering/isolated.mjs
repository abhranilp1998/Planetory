// Keep headless browser processes outside a checkout in macOS Documents.
// Copy only the published site, test code and isolated test dependencies.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const source = fileURLToPath(new URL(".", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "atlas-browser-"));
const cwd = join(root, "tests", "rendering");
const results = join(cwd, "test-results");
const engines = process.argv.slice(2);
const focused = engines[0] === "--p1";
const checks = engines[0] === "--checks";
if (focused || checks) engines.shift();
if (!engines.length) engines.push("chrome", "webkit", "firefox");
const env = {
  ...process.env,
  TMPDIR: root,
  TMP: root,
  TEMP: root,
  PWD: cwd,
  RESULTS: results,
};
try {
  mkdirSync(results, { recursive: true });
  cpSync(join(source, "../../dist"), join(root, "dist"), { recursive: true });
  for (const file of readdirSync(source).filter((f) => f.endsWith(".mjs")))
    cpSync(join(source, file), join(cwd, file));
  cpSync(join(source, "node_modules"), join(cwd, "node_modules"), {
    recursive: true,
  });
  for (const task of checks ? ["p1", "quick-jump", "cache-upgrade", "orbit-focus",
    ...(engines.includes("chrome") ? ["orbit-touch"] : [])] : focused ? ["p1", "quick-jump"] : [
    "p1",
    "run",
    "compare",
    "lenses",
    "remnants",
    "catalog",
    "layouts",
    "sections",
    "belt",
    "rock-views",
    "approach",
    "recovery",
    "quick-jump",
    "journey",
    "flight-start",
    "profiles",
    "orbit-drag",
    "location",
    "conjunction",
    "texture-limits",
    "stellar-previews",
    "moon-detail",
    "scroll-raster",
    "scroll-explorer",
    "scroll-deep",
    "scroll-levels",
    "orbit-focus",
    "lens-travel",
    "moon-loading",
    "planet-studies",
    "stellar-companions",
    "exoplanet-scroll",
    ...(engines.includes("chrome") ? ["orbit-touch"] : []),
    "panels-scroll",
    "scroll-flight",
    ...(engines.includes("chrome") ? ["loading"] : []),
    "report",
  ]) {
    const p = spawnSync(process.execPath, [task + ".mjs", ...engines], {
      cwd,
      env,
      stdio: "inherit",
    });
    if (p.error) throw p.error;
    if (p.status !== 0) {
      process.exitCode = 1;
      break;
    }
  }
} finally {
  cpSync(results, join(source, "test-results"), { recursive: true });
  rmSync(root, { recursive: true, force: true });
}
