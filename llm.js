// Funkcja Vercel: /api/llm
import { handle } from "../lib/api.js";
export const config = { maxDuration: 300 };
export default async function (req, res) { const out = await handle("llm", req.method, req.body || {}, req.headers); res.status(out.status).setHeader("cache-control", "no-store").json(out.json); }
