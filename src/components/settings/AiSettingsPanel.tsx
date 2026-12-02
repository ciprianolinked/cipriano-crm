"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, Sparkles, XCircle } from "lucide-react";
import { broadcastSync } from "@/lib/realtime-sync";
import { RECOMMENDED_GEMINI_MODELS } from "@/lib/ai-providers";

export type AiSettingsValues = {
  geminiApiKey: string;
  geminiModels: string[];
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
};

const PRESETS: { label: string; models: string[]; hint: string }[] = [
  {
    label: "Recomendado (equilibrado)",
    models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-1.5-flash"],
    hint: "2.5 Flash primeiro (rápido e forte em português técnico), com 2.5 Pro para textos longos e 2.0 Flash / 1.5 Flash como reserva quando houver fila.",
  },
  {
    label: "Rápido (fila curta)",
    models: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"],
    hint: "Só modelos flash — prioriza velocidade em alta demanda.",
  },
  {
    label: "Redação contratual (profundidade)",
    models: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"],
    hint: "2.5 Pro primeiro para contratos e memoriais; flash como reserva.",
  },
  {
    label: "Máxima disponibilidade (pico de demanda)",
    models: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-1.5-flash", "gemini-2.5-pro"],
    hint: "Cinco modelos na cadeia de fallback para não travar a IA.",
  },
];

export function AiSettingsPanel({ initial }: { initial: AiSettingsValues }) {
  const [geminiKey, setGeminiKey] = useState(initial.geminiApiKey);
  const [models, setModels] = useState<string[]>(initial.geminiModels);
  const [openaiKey, setOpenaiKey] = useState(initial.openaiApiKey);
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(initial.openaiBaseUrl);
  const [openaiModel, setOpenaiModel] = useState(initial.openaiModel);

  const [busy, setBusy] = useState<"save" | "test-gemini" | "test-openai" | null>(null);
  const [flash, setFlash] = useState("");
  const [testResult, setTestResult] = useState<{ provider: string; ok: boolean; message: string } | null>(null);

  function toggleModel(model: string) {
    setModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model],
    );
  }

  async function save() {
    setBusy("save");
    setFlash("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geminiApiKey: geminiKey.trim(),
          geminiModels: models.length ? models : ["gemini-2.5-flash"],
          openaiApiKey: openaiKey.trim(),
          openaiBaseUrl: openaiBaseUrl.trim(),
          openaiModel: openaiModel.trim(),
        }),
      });
      if (!res.ok) throw new Error("Falha ao salvar a configuração de IA.");
      setFlash("Configuração de IA salva. Ela será usada em propostas, catálogo, termos e contratos.");
      broadcastSync("settings");
    } catch (err) {
      setFlash(err instanceof Error ? err.message : "Erro inesperado ao salvar.");
    } finally {
      setBusy(null);
    }
  }

  async function test(provider: "gemini" | "openai", model: string) {
    setBusy(provider === "gemini" ? "test-gemini" : "test-openai");
    setTestResult(null);
    try {
      const res = await fetch("/api/settings/test-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model,
          apiKey: provider === "gemini" ? geminiKey.trim() : openaiKey.trim(),
          baseUrl: openaiBaseUrl.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok: boolean; answer?: string; error?: string };
      setTestResult({
        provider,
        ok: data.ok,
        message: data.ok
          ? `Conectado! Resposta de ${model}: ${data.answer ?? "ok"}`
          : (data.error ?? "Não foi possível conectar."),
      });
    } catch (err) {
      setTestResult({
        provider,
        ok: false,
        message: err instanceof Error ? err.message : "Falha na conexão.",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* Google AI Studio (Gemini API) */}
      <section className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/50 pb-3">
          <div>
            <div className="label-mono text-signal">Google AI Studio · Gemini API key</div>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-steel">
              Cole a chave criada em <b className="text-silver">Google AI Studio</b> (aqui chamada exatamente de{" "}
              <b className="text-silver">Gemini API key</b>). Ela fica apenas no servidor, nunca é enviada ao navegador.
            </p>
          </div>
          <span className="chip !border-signal/50 !text-signal">{geminiKey.trim() ? "Chave configurada" : "Sem chave"}</span>
        </div>

        <div className="mt-3 space-y-3">
          <Field label="Gemini API key">
            <input
              type="password"
              className="field font-mono"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
            />
          </Field>

          <div>
            <div className="label-mono mb-2">Modelos do Google AI Studio (cadeia de fallback automática)</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {RECOMMENDED_GEMINI_MODELS.map((m) => {
                const selected = models.includes(m.model);
                return (
                  <label
                    key={m.model}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                      selected ? "border-signal/55 bg-signal/[0.07]" : "border-line/60 bg-abyss2/30 hover:border-line"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-cyan-400"
                      checked={selected}
                      onChange={() => toggleModel(m.model)}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-white">{m.label}</div>
                      <div className="mt-1 font-mono text-[10px] text-signal">{m.model}</div>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-steel">{m.note}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <div className="label-mono mb-2">Perfis rápidos de prioridade de modelo</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="btn !border-line/60 text-[11px]"
                  title={preset.hint}
                  onClick={() => setModels(preset.models)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-steel">
              Se o primeiro modelo da fila estiver com alta demanda ou cota excedida, o próximo é usado automaticamente —
              a IA não trava.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line/40 pt-3">
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy === "save"}>
              {busy === "save" ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {busy === "save" ? "Salvando…" : "Salvar configuração de IA"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void test("gemini", models[0] || "gemini-2.5-flash")}
              disabled={busy !== null || !geminiKey.trim()}
            >
              {busy === "test-gemini" ? <LoaderCircle size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {busy === "test-gemini" ? "Testando…" : "Testar conexão Gemini"}
            </button>
          </div>
        </div>
      </section>

      {/* OpenAI opcional (fallback) */}
      <section className="card p-4">
        <div className="label-mono text-signal">Fallback opcional · OpenAI</div>
        <p className="mt-1 text-[11px] leading-relaxed text-steel">
          Opcional. Se você já tem uma chave de <b className="text-silver">OpenAI</b> (ou um relé compatível com a API
          OpenAI), use como última reserva caso toda a cadeia do Google AI Studio esteja indisponível.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Chave OpenAI (opcional)">
            <input
              type="password"
              className="field font-mono"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="sk-..."
              autoComplete="off"
            />
          </Field>
          <Field label="URL do relé OpenAI (opcional)">
            <input
              className="field"
              value={openaiBaseUrl}
              onChange={(e) => setOpenaiBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
            />
          </Field>
          <Field label="Modelo OpenAI (opcional)">
            <input
              className="field"
              value={openaiModel}
              onChange={(e) => setOpenaiModel(e.target.value)}
              placeholder="gpt-4o-mini"
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/40 pt-3">
          <button
            type="button"
            className="btn"
            onClick={() => void test("openai", openaiModel.trim() || "gpt-4o-mini")}
            disabled={busy !== null || !openaiKey.trim()}
          >
            {busy === "test-openai" ? <LoaderCircle size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            {busy === "test-openai" ? "Testando…" : "Testar conexão OpenAI"}
          </button>
        </div>
      </section>

      {flash ? (
        <div role="status" className="rounded-lg border border-armed/30 bg-armed/5 p-3 text-[11.5px] text-silver">
          {flash}
        </div>
      ) : null}

      {testResult ? (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border p-3 text-[11.5px] leading-relaxed ${
            testResult.ok
              ? "border-armed/30 bg-armed/5 text-silver"
              : "border-alarm/35 bg-alarm/5 text-alarm"
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-armed" />
          ) : (
            <XCircle size={15} className="mt-0.5 shrink-0" />
          )}
          <span>{testResult.message}</span>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label-mono mb-1 block">{label}</span>
      {children}
    </label>
  );
}
