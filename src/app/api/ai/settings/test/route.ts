import { NextResponse } from "next/server";
import { getGeminiRuntime, markGeminiTest, validateGeminiKey } from "@/lib/ai-configuration";
import { generateWithGemini, GeminiError } from "@/lib/gemini-client";
import { DEFAULT_GEMINI_MODELS, validGeminiModels } from "@/lib/gemini-models";
import { guardAiSettings } from "@/lib/ai-settings-security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

export async function POST(request: Request) {
  const blocked = guardAiSettings(request, true);
  if (blocked) return json({ error: blocked }, blocked.startsWith("Muitos") ? 429 : 403);
  if (Number(request.headers.get("content-length") ?? 0) > 8192) return json({ error: "Solicitação muito grande." }, 413);
  const body = await request.json().catch(() => ({})) as { apiKey?: unknown; models?: unknown };
  try {
    const inputKey = typeof body.apiKey === "string" && body.apiKey.trim() ? validateGeminiKey(body.apiKey) : null;
    const saved = inputKey ? null : await getGeminiRuntime({ ignoreEnabled: true });
    const key = inputKey ?? saved?.key;
    if (!key) return json({ error: "Cole uma chave Gemini para testar ou salve uma chave primeiro.", code: "not_configured" }, 400);
    const models = body.models === undefined ? (saved?.models ?? DEFAULT_GEMINI_MODELS) : validGeminiModels(body.models);
    if (!models.length || (Array.isArray(body.models) && models.length !== body.models.length)) return json({ error: "Selecione pelo menos um modelo válido." }, 400);
    const result = await generateWithGemini({
      apiKey: key, models,
      system: "Você está verificando uma conexão de API. Responda apenas: Conexão estabelecida.",
      prompt: "Teste simples, sem dados de clientes.",
    });
    if (!inputKey && saved?.source === "saved") await markGeminiTest(result.model);
    return json({ ok: true, model: result.model, attempts: result.attempts, testedSavedKey: !inputKey, message: `Conexão com ${result.model} realizada com sucesso.${result.attempts.length > 1 ? " Modelos anteriores foram pulados por indisponibilidade ou limite." : ""}${inputKey ? " A chave testada ainda não foi salva." : ""}` });
  } catch (error) {
    if (error instanceof GeminiError) return json({ error: error.message, code: error.code, attempts: error.attempts }, error.code === "invalid_key" ? 401 : 503);
    if (error instanceof Error && /chave Gemini válida/.test(error.message)) return json({ error: error.message }, 400);
    console.error("[ai/test] Falha no teste de conexão Gemini.");
    return json({ error: "Não foi possível testar a conexão Gemini. A chave não foi alterada." }, 503);
  }
}
