// Serve this folder over HTTP for local use: node scripts/serve.mjs [port]
// ES modules do not load from file://. Every file gets Access-Control-Allow-Origin: *,
// as on GitHub Pages, so another local agent site can read the agent files.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.argv[2]) || 8080;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Answer one request with a file from this folder, or 404.
 *
 * :param request: The incoming request.
 * :param response: The response to write.
 */
async function serve(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  let file = path.join(ROOT, pathname);
  // Refuse anything that resolves outside this folder.
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) {
      file = path.join(file, "index.html");
    }
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
    response.end(body);
  } catch (error) {
    response.writeHead(404).end("Not found");
  }
}

createServer(serve).listen(PORT, "127.0.0.1", () => {
  console.log(`Section Six is at http://127.0.0.1:${PORT}/`);
});
