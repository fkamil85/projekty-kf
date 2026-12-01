// Serwer bez zależności: node server.js  (Render, Railway, VPS…)
import http from "node:http"; import { readFile } from "node:fs/promises"; import { join, extname, normalize } from "node:path"; import { handle } from "./lib/api.js";
const PORT = +process.env.PORT || 3000, ROOT = new URL("./public/", import.meta.url).pathname;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    let raw = ""; if (req.method === "POST") { for await (const ch of req) { raw += ch; if (raw.length > 25e6) { res.writeHead(413).end(); return; } } }
    let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { }
    const out = await handle(url.pathname.slice(5), req.method, body, req.headers);
    res.writeHead(out.status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(out.json)); return;
  }
  const p = normalize(url.pathname === "/" ? "/index.html" : url.pathname).replace(/^(\.\.[/\\])+/, "");
  try { const f = await readFile(join(ROOT, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(f); }
  catch { res.writeHead(404).end("Nie znaleziono"); }
}).listen(PORT, () => console.log("PROJEKTY K F na http://localhost:" + PORT));
