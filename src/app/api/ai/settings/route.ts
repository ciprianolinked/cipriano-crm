import { NextResponse } from "next/server";
import { forgetGeminiKey, getGeminiStatus, saveGeminiConfiguration, validateGeminiKey } from "@/lib/ai-configuration";
import { GeminiEncryptionError } from "@/lib/gemini-crypto";
import { validGeminiModels } from "@/lib/gemini-models";
import { guardAiSettings } from "@/lib/ai-settings-security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

export async function GET() {
  try { return json({ status: await getGeminiStatus() }); }
  catch { return json({ error: "Não foi possível carregar a configuração de IA." }, 503); }
}

export async function PATCH(request: Request) {
  const blocked = guardAiSettings(request);
  if (blocked) return json({ error: blocked }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > 8192) return json({ error: "Configuração muito grande." }, 413);
  const body = await request.json().catch(() => null) as { apiKey?: unknown; models?: unknown; enabled?: unknown; acknowledge?: unknown } | null;
  if (!body || typeof body !== "object") return json({ error: "Informe a configuração de IA." }, 400);
  try {
    let apiKey: string | undefined;
    if (body.apiKey !== undefined && body.apiKey !== "") apiKey = validateGeminiKey(body.apiKey);
    let enabled: boolean | undefined;
    if (body.enabled !== undefined) {
      if (typeof body.enabled !== "boolean") return json({ error: "Estado do Gemini inválido." }, 400);
      enabled = body.enabled;
      if (enabled && body.acknowledge !== true) return json({ error: "Confirme o aviso de privacidade e custos antes de ativar o Gemini." }, 400);
    }
    let models;
    if (body.models !== undefined) {
      models = validGeminiModels(body.models);
      if (!Array.isArray(body.models) || !models.length || models.length !== body.models.length) return json({ error: "Escolha ao menos um modelo válido, sem duplicações." }, 400);
    }
    await saveGeminiConfiguration({ apiKey, enabled, models });
    return json({ status: await getGeminiStatus(), message: "Configuração Gemini salva. A chave não será exibida novamente." });
  } catch (error) {
    if (error instanceof GeminiEncryptionError) return json({ error: error.message }, 503);
    if (error instanceof Error && /chave Gemini válida/.test(error.message)) return json({ error: error.message }, 400);
    console.error("[ai/settings] Não foi possível salvar a configuração.");
    return json({ error: "Não foi possível salvar a configuração. Confira a conexão com o banco." }, 503);
  }
}

export async function DELETE(request: Request) {
  const blocked = guardAiSettings(request);
  if (blocked) return json({ error: blocked }, 403);
  try {
    await forgetGeminiKey();
    return json({ status: await getGeminiStatus(), message: "Chave salva removida. Se houver GEMINI_API_KEY no ambiente, ela continuará disponível." });
  } catch {
    console.error("[ai/settings] Não foi possível remover a chave.");
    return json({ error: "Não foi possível remover a chave salva." }, 503);
  }
}
