
/**
 * Multi-provider AI abstraction with automatic model rotation.
 *
 * Primary provider: Google AI Studio / Gemini API (formerly "Google AI Studio API key").
 * Secondary provider: any OpenAI-compatible endpoint (optional extra key).
 *
 * When one model is busy / rate-limited / rejected, the next one in the chain is tried
 * automatically before giving up — so a burst of demand on a single free model does not
 * freeze the assistant.
 */

export type AiProviderId = "gemini" | "openai";

export type AiModelDefinition = {
  provider: AiProviderId;
  model: string;
  /** Short label shown in the settings UI. */
  label: string;
  /** Purpose note (why this model is recommended for technical documents). */
  note: string;
};

/**
 * Free, fast and strong models available to technical-document writing in Portuguese
 * on Google AI Studio (free tier) and OpenAI (optional).
 */
export const RECOMMENDED_GEMINI_MODELS: AiModelDefinition[] = [
  {
    provider: "gemini",
    model: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash (grátis)",
    note: "Equilíbrio ideal: muito rápido, ótimo em português técnico e JSON estruturado. Único modelo que já suporta raciocínio internalizado curto.",
  },
  {
    provider: "gemini",
    model: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro (grátis)",
    note: "Mais forte para redação contratual e notas técnicas longas, porém mais lento em picos de demanda.",
  },
  {
    provider: "gemini",
    model: "gemini-2.0-flash",
    label: "Gemini 2.0 Flash (grátis)",
    note: "Alternativa rápida quando o 2.5 está com fila cheia; estável e leve.",
  },
  {
    provider: "gemini",
    model: "gemini-1.5-flash",
    label: "Gemini 1.5 Flash (grátis)",
    note: "Modelo legado de respaldo em caso de instabilidade nos modelos mais novos.",
  },
  {
    provider: "gemini",
    model: "gemini-2.5-flash-lite",
    label: "Gemini 2.5 Flash-Lite (grátis)",
    note: "Mais rápido possível; ideal para preenchimento curto de catálogo e tarefas simples.",
  },
];

export type AiModelRotation = {
  /** Models configured in the fallback chain, in priority order. */
  models: AiModelDefinition[];
  /** Google AI Studio / Gemini API key. */
  geminiKey?: string | null;
  /** Optional OpenAI-compatible key used as a last-resort fallback. */
  openaiKey?: string | null;
  /** Optional OpenAI-compatible base URL (for proxies/gateways). */
  openaiBaseUrl?: string | null;
  /** OpenAI model used when Gemini chain fails. */
  openaiModel?: string | null;
};

const GEMINI_ENDPOINT = (model: string, apiKey: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

const GEMINI_TIMEOUT_MS = 45_000;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  model: string,
  apiKey: string,
  input: { system: string; prompt: string; jsonMode?: boolean },
): Promise<string | null> {
  const res = await fetchWithTimeout(
    GEMINI_ENDPOINT(model, apiKey),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: input.system }] },
        contents: [{ role: "user", parts: [{ text: input.prompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
          ...(input.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
    GEMINI_TIMEOUT_MS,
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  return text && text.length > 20 ? text : null;
}

async function callOpenAI(
  baseUrl: string,
  apiKey: string,
  model: string,
  input: { system: string; prompt: string; jsonMode?: boolean },
): Promise<string | null> {
  const res = await fetchWithTimeout(
    `${baseUrl.replace(/\/+$/, "")}/chat/completions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        max_tokens: 2048,
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
        ...(input.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    },
    GEMINI_TIMEOUT_MS,
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content?.trim();
  return text && text.length > 20 ? text : null;
}

/** In-memory preference: which model worked most recently (fastest path for repeated calls). */
const lastGoodModel: { value: string | null } = { value: null };

export type AiCallResult = {
  text: string | null;
  modelUsed: string | null;
  providerUsed: AiProviderId | null;
  attempts: string[];
  error?: string;
};

export async function callAiWithRotation(
  rotation: AiModelRotation,
  input: { system: string; prompt: string; jsonMode?: boolean },
): Promise<AiCallResult> {
  const attempts: string[] = [];
  const ordered: AiModelDefinition[] = [];
  if (lastGoodModel.value) {
    const preferred = rotation.models.find((m) => m.model === lastGoodModel.value);
    if (preferred) ordered.push(preferred);
  }
  for (const model of rotation.models) {
    if (!ordered.some((m) => m.model === model.model)) ordered.push(model);
  }

  for (const entry of ordered) {
    attempts.push(entry.model);
    if (entry.provider === "gemini") {
      const key = rotation.geminiKey;
      if (!key) continue;
      const text = await callGemini(entry.model, key, input);
      if (text) {
        lastGoodModel.value = entry.model;
        return { text, modelUsed: entry.model, providerUsed: "gemini", attempts };
      }
    }
    if (entry.provider === "openai" && rotation.openaiKey) {
      const text = await callOpenAI(
        rotation.openaiBaseUrl ?? "https://api.openai.com/v1",
        rotation.openaiKey,
        entry.model,
        input,
      );
      if (text) {
        lastGoodModel.value = entry.model;
        return { text, modelUsed: entry.model, providerUsed: "openai", attempts };
      }
    }
  }

  return {
    text: null,
    modelUsed: null,
    providerUsed: null,
    attempts,
    error: "Nenhum modelo da cadeia de fallback respondeu. Tente novamente em alguns instantes.",
  };
}

/** Tests one concrete model/key pair and returns the raw answer (first 80 chars) for the settings UI. */
export async function testAiConnection(
  provider: AiProviderId,
  model: string,
  apiKey: string,
  baseUrl?: string,
): Promise<{ ok: boolean; answer?: string; error?: string }> {
  const probe = {
    system: "Responda em português curto e objetivo.",
    prompt: "Responda apenas: IA conectada.",
    jsonMode: false,
  };
  try {
    const text =
      provider === "gemini"
        ? await callGemini(model, apiKey, probe)
        : await callOpenAI(baseUrl ?? "https://api.openai.com/v1", apiKey, model, probe);
    if (text) return { ok: true, answer: text.slice(0, 80) };
    return { ok: false, error: "O modelo não devolveu conteúdo válido. Confira a chave e o nome do modelo." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Falha na conexão com a IA." };
  }
}
