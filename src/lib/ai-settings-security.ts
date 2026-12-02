import { timingSafeEqual } from "node:crypto";

const attempts = new Map<string, { count: number; since: number }>();

/** Same-origin check plus an optional admin token and a small per-process test limiter. */
export function guardAiSettings(request: Request, rateLimit = false): string | null {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const source = new URL(origin);
      const internal = new URL(request.url);
      // Next.js behind Vercel may expose an internal hostname in request.url.
      // Compare against the externally forwarded host/protocol as well as request.url.
      const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
      const protocol = (request.headers.get("x-forwarded-proto") ?? internal.protocol.replace(":", "")).split(",")[0].trim();
      const forwardedOrigin = host && /^(https?)$/.test(protocol) ? `${protocol}://${host}` : "";
      if (source.origin !== internal.origin && source.origin !== forwardedOrigin) return "Origem da solicitação não permitida.";
    } catch { return "Origem da solicitação inválida."; }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") return "Origem da solicitação não permitida.";
  const expected = process.env.AI_SETTINGS_TOKEN?.trim();
  if (expected) {
    const provided = request.headers.get("x-ai-admin-token") ?? "";
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return "Senha administrativa da IA inválida ou não informada.";
  }
  if (rateLimit) {
    const client = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
    const now = Date.now();
    const current = attempts.get(client);
    const entry = !current || now - current.since > 60000 ? { count: 0, since: now } : current;
    entry.count++;
    attempts.set(client, entry);
    if (attempts.size > 500) for (const [key, value] of attempts) { if (now - value.since > 60000) attempts.delete(key); }
    if (entry.count > 8) return "Muitos testes de conexão. Aguarde um minuto antes de tentar novamente.";
  }
  return null;
}
