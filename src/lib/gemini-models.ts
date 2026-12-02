export const GEMINI_MODELS = [
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", description: "Mais completo para propostas, contratos e análises técnicas.", badge: "Melhor qualidade" },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", description: "Rápido para revisões de OS e preenchimento do catálogo.", badge: "Rápido" },
  { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash", description: "Alternativa equilibrada para redação e instruções.", badge: "Alternativa" },
  { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite", description: "Opção leve para tarefas curtas e contingência.", badge: "Leve" },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"];
export const DEFAULT_GEMINI_MODELS: GeminiModelId[] = [
  "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite",
];

export function validGeminiModels(value: unknown): GeminiModelId[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(GEMINI_MODELS.map((item) => item.id));
  const result = value.filter((item): item is GeminiModelId => typeof item === "string" && allowed.has(item));
  return [...new Set(result)].slice(0, GEMINI_MODELS.length);
}
