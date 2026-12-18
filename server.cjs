// Local dev server: serves dist/ and runs the same room API as the Sites Worker (in memory).
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".txt": "text/plain", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp3": "audio/mpeg" };
let api;
const apiReady = import("./worker/api.js").then((m) => (api = { handle: m.handleApi, store: new m.MemStore() }));

async function serveApi(req, res) {
  await apiReady;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request("http://localhost" + req.url, { method: req.method, headers: { "content-type": req.headers["content-type"] || "application/json", "x-rally-token": req.headers["x-rally-token"] || "" }, body: ["GET", "HEAD", "OPTIONS"].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const response = await api.handle(request, api.store);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); } catch { res.writeHead(400); res.end(); return; }
  if (pathname.startsWith("/api/")) { serveApi(req, res).catch((e) => { res.writeHead(500); res.end(String(e)); }); return; }
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep) || !["GET", "HEAD"].includes(req.method)) { res.writeHead(404); res.end("Not found"); return; }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    if (req.method === "HEAD") res.end(); else fs.createReadStream(file).pipe(res);
  });
}).listen(Number(process.env.PORT || 8080), "0.0.0.0", () => console.log("Roll & Rally: http://localhost:" + (process.env.PORT || 8080)));
