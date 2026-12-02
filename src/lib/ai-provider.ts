import { getGeminiRuntime } from "@/lib/ai-configuration";
import { generateWithGemini, GeminiError } from "@/lib/gemini-client";

export type AiResult = { text: string; provider: "gemini" | "openai"; model: string; attempts: string[] };

/** Provider routing stays entirely on the server; credentials never go to the browser. */
export async function generateAiText(input: { system: string; prompt: string; json?: boolean; jsonSchema?: Record<string, unknown>; maxOutputTokens?: number }): Promise<AiResult> {
  const gemini = await getGeminiRuntime();
  if (gemini) {
    const result = await generateWithGemini({ apiKey: gemini.key, models: gemini.models, ...input });
    return { ...result, provider: "gemini" };
  }
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new GeminiError("not_configured", "Configure uma chave Gemini em Identidade > Inteligência artificial.");
  const base = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        ...(input.json ? { response_format: { type: "json_object" } } : {}),
        messages: [{ role: "system", content: input.system }, { role: "user", content: input.prompt }],
      }),
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });
    const data = await response.json().catch(() => null) as { choices?: { message?: { content?: string; refusal?: string }; finish_reason?: string }[] } | null;
    if (!response.ok) throw new GeminiError("unavailable", "Não foi possível obter resposta do provedor de IA configurado.");
    const choice = data?.choices?.[0];
    if (choice?.message?.refusal) throw new GeminiError("blocked", "O provedor não pôde processar este conteúdo.");
    const text = choice?.message?.content?.trim() ?? "";
    if (!text || (choice?.finish_reason && choice.finish_reason !== "stop")) throw new GeminiError("invalid_response", "A IA devolveu uma resposta incompleta.");
    if (input.json) { try { JSON.parse(text); } catch { throw new GeminiError("invalid_response", "A IA retornou um formato inválido."); } }
    return { text, provider: "openai", model, attempts: [model] };
  } catch (error) {
    if (error instanceof GeminiError) throw error;
    throw new GeminiError("unavailable", "Não foi possível conectar ao provedor de IA configurado.");
  }
}
