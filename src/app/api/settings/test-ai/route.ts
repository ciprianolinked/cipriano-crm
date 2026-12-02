import { NextResponse } from "next/server";
import { testAiConnection, type AiProviderId } from "@/lib/ai-providers";
import { getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    provider?: string;
    model?: string;
    apiKey?: string;
    baseUrl?: string;
    /** Quando true, testa a chave salva no servidor em vez de uma nova digitada. */
    useSaved?: boolean;
  };

  const provider = body.provider === "openai" ? "openai" : "gemini";
  const model = String(body.model ?? "").trim() || (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");
  let key = String(body.apiKey ?? "").trim();
  let baseUrl = String(body.baseUrl ?? "").trim() || undefined;

  if (body.useSaved) {
    const settings = await getSettings();
    if (provider === "gemini") {
      key = settings.geminiApiKey?.trim() ?? "";
    } else {
      key = settings.openaiApiKey?.trim() ?? "";
      baseUrl = settings.openaiBaseUrl?.trim() || undefined;
    }
  }

  if (!key) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Informe a chave da API (Google AI Studio / Gemini API ou OpenAI) para testar a conexão.",
      },
      { status: 400 },
    );
  }

  const result = await testAiConnection(provider as AiProviderId, model, key, baseUrl);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
