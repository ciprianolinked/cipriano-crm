"use client";

import React, { useEffect, useState } from "react";
import { Check, AlertTriangle, Sparkles, Trash2 } from "lucide-react";
import { GEMINI_MODELS_CATALOG } from "@/lib/format";

interface SettingsForm {
  companyName: string;
  legalName: string;
  tagline: string;
  director: string;
  role: string;
  crea: string;
  cnpj: string;
  phone: string;
  landline: string;
  email: string;
  site: string;
  address: string;
  hours: string;
  defaultValidityDays: number;
  defaultPaymentTerms: string;
  defaultDeliveryTime: string;
  defaultWarranty: string;
  geminiApiKey: string;
  geminiModels: string[];
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
}

export default function ConfiguracoesPage() {
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setForm({
            ...d.settings,
            geminiApiKey: d.settings.geminiApiKey ?? "",
            openaiApiKey: d.settings.openaiApiKey ?? "",
            openaiBaseUrl: d.settings.openaiBaseUrl ?? "",
            openaiModel: d.settings.openaiModel ?? "",
          });
          setAiConfigured(Boolean(d.aiConfigured));
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const d = await res.json();
        setAiConfigured(Boolean(d.aiConfigured));
        setSavedMsg("Identidade, padrões comerciais e configurações de IA salvos com sucesso.");
      }
    } finally {
      setSaving(false);
    }
  }

  function applyModelProfile(profile: "balanced" | "contract" | "fast") {
    if (!form) return;
    const map = {
      balanced: [
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.0-flash",
        "gemini-2.5-flash-lite",
        "gemini-1.5-flash",
      ],
      contract: [
        "gemini-2.5-pro",
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-2.5-flash-lite",
      ],
      fast: [
        "gemini-2.5-flash-lite",
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-2.5-pro",
      ],
    };
    setForm({ ...form, geminiModels: map[profile] });
  }

  async function handleResetAll() {
    const typed = prompt(
      "Esta ação apaga TODAS as propostas, clientes, follow-ups, OS e contratos (preservando timbrado e catálogo). Digite ZERAR para confirmar:"
    );
    if (typed !== "ZERAR") return;
    setResetting(true);
    try {
      const res = await fetch("/api/settings", { method: "DELETE" });
      if (res.ok) {
        setSavedMsg("Propostas, CRM, OS, contratos e clientes zerados. Numeração reiniciada em 0.");
      }
    } finally {
      setResetting(false);
    }
  }

  if (!form) {
    return <div className="card p-8 text-sm text-steel">Carregando configurações...</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-mono text-signal">Identidade &amp; padrões</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Papel timbrado, condições e IA
          </h1>
          <p className="mt-1 text-sm text-steel">
            Personalize os dados oficiais exibidos em propostas, ordens de serviço, contratos e PDFs
            A4.
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          <Check className="h-4 w-4" />
          {saving ? "Salvando..." : "Salvar configurações"}
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-armed/40 bg-armed/10 px-4 py-3 text-xs text-armed">
          {savedMsg}
        </div>
      )}

      {/* Papel timbrado */}
      <section className="card space-y-4 p-5 sm:p-6">
        <div>
          <p className="label-mono text-signal">Papel timbrado</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-white">
            Dados que aparecem nas propostas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-mono mb-1 block">Nome da marca</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="field"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="label-mono mb-1 block">Razão social</label>
            <input
              type="text"
              value={form.legalName}
              onChange={(e) => setForm({ ...form, legalName: e.target.value })}
              className="field"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="label-mono mb-1 block">Assinatura / tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Responsável técnico</label>
            <input
              type="text"
              value={form.director}
              onChange={(e) => setForm({ ...form, director: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Cargo</label>
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Registro CREA</label>
            <input
              type="text"
              value={form.crea}
              onChange={(e) => setForm({ ...form, crea: e.target.value })}
              className="field font-mono"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">CNPJ</label>
            <input
              type="text"
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
              className="field font-mono"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">WhatsApp / celular</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="field font-mono"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Telefone fixo</label>
            <input
              type="text"
              value={form.landline}
              onChange={(e) => setForm({ ...form, landline: e.target.value })}
              className="field font-mono"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">E-mail comercial</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Site</label>
            <input
              type="text"
              value={form.site}
              onChange={(e) => setForm({ ...form, site: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Horário de atendimento</label>
            <input
              type="text"
              value={form.hours}
              onChange={(e) => setForm({ ...form, hours: e.target.value })}
              className="field"
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="label-mono mb-1 block">Endereço</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="field"
            />
          </div>
        </div>
      </section>

      {/* Padrões comerciais */}
      <section className="card space-y-4 p-5 sm:p-6">
        <div>
          <p className="label-mono">Padrões comerciais</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-white">
            Condições aplicadas às novas propostas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label className="label-mono mb-1 block">Validade (dias)</label>
            <input
              type="number"
              value={form.defaultValidityDays}
              onChange={(e) => setForm({ ...form, defaultValidityDays: Number(e.target.value) })}
              className="field"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label-mono mb-1 block">Pagamento</label>
            <input
              type="text"
              value={form.defaultPaymentTerms}
              onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })}
              className="field"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label-mono mb-1 block">Prazo de entrega</label>
            <input
              type="text"
              value={form.defaultDeliveryTime}
              onChange={(e) => setForm({ ...form, defaultDeliveryTime: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Garantia</label>
            <input
              type="text"
              value={form.defaultWarranty}
              onChange={(e) => setForm({ ...form, defaultWarranty: e.target.value })}
              className="field"
            />
          </div>
        </div>
      </section>

      {/* Inteligência artificial */}
      <section className="card space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="label-mono text-signal">Inteligência artificial</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Google AI Studio · chave de API e modelos com fallback automático
            </h2>
            <p className="mt-1 max-w-3xl text-xs text-steel">
              Configure a Gemini API key do Google AI Studio para ativar o preenchimento por IA de
              catálogo, redação de propostas e documentos. Se um modelo estiver com alta demanda, o
              próximo da cadeia é usado automaticamente.
            </p>
          </div>
          <span
            className={`chip border ${
              aiConfigured
                ? "border-armed/40 bg-armed/15 text-armed"
                : "border-amber/40 bg-amber/15 text-amber"
            }`}
          >
            {aiConfigured ? "Chave ativa" : "Sem chave"}
          </span>
        </div>

        <div>
          <label className="label-mono mb-1 block">Google AI Studio · Gemini API key</label>
          <input
            type="password"
            value={form.geminiApiKey}
            onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
            placeholder="AIzaSy... (armazenada apenas no servidor)"
            className="field max-w-xl font-mono text-xs"
          />
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="label-mono">
              Modelos do Google AI Studio (cadeia de fallback automática)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyModelProfile("balanced")}
                className="btn py-1 text-[11px]"
              >
                <Sparkles className="h-3 w-3 text-signal" />
                Equilibrado
              </button>
              <button
                type="button"
                onClick={() => applyModelProfile("contract")}
                className="btn py-1 text-[11px]"
              >
                Redação contratual
              </button>
              <button
                type="button"
                onClick={() => applyModelProfile("fast")}
                className="btn py-1 text-[11px]"
              >
                Velocidade máxima
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {GEMINI_MODELS_CATALOG.map((m) => {
              const order = form.geminiModels.indexOf(m.id);
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-line/70 bg-abyss2/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{m.name}</span>
                    {order >= 0 && (
                      <span className="chip border-signal/35 bg-signal/10 text-signal">
                        #{order + 1}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-signal">{m.id}</div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-steel">{m.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line/60 pt-4">
          <div className="label-mono mb-2">Fallback opcional · OpenAI</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="label-mono mb-1 block">Chave OpenAI (opcional)</label>
              <input
                type="password"
                value={form.openaiApiKey}
                onChange={(e) => setForm({ ...form, openaiApiKey: e.target.value })}
                placeholder="sk-..."
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">URL do relé OpenAI (opcional)</label>
              <input
                type="text"
                value={form.openaiBaseUrl}
                onChange={(e) => setForm({ ...form, openaiBaseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="field font-mono text-xs"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Modelo OpenAI (opcional)</label>
              <input
                type="text"
                value={form.openaiModel}
                onChange={(e) => setForm({ ...form, openaiModel: e.target.value })}
                placeholder="gpt-4o-mini"
                className="field font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Zona de risco */}
      <section className="card border-alarm/40 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-alarm">
              <AlertTriangle className="h-4 w-4" />
              <span className="label-mono text-alarm">Zona de risco</span>
            </div>
            <h2 className="mt-1 font-display text-base font-semibold text-white">
              Zerar propostas, CRM e clientes
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-steel">
              Apaga todas as propostas, clientes, atividades de follow-up, ordens de serviço e
              contratos de manutenção, e reinicia a numeração em 0. A identidade (timbrado) e o
              catálogo de itens são preservados. Esta ação não pode ser desfeita.
            </p>
          </div>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetAll}
            className="btn shrink-0 border-alarm/60 bg-alarm/15 text-xs text-alarm hover:bg-alarm/25"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {resetting ? "Zerando..." : "Zerar base comercial"}
          </button>
        </div>
      </section>
    </form>
  );
}
