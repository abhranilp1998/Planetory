// Compare decompressed GET responses with the checkout, including revisions
// from both HTML import maps and explicit module URLs. No cache-busting query.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const base = new URL("https://abhranilp1998.github.io/Planetory/");
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && !file.name.startsWith("."))
  .map((file) => join(file.parentPath, file.name).slice(root.length).replaceAll("\\", "/"))
  .sort();
const requests = new Map([["", "index.html"]]);
for (const path of files) {
  if (!process.argv.includes("--code") || !path.includes("/")) requests.set(path, path);
  if (path.includes("/") || !/\.(html|js)$/.test(path)) continue;
  const source = readFileSync(join(root, path), "utf8");
  for (const [_, name, query] of source.matchAll(/["']\.\/([\w-]+\.(?:js|css))(\?v=[\w.-]+)["']/g))
    requests.set(name + query, name);
}
let failures = 0, checked = 0, size = 0;
async function verify(url, path) {
  const file = readFileSync(join(root, path));
  let reason;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(new URL(url, base), {
        redirect: "error", signal: AbortSignal.timeout(20000),
      });
      const content = Buffer.from(await response.arrayBuffer());
      if (response.ok && content.equals(file)) {
        checked++;
        size += file.length;
        return;
      }
      reason = response.ok ? "different bytes" : "HTTP " + response.status;
    } catch (e) {
      reason = e.cause?.code || e.message;
    }
    if (!attempt) await wait(1500);
  }
  console.error(url || "/", reason);
  failures++;
}
const pending = requests.entries();
async function worker() {
  for (const [url, path] of pending) await verify(url, path);
}
await Promise.all(Array.from({ length: 5 }, worker));
console.log({ files: files.length, requests: requests.size, checked, size, failures });
if (failures) process.exitCode = 1;
