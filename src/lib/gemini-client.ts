import { DEFAULT_GEMINI_MODELS, validGeminiModels, type GeminiModelId } from "@/lib/gemini-models";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const ATTEMPT_TIMEOUT_MS = 10500;

export type GeminiFailureCode = "not_configured" | "invalid_key" | "quota" | "unavailable" | "model_unavailable" | "timeout" | "blocked" | "invalid_response" | "request_invalid" | "storage_error";
export class GeminiError extends Error {
  constructor(public readonly code: GeminiFailureCode, message: string, public readonly attempts: string[] = []) {
    super(message);
    this.name = "GeminiError";
  }
}

export type GeminiResult = { text: string; model: GeminiModelId; attempts: GeminiModelId[] };
type ResponsePayload = {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  promptFeedback?: { blockReason?: string };
  error?: { status?: string; message?: string; details?: { reason?: string }[] };
};

/**
 * Official Gemini GenerateContent REST API. A bounded 10.5s per model and at most four models
 * keeps a high-demand request below serverless timeouts. Never sends the key in the URL.
 */
export async function generateWithGemini(input: {
  apiKey: string;
  models?: readonly string[];
  system: string;
  prompt: string;
  json?: boolean;
  jsonSchema?: Record<string, unknown>;
  maxOutputTokens?: number;
  fetcher?: typeof fetch;
}): Promise<GeminiResult> {
  if (!input.apiKey.trim()) throw new GeminiError("not_configured", "Configure a chave Gemini em Identidade antes de usar a IA.");
  const models = input.models === undefined ? [...DEFAULT_GEMINI_MODELS] : validGeminiModels([...input.models]);
  if (!models.length) throw new GeminiError("model_unavailable", "Selecione pelo menos um modelo Gemini em Identidade.");
  const attempts: GeminiModelId[] = [];
  let lastCode: GeminiFailureCode = "unavailable";
  const fetcher = input.fetcher ?? fetch;
  for (const model of models) {
    attempts.push(model);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
    try {
      const generationConfig: Record<string, unknown> = {};
      if (input.maxOutputTokens) generationConfig.maxOutputTokens = input.maxOutputTokens;
      if (input.json) {
        generationConfig.responseMimeType = "application/json";
        if (input.jsonSchema) generationConfig.responseJsonSchema = input.jsonSchema;
      }
      const response = await fetcher(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.system }] },
          contents: [{ role: "user", parts: [{ text: input.prompt }] }],
          ...(Object.keys(generationConfig).length ? { generationConfig } : {}),
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null) as ResponsePayload | null;
      if (!response.ok) {
        const detail = `${payload?.error?.status ?? ""} ${payload?.error?.message ?? ""} ${(payload?.error?.details ?? []).map((d) => d.reason ?? "").join(" ")}`;
        if (response.status === 401 || /API_KEY_INVALID|API key not valid|API key expired/i.test(detail)) {
          throw new GeminiError("invalid_key", "O Google recusou a chave Gemini. Confira a chave e a API no Google AI Studio.", attempts);
        }
        if (response.status === 429) { lastCode = "quota"; continue; }
        // Some Google projects do not have access to every model; try the next selected model.
        if (response.status === 403 || response.status === 404) { lastCode = "model_unavailable"; continue; }
        if (response.status >= 500 || response.status === 408) { lastCode = "unavailable"; continue; }
        throw new GeminiError("request_invalid", "O Google não aceitou a solicitação. Confira se o modelo está disponível para o projeto.", attempts);
      }
      const candidate = payload?.candidates?.[0];
      if (payload?.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT") {
        throw new GeminiError("blocked", "O Gemini não pôde processar este conteúdo. Revise o texto e tente novamente.", attempts);
      }
      const text = candidate?.content?.parts?.filter((part) => !part.thought && typeof part.text === "string").map((part) => part.text).join("\n").trim() ?? "";
      if (!text || (candidate?.finishReason && candidate.finishReason !== "STOP")) { lastCode = "invalid_response"; continue; }
      if (input.json) {
        try { JSON.parse(text); } catch { lastCode = "invalid_response"; continue; }
      }
      return { text, model, attempts };
    } catch (error) {
      if (error instanceof GeminiError) throw error;
      lastCode = controller.signal.aborted ? "timeout" : "unavailable";
    } finally {
      clearTimeout(timer);
    }
  }
  const message = lastCode === "quota"
    ? "Os modelos selecionados atingiram limite ou cota. Aguarde e confira os limites do projeto no Google AI Studio."
    : lastCode === "model_unavailable"
      ? "Os modelos selecionados não estão disponíveis para este projeto. Experimente outro modelo nas configurações."
      : lastCode === "timeout"
        ? "Os modelos Gemini demoraram além do limite. Tente novamente mais tarde."
        : lastCode === "invalid_response"
          ? "Os modelos Gemini não retornaram uma resposta completa. Seus dados foram preservados; tente novamente."
          : "Os modelos Gemini selecionados estão indisponíveis ou com alta demanda. Tente novamente em instantes.";
  throw new GeminiError(lastCode, message, attempts);
}
