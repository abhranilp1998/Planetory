// Keep headless browser processes outside a checkout in macOS Documents.
// Copy only the published site, test code and isolated test dependencies.
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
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
const suite = engines[0]?.startsWith("--") ? engines.shift().slice(2) : "standard";
if (!["standard","p1","checks","motion","quality"].includes(suite)) throw Error("Unknown suite: "+suite);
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
  const development = ["aligns","align-handoff","time-travel","shower-journey","development","install-action",
    ...(engines.includes("chrome") ? ["app-install"] : [])];
  const standard = checks ? ["p1", ...development, "accessibility", "quick-jump", "cache-upgrade", "auto-rotate", "orbit-focus",
    ...(engines.includes("chrome") ? ["orbit-touch"] : [])] : focused ? ["p1", "quick-jump"] : [
    "p1",
    ...development,
    "night-sky",
    "belt-studies",
    "moon-sources",
    "auto-rotate",
    "accessibility",
    "cache-upgrade",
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
    "galaxy-motion",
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
  ];
  const jobs = suite === "motion"
    ? engines.flatMap(engine => ["fine-motion","preview-motion","volume-motion","motion-cadence"]
        .map(task => ({task, args:[engine]})))
    : suite === "quality"
      ? engines.flatMap(engine => [
          {task:"world-detail",args:[engine]},
          {task:"quality",args:[engine],cpu:"0"},
          {task:"quality",args:[engine],cpu:"1"},
        ])
      : standard.map(task => ({task,args:engines}));
  for (const {task,args,cpu} of jobs) {
    const started = Date.now();
    console.log("Running", task, ...args, cpu === "1" ? "software" : "");
    const p = spawnSync(process.execPath, [task + ".mjs", ...args], {
      cwd, env: cpu ? {...env, CPU: cpu} : env, stdio: "inherit",
    });
    appendFileSync(join(results,suite+".jsonl"),JSON.stringify({
      suite,task,engines:args,software:cpu,revision:env.GITHUB_SHA,
      host:process.platform+"-"+process.arch,ms:Date.now()-started,
      status:p.status,signal:p.signal,error:p.error?.message,
    })+"\n");
    if (p.error) throw p.error;
    if (p.status !== 0) process.exitCode = 1;
  }
} finally {
  cpSync(results, join(source, "test-results"), { recursive: true });
  rmSync(root, { recursive: true, force: true });
}
