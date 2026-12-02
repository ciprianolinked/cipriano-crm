import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export interface AiCompletionResult {
  text: string;
  provider: "gemini" | "openai" | "local";
  model: string;
}

export async function runAiJsonPrompt(
  systemPrompt: string,
  userPrompt: string
): Promise<AiCompletionResult | null> {
  await ensureSeeded();
  const [cfg] = await db.select().from(settings).where(eq(settings.id, "default")).limit(1);

  const geminiKey = cfg?.geminiApiKey || process.env.GEMINI_API_KEY || null;
  const geminiModels =
    Array.isArray(cfg?.geminiModels) && cfg.geminiModels.length > 0
      ? cfg.geminiModels
      : [
          "gemini-2.5-flash",
          "gemini-2.5-pro",
          "gemini-2.0-flash",
          "gemini-2.5-flash-lite",
          "gemini-1.5-flash",
        ];

  if (geminiKey) {
    for (const model of geminiModels) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(25000),
          }
        );

        if (!res.ok) continue;
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string" && text.trim()) {
          return { text, provider: "gemini", model };
        }
      } catch {
        continue;
      }
    }
  }

  const openaiKey = cfg?.openaiApiKey || process.env.OPENAI_API_KEY || null;
  if (openaiKey) {
    const baseUrl = (cfg?.openaiBaseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
    const model = cfg?.openaiModel || "gpt-4o-mini";
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          return { text, provider: "openai", model };
        }
      }
    } catch {
      // fall through to local deterministic engine
    }
  }

  return null;
}
