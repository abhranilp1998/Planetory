import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname, sep } from "node:path";

const root = fileURLToPath(new URL("../../dist/", import.meta.url));
const mime = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
};
export async function serve({ cache = false, prefix = "" } = {}) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    try {
      if (path === prefix + "/test.html") {
        res.setHeader("Content-Type", "text/html");
        return res.end(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#070b13">',
        );
      }
      if (!path.startsWith(prefix + "/")) throw Error();
      const local = path.slice(prefix.length);
      const file = resolve(root, "." + (local === "/" ? "/index.html" : local));
      if (!file.startsWith(root) || file.includes(sep + ".")) throw Error();
      const data = await readFile(file);
      res.writeHead(200, {
        ...(cache ? { "cache-control": "public, max-age=600" } : {}),
        "content-type": mime[extname(file)] ?? "application/octet-stream",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((ok, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", ok),
  );
  return {
    url: "http://127.0.0.1:" + server.address().port + prefix,
    close: () => server.close(),
  };
}
