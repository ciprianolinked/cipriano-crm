"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { resetCommercialData, saveApiKeys, saveSettings } from "@/lib/actions";

type Settings = {
  brandName: string;
  legalName: string;
  tagline: string;
  technicalManager: string;
  managerRole: string;
  crea: string;
  cnpj: string;
  whatsapp: string;
  phone: string;
  email: string;
  site: string;
  address: string;
  businessHours: string;
  defaultValidityDays: number;
  paymentTerms: string;
  deliveryTerm: string;
  warranty: string;
  geminiApiKey: string | null;
  geminiModels: string[];
  openaiKey: string | null;
  openaiBaseUrl: string | null;
  openaiModel: string | null;
};

const MODEL_INFO: Record<string, string> = {
  "gemini-2.5-flash":
    "Equilíbrio ideal: muito rápido, ótimo em português técnico e JSON estruturado. Único modelo que já suporta raciocínio internalizado curto.",
  "gemini-2.5-pro":
    "Mais forte para redação contratual e notas técnicas longas, porém mais lento em picos de demanda.",
  "gemini-2.0-flash":
    "Alternativa rápida quando o 2.5 está com fila cheia; estável e leve.",
  "gemini-1.5-flash":
    "Modelo legado de respaldo em caso de instabilidade nos modelos mais novos.",
  "gemini-2.5-flash-lite":
    "Mais rápido possível; ideal para preenchimento curto de catálogo e tarefas simples.",
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);

  const flash = (label: string) => {
    setSaved(label);
    setTimeout(() => setSaved(null), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Papel timbrado */}
      <section className="card p-4">
        <div className="label-mono text-signal">Papel timbrado</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Dados que aparecem nas propostas
        </h2>

        <form
          className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3"
          action={(fd) =>
            start(async () => {
              await saveSettings(fd);
              flash("Timbrado salvo");
              router.refresh();
            })
          }
        >
          <F label="Nome da marca" name="brandName" value={settings.brandName} />
          <F label="Razão social" name="legalName" value={settings.legalName} />
          <div className="md:col-span-2 xl:col-span-1">
            <F label="Assinatura / tagline" name="tagline" value={settings.tagline} />
          </div>
          <F label="Responsável técnico" name="technicalManager" value={settings.technicalManager} />
          <F label="Cargo" name="managerRole" value={settings.managerRole} />
          <F label="Registro CREA" name="crea" value={settings.crea} />
          <F label="CNPJ" name="cnpj" value={settings.cnpj} />
          <F label="WhatsApp / celular" name="whatsapp" value={settings.whatsapp} />
          <F label="Telefone fixo" name="phone" value={settings.phone} />
          <F label="E-mail comercial" name="email" value={settings.email} type="email" />
          <F label="Site" name="site" value={settings.site} />
          <F label="Endereço" name="address" value={settings.address} />
          <div className="md:col-span-2 xl:col-span-3">
            <F label="Horário de atendimento" name="businessHours" value={settings.businessHours} />
          </div>

          <div className="md:col-span-2 xl:col-span-3 rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="label-mono">Padrões comerciais</div>
            <h3 className="font-display text-[13.5px] font-semibold text-white">
              Condições aplicadas às novas propostas
            </h3>
            <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">Validade (dias)</label>
                <input
                  name="defaultValidityDays"
                  type="number"
                  min={1}
                  className="field"
                  defaultValue={settings.defaultValidityDays}
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">Pagamento</label>
                <input name="paymentTerms" className="field" defaultValue={settings.paymentTerms} />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">Prazo de entrega</label>
                <input name="deliveryTerm" className="field" defaultValue={settings.deliveryTerm} />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">Garantia</label>
                <input name="warranty" className="field" defaultValue={settings.warranty} />
              </div>
            </div>
          </div>

          <div className="md:col-span-2 xl:col-span-3 flex items-center justify-end gap-2 border-t border-line/50 pt-3">
            {saved && (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-armed">
                {saved}
              </span>
            )}
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Salvando…" : "Salvar identidade"}
            </button>
          </div>
        </form>
      </section>

      {/* IA */}
      <section className="card p-4">
        <div className="label-mono text-signal">Inteligência artificial</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Google AI Studio · chave de API e modelos com fallback automático
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
          Configure a <b className="text-silver">Gemini API key</b> do Google AI Studio para ativar o
          preenchimento por IA de catálogo, redação de propostas e documentos. Se um modelo estiver
          com alta demanda, o próximo da cadeia é usado automaticamente.
        </p>

        <form
          className="mt-3 space-y-3"
          action={(fd) =>
            start(async () => {
              await saveApiKeys(fd);
              flash("Chaves salvas");
              router.refresh();
            })
          }
        >
          <div className="rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
              Google AI Studio · Gemini API key
            </div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-steel">
              Cole a chave criada em <b className="text-silver">Google AI Studio</b> (aqui chamada
              exatamente de <b className="text-silver">Gemini API key</b>). Ela fica apenas no
              servidor, nunca é enviada ao navegador.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                name="geminiApiKey"
                type="password"
                className="field"
                placeholder="AIza…"
                defaultValue=""
              />
              <span
                className="chip shrink-0"
                style={{
                  borderColor: settings.geminiApiKey ? "#35E39A66" : "#7D93AD66",
                  color: settings.geminiApiKey ? "#35E39A" : "#7D93AD",
                }}
              >
                {settings.geminiApiKey ? "configurada" : "sem chave"}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
              Modelos do Google AI Studio (cadeia de fallback automática)
            </div>
            <div className="mt-2 space-y-2">
              {settings.geminiModels.map((model, index) => (
                <div
                  key={model}
                  className="flex items-start gap-3 rounded-lg border border-line/50 bg-abyss/40 p-2.5"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-signal/40 bg-signal/10 font-mono text-[9.5px] text-signal">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-white">
                      {model === "gemini-2.5-flash"
                        ? "Gemini 2.5 Flash (grátis)"
                        : model === "gemini-2.5-pro"
                          ? "Gemini 2.5 Pro (grátis)"
                          : model === "gemini-2.0-flash"
                            ? "Gemini 2.0 Flash (grátis)"
                            : model === "gemini-1.5-flash"
                              ? "Gemini 1.5 Flash (grátis)"
                              : "Gemini 2.5 Flash-Lite (grátis)"}
                    </div>
                    <div className="font-mono text-[9.5px] text-steel">{model}</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-steel">
                      {MODEL_INFO[model] ?? "Modelo da cadeia de fallback."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-steel">
              <b className="text-silver">Perfis rápidos de prioridade de modelo.</b> Se o primeiro
              modelo da fila estiver com alta demanda ou cota excedida, o próximo é usado
              automaticamente — a IA não trava.
            </p>
          </div>

          <div className="rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
              Fallback opcional · OpenAI
            </div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-steel">
              Opcional. Se você já tem uma chave de <b className="text-silver">OpenAI</b> (ou um
              relé compatível com a API OpenAI), use como última reserva caso toda a cadeia do
              Google AI Studio esteja indisponível.
            </p>
            <div className="mt-2 grid gap-2 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">Chave OpenAI (opcional)</label>
                <input name="openaiKey" type="password" className="field" placeholder="sk-…" />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">
                  URL do relé OpenAI (opcional)
                </label>
                <input
                  name="openaiBaseUrl"
                  className="field"
                  defaultValue={settings.openaiBaseUrl ?? ""}
                  placeholder="https://api.openai.com/v1"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-steel">
                  Modelo OpenAI (opcional)
                </label>
                <input
                  name="openaiModel"
                  className="field"
                  defaultValue={settings.openaiModel ?? ""}
                  placeholder="gpt-4o-mini"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line/50 pt-3">
            {saved && (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-armed">
                {saved}
              </span>
            )}
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Salvando…" : "Salvar configuração de IA"}
            </button>
          </div>
        </form>
      </section>

      {/* Zona de risco */}
      <section className="rounded-xl border border-alarm/40 bg-alarm/5 p-4">
        <div className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-alarm">
          Zona de risco
        </div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Zerar propostas, CRM e clientes
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
          Apaga todas as propostas, clientes, atividades de follow-up e contratos de manutenção, e
          reinicia a numeração em 0. A identidade (timbrado) e o catálogo de itens são preservados.
          Esta ação não pode ser desfeita.
        </p>
        <button
          type="button"
          className="btn btn-danger mt-3"
          disabled={pending}
          onClick={() => {
            if (!confirm("Zerar propostas, CRM, clientes e contratos? Esta ação não pode ser desfeita."))
              return;
            start(async () => {
              await resetCommercialData();
              router.refresh();
            });
          }}
        >
          Zerar dados comerciais
        </button>
      </section>
    </div>
  );
}

function F({
  label,
  name,
  value,
  type = "text",
}: {
  label: string;
  name: string;
  value: string;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10.5px] text-steel">{label}</label>
      <input name={name} type={type} className="field" defaultValue={value} />
    </div>
  );
}
