// PROJEKTY K F – serwer w jednym pliku (Node.js 20+, bez zależności). Start: npm start
import http from "node:http"; import { readFile } from "node:fs/promises"; import { join, extname, normalize } from "node:path"; 
const PORT = +process.env.PORT || 3000, ROOT = new URL("./", import.meta.url).pathname;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const env = k => process.env[k] || "";
const CFG = () => ({
  anthropicKey: env("ANTHROPIC_API_KEY"), anthropicBase: env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com",
  modelDefault: env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", modelComplex: env("ANTHROPIC_MODEL_COMPLEX") || "claude-opus-5-5",
  provider: (env("IMAGE_PROVIDER") || "openai").toLowerCase(),
  openaiKey: env("OPENAI_API_KEY"), openaiBase: env("OPENAI_BASE_URL") || "https://api.openai.com",
  openaiModel: env("OPENAI_IMAGE_MODEL") || "gpt-image-2", openaiQuality: env("OPENAI_IMAGE_QUALITY") || "high",
  geminiKey: env("GEMINI_API_KEY"), geminiBase: env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com",
  geminiModel: env("GEMINI_IMAGE_MODEL") || "gemini-3.1-flash-image",
  password: env("APP_PASSWORD"), dailyImages: +env("DAILY_IMAGE_LIMIT") || 60, dailyText: +env("DAILY_TEXT_LIMIT") || 300,
});
const counters = { day: "", images: 0, text: 0 };
function bump(kind, limit) { const d = new Date().toISOString().slice(0, 10); if (counters.day !== d) { counters.day = d; counters.images = 0; counters.text = 0; } if (counters[kind] >= limit) return false; counters[kind]++; return true; }
const err = (status, code, message) => { if (status >= 500 || status === 429) console.error(`[API] ${status} ${code}: ${message}`); return { status, json: { error: { code, message } } }; };
const b64 = s => String(s || "").replace(/^data:[^,]+,/, "");

async function handle(name, method, body, headers) {
  const c = CFG();
  if (name === "health" && body && body.__test) {
    if (c.password && body.__pass !== c.password) return err(401, "auth", "Dodaj do adresu &pass=TWOJE_HASLO");
    const out = { anthropic: {}, image: {} };
    for (const m of [c.modelDefault, c.modelComplex]) {
      if (!c.anthropicKey) { out.anthropic[m] = "BRAK ANTHROPIC_API_KEY"; continue; }
      try { const r = await fetch(c.anthropicBase + "/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": c.anthropicKey, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model: m, max_tokens: 5, messages: [{ role: "user", content: "ok" }] }) });
        const j = await r.json().catch(() => ({})); out.anthropic[m] = r.ok ? "OK" : `BŁĄD ${r.status}: ${(j.error && j.error.message) || ""}`; } catch (e) { out.anthropic[m] = "BŁĄD połączenia: " + e.message; }
    }
    if (c.provider === "gemini") { if (!c.geminiKey) out.image[c.geminiModel] = "BRAK GEMINI_API_KEY"; else try { const r = await fetch(`${c.geminiBase}/v1beta/models/${encodeURIComponent(c.geminiModel)}`, { headers: { "x-goog-api-key": c.geminiKey } }); const j = await r.json().catch(() => ({})); out.image[c.geminiModel] = r.ok ? "OK" : `BŁĄD ${r.status}: ${(j.error && j.error.message) || ""}`; } catch (e) { out.image[c.geminiModel] = "BŁĄD połączenia: " + e.message; } }
    else { if (!c.openaiKey) out.image[c.openaiModel] = "BRAK OPENAI_API_KEY"; else try { const r = await fetch(`${c.openaiBase}/v1/models/${encodeURIComponent(c.openaiModel)}`, { headers: { authorization: "Bearer " + c.openaiKey } }); const j = await r.json().catch(() => ({})); out.image[c.openaiModel] = r.ok ? "OK" : `BŁĄD ${r.status}: ${(j.error && j.error.message) || ""}`; } catch (e) { out.image[c.openaiModel] = "BŁĄD połączenia: " + e.message; } }
    return { status: 200, json: out };
  }
  if (name === "health") return { status: 200, json: { ok: true, text: !!c.anthropicKey, image: c.provider === "gemini" ? !!c.geminiKey : !!c.openaiKey, provider: c.provider, auth: !!c.password, limits: { images: c.dailyImages } } };
  if (method !== "POST") return err(405, "method", "Użyj POST");
  if (c.password && headers["x-app-password"] !== c.password) return err(401, "auth", "Błędne hasło aplikacji");
  try {
    if (name === "llm") {
      if (!c.anthropicKey) return err(501, "no_key", "Brak ANTHROPIC_API_KEY na serwerze");
      if (!bump("text", c.dailyText)) return err(429, "rate_limited", "Dzienny limit zapytań tekstowych wyczerpany");
      const content = [...(body.images || []).slice(0, 5).map(d => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64(d) } })), { type: "text", text: String(body.prompt || "").slice(0, 200000) }];
      const r = await fetch(c.anthropicBase + "/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": c.anthropicKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: body.tier === "complex" ? c.modelComplex : c.modelDefault, max_tokens: 8000, messages: [{ role: "user", content }] }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) return err(r.status === 429 ? 429 : 502, "upstream_error", (j.error && j.error.message) || "Błąd Claude API " + r.status);
      return { status: 200, json: { text: (j.content || []).filter(x => x.type === "text").map(x => x.text).join("") } };
    }
    if (name === "image") {
      if (!bump("images", c.dailyImages)) return err(429, "rate_limited", "Dzienny limit obrazów wyczerpany (DAILY_IMAGE_LIMIT)");
      const prompt = String(body.prompt || "").slice(0, 30000), img = b64(body.image); if (!img) return err(400, "bad_request", "Brak zdjęcia");
      if (c.provider === "gemini") {
        if (!c.geminiKey) return err(501, "no_key", "Brak GEMINI_API_KEY na serwerze");
        const r = await fetch(`${c.geminiBase}/v1beta/models/${encodeURIComponent(c.geminiModel)}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": c.geminiKey },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ inline_data: { mime_type: "image/jpeg", data: img } }, { text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"] } }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) return err(502, "upstream_error", (j.error && j.error.message) || "Błąd Gemini " + r.status);
        const part = ((((j.candidates || [])[0] || {}).content || {}).parts || []).find(p => p.inlineData || p.inline_data);
        if (!part) return err(502, "no_image", "Gemini nie zwróciło obrazu (możliwa odmowa)");
        const d = part.inlineData || part.inline_data; return { status: 200, json: { image: d.data, mime: d.mimeType || d.mime_type || "image/png" } };
      }
      if (!c.openaiKey) return err(501, "no_key", "Brak OPENAI_API_KEY na serwerze");
      const fd = new FormData(); fd.append("model", c.openaiModel); fd.append("prompt", prompt); fd.append("n", "1");
      fd.append("size", String(body.size || "auto")); fd.append("quality", c.openaiQuality);
      fd.append("image", new Blob([Buffer.from(img, "base64")], { type: "image/jpeg" }), "photo.jpg");
      const r = await fetch(c.openaiBase + "/v1/images/edits", { method: "POST", headers: { authorization: "Bearer " + c.openaiKey }, body: fd });
      const j = await r.json().catch(() => ({})); if (!r.ok) return err(r.status === 429 ? 429 : 502, "upstream_error", (j.error && j.error.message) || "Błąd OpenAI " + r.status);
      const d = (j.data || [])[0]; if (!d || !d.b64_json) return err(502, "no_image", "OpenAI nie zwróciło obrazu");
      return { status: 200, json: { image: d.b64_json, mime: "image/" + (j.output_format || "png") } };
    }
    return err(404, "not_found", "Nieznany endpoint");
  } catch (e) { return err(500, "server_error", String(e && e.message || e)); }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    let raw = ""; if (req.method === "POST") { for await (const ch of req) { raw += ch; if (raw.length > 25e6) { res.writeHead(413).end(); return; } } }
    let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { }
    if (url.searchParams.get("test")) body = { __test: true, __pass: url.searchParams.get("pass") || "" };
    const out = await handle(url.pathname.slice(5), req.method, body, req.headers);
    res.writeHead(out.status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(out.json)); return;
  }
  const p = "/index.html"; // jedyny plik strony – pliki serwera nie są udostępniane
  try { const f = await readFile(join(ROOT, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(f); }
  catch { res.writeHead(404).end("Nie znaleziono"); }
}).listen(PORT, () => console.log("PROJEKTY K F na http://localhost:" + PORT));
