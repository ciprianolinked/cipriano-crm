"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Printer,
  Trash2,
  Plus,
  Check,
  Copy,
  RefreshCw,
  FileSignature,
  ClipboardCheck,
  Archive,
  Wrench,
  BookOpen,
} from "lucide-react";
import { LetterheadDoc, type LetterheadSettings } from "@/components/LetterheadDoc";
import {
  formatReais,
  formatDateBR,
  PROPOSAL_STAGES,
  getStageMeta,
} from "@/lib/format";
import { CLAUSE_LIBRARY } from "@/lib/clauses";
import type { ProposalItem, ProposalSection } from "@/db/schema";

interface ProposalDetail {
  id: string;
  number: string;
  type: string;
  status: string;
  archived: boolean;
  revision: number;
  clientId: string | null;
  clientName: string;
  contact: string;
  clientEmail: string;
  site: string;
  issuedAt: string;
  validityDays: number;
  discountPct: number;
  items: ProposalItem[];
  sections: ProposalSection[];
  paymentTerms: string;
  deliveryTime: string;
  warranty: string;
  artIncluded: boolean;
  subtotalCents: number;
  totalCents: number;
  briefing: string | null;
  nextActionNote: string | null;
}

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [proposal, setProposal] = useState<ProposalDetail | null>(null);
  const [settings, setSettings] = useState<LetterheadSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<"itens" | "blocos" | "condicoes">("itens");
  const [toast, setToast] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/proposals/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([pData, sData]) => {
      if (pData?.proposal) setProposal(pData.proposal);
      if (sData?.settings) setSettings(sData.settings);
    });
  }, [id]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  function updateField<K extends keyof ProposalDetail>(key: K, val: ProposalDetail[K]) {
    setProposal((prev) => (prev ? { ...prev, [key]: val } : prev));
    setDirty(true);
  }

  async function handleSave(override?: Partial<ProposalDetail>) {
    if (!proposal) return;
    setSaving(true);
    try {
      const payload = { ...proposal, ...override };
      const res = await fetch(`/api/proposals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const d = await res.json();
        setProposal(d.proposal);
        setDirty(false);
        notify("Alterações salvas com sucesso.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleClone(action: "duplicate" | "revision") {
    const res = await fetch(`/api/proposals/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/propostas/${d.proposal.id}`);
    }
  }

  async function handleGenerateContract() {
    if (!proposal) return;
    const isMaint = proposal.items.some((i) => i.desc.toLowerCase().includes("manutenção"));
    const monthlyCents = isMaint
      ? Math.round((proposal.items[0]?.price ?? 0) * 100)
      : 0;
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        proposalId: proposal.id,
        proposalNumber: proposal.number,
        proposalRevision: proposal.revision,
        contractKind: isMaint ? "manutencao" : "fornecimento",
        monthlyCents,
        contractValueCents: proposal.totalCents,
        description: proposal.briefing || `Contrato vinculado à proposta ${proposal.number}`,
      }),
    });
    if (res.ok) {
      notify("Minuta de contrato gerada! Redirecionando...");
      router.push("/contratos");
    }
  }

  async function handleGenerateHandover() {
    if (!proposal) return;
    const res = await fetch("/api/handover-terms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposalId: proposal.id,
        proposalNumber: proposal.number,
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        contact: proposal.contact,
        site: proposal.site,
      }),
    });
    if (res.ok) {
      notify("Termo de entrega gerado! Redirecionando...");
      router.push("/termos");
    }
  }

  async function handleGenerateOs() {
    if (!proposal) return;
    const serviceTotalCents = Math.round(
      proposal.items
        .filter((i) => i.kind === "servico")
        .reduce((s, i) => s + i.qty * i.price, 0) * 100
    );
    const res = await fetch("/api/service-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        contact: proposal.contact,
        email: proposal.clientEmail,
        site: proposal.site,
        kind: "instalacao",
        priority: "normal",
        description: proposal.briefing || `Execução técnica referente à proposta ${proposal.number}`,
        laborCents: serviceTotalCents || proposal.totalCents,
        originProposalId: proposal.id,
        originProposalNumber: proposal.number,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/os/${d.serviceOrder.id}`);
    }
  }

  async function handleDelete() {
    if (!confirm("Excluir permanentemente esta proposta?")) return;
    const res = await fetch(`/api/proposals/${id}`, { method: "DELETE" });
    if (res.ok) router.push("/propostas");
  }

  if (!proposal || !settings) {
    return <div className="card p-8 text-sm text-steel">Carregando proposta...</div>;
  }

  const subtotalReais = proposal.items.reduce((s, i) => s + i.qty * i.price, 0);
  const totalReais = subtotalReais * (1 - (proposal.discountPct || 0) / 100);
  const stageMeta = getStageMeta(proposal.status);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="no-print card flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/propostas" className="btn px-2.5 py-2">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-signal">{proposal.number}</span>
                <span className="chip">{proposal.type}</span>
                <span className="chip border-line text-steel">R{proposal.revision}</span>
                <span className="text-xs text-armed">
                  {dirty ? "• Alterações não salvas" : "Tudo salvo"}
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-lg font-bold text-white">
                {proposal.clientName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleGenerateContract} className="btn py-1.5 text-xs">
              <FileSignature className="h-3.5 w-3.5 text-signal" />
              Gerar contrato (opcional)
            </button>
            <button type="button" onClick={handleGenerateOs} className="btn py-1.5 text-xs">
              <Wrench className="h-3.5 w-3.5 text-amber" />
              Gerar OS
            </button>
            <button type="button" onClick={handleGenerateHandover} className="btn py-1.5 text-xs">
              <ClipboardCheck className="h-3.5 w-3.5 text-armed" />
              Termo de entrega
            </button>
            <button
              type="button"
              onClick={() => handleClone("duplicate")}
              className="btn py-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </button>
            <button
              type="button"
              onClick={() => handleClone("revision")}
              className="btn py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reformular em nova revisão
            </button>
            <button
              type="button"
              onClick={() => handleSave({ archived: !proposal.archived })}
              className="btn py-1.5 text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              {proposal.archived ? "Desarquivar" : "Arquivar"}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="btn border-alarm/40 py-1.5 text-xs text-alarm hover:border-alarm/70"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir proposta
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="btn border-signal/50 py-1.5 text-xs text-white"
            >
              <Check className="h-3.5 w-3.5 text-armed" />
              {saving ? "Salvando..." : "Salvar"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-primary py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </button>
          </div>
        </div>

        {/* Funnel Stage Bar */}
        <div className="flex flex-col justify-between gap-3 border-t border-line/60 pt-3.5 lg:flex-row lg:items-center">
          <div>
            <div className="label-mono mb-2">Etapa do funil</div>
            <div className="flex flex-wrap gap-1.5">
              {PROPOSAL_STAGES.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => handleSave({ status: st.key })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    proposal.status === st.key
                      ? st.badge
                      : "border-line/70 bg-abyss2/60 text-steel hover:text-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11.5px] text-steel">{stageMeta.hint}</p>
          </div>

          <div className="text-left lg:text-right">
            <div className="label-mono">Total</div>
            <div className="font-display text-2xl font-bold text-signal">
              {formatReais(totalReais)}
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-lg border border-armed/40 bg-armed/10 px-3 py-2 text-xs text-armed">
            {toast}
          </div>
        )}
      </div>

      {/* Editor + Live A4 Preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[430px_minmax(0,1fr)]">
        {/* Left: Inline Editor */}
        <div className="no-print space-y-4">
          <div className="card p-4">
            <div className="flex gap-1.5 border-b border-line/60 pb-3">
              {[
                { key: "itens", label: "Itens & Valores" },
                { key: "blocos", label: `Blocos (${proposal.sections.length})` },
                { key: "condicoes", label: "Cliente & Condições" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key as "itens" | "blocos" | "condicoes")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === t.key
                      ? "bg-signal/15 text-signal"
                      : "text-steel hover:bg-navy2/60 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "itens" && (
              <div className="mt-4 space-y-3">
                {proposal.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-xl border border-line/70 bg-abyss2/70 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <input
                        type="text"
                        value={item.desc}
                        onChange={(e) => {
                          const next = [...proposal.items];
                          next[idx] = { ...next[idx], desc: e.target.value };
                          updateField("items", next);
                        }}
                        className="field py-1 text-xs font-medium"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "items",
                            proposal.items.filter((_, i) => i !== idx)
                          )
                        }
                        className="mt-1 text-steel hover:text-alarm"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={item.spec}
                      onChange={(e) => {
                        const next = [...proposal.items];
                        next[idx] = { ...next[idx], spec: e.target.value };
                        updateField("items", next);
                      }}
                      placeholder="Especificação"
                      className="field py-1 text-[11px]"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="label-mono block text-[8px]">Qtd</label>
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) => {
                            const next = [...proposal.items];
                            next[idx] = { ...next[idx], qty: Math.max(1, Number(e.target.value)) };
                            updateField("items", next);
                          }}
                          className="field py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Unidade</label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => {
                            const next = [...proposal.items];
                            next[idx] = { ...next[idx], unit: e.target.value };
                            updateField("items", next);
                          }}
                          className="field py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Unitário (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.price}
                          onChange={(e) => {
                            const next = [...proposal.items];
                            next[idx] = { ...next[idx], price: Number(e.target.value) };
                            updateField("items", next);
                          }}
                          className="field py-1 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    updateField("items", [
                      ...proposal.items,
                      {
                        id: `item-${Date.now()}`,
                        kind: "equipamento",
                        desc: "Novo item / serviço",
                        spec: "",
                        unit: "un",
                        qty: 1,
                        price: 0,
                      },
                    ])
                  }
                  className="btn w-full text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar item
                </button>

                <div className="grid grid-cols-2 gap-2 border-t border-line/60 pt-3">
                  <div>
                    <label className="label-mono block">Desconto (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={100}
                      value={proposal.discountPct}
                      onChange={(e) => updateField("discountPct", Number(e.target.value))}
                      className="field mt-1 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono block">Validade (dias)</label>
                    <input
                      type="number"
                      value={proposal.validityDays}
                      onChange={(e) => updateField("validityDays", Number(e.target.value))}
                      className="field mt-1 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "blocos" && (
              <div className="mt-4 max-h-[680px] space-y-3 overflow-y-auto scroll-thin pr-1">
                <div className="rounded-xl border border-signal/30 bg-signal/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-signal">
                    <BookOpen className="h-3.5 w-3.5" />
                    Biblioteca de cláusulas (1 clique para inserir)
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {CLAUSE_LIBRARY.map((cl) => (
                      <button
                        key={cl.id}
                        type="button"
                        onClick={() => {
                          updateField("sections", [
                            ...proposal.sections,
                            {
                              id: `${cl.id}-${Date.now()}`,
                              title: cl.title,
                              kind: "text",
                              body: cl.body,
                              enabled: true,
                            },
                          ]);
                          notify(`Cláusula "${cl.title}" adicionada.`);
                        }}
                        className="rounded-md border border-line bg-navy/70 px-2 py-1 text-[10.5px] text-silver transition hover:border-signal/60 hover:text-white"
                      >
                        + {cl.title.split(" ")[0]} {cl.title.split(" ")[1] ?? ""}
                      </button>
                    ))}
                  </div>
                </div>
                {proposal.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-line/70 bg-abyss2/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) => {
                          const next = [...proposal.sections];
                          next[idx] = { ...next[idx], title: e.target.value };
                          updateField("sections", next);
                        }}
                        className="field py-1 text-xs font-semibold"
                      />
                      <label className="flex shrink-0 items-center gap-1.5 text-[11px] text-steel">
                        <input
                          type="checkbox"
                          checked={sec.enabled}
                          onChange={(e) => {
                            const next = [...proposal.sections];
                            next[idx] = { ...next[idx], enabled: e.target.checked };
                            updateField("sections", next);
                          }}
                          className="accent-signal"
                        />
                        Exibir
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={sec.body}
                      onChange={(e) => {
                        const next = [...proposal.sections];
                        next[idx] = { ...next[idx], body: e.target.value };
                        updateField("sections", next);
                      }}
                      className="field mt-2 py-1.5 text-[11.5px]"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === "condicoes" && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="label-mono mb-1 block">Cliente</label>
                  <input
                    type="text"
                    value={proposal.clientName}
                    onChange={(e) => updateField("clientName", e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-mono mb-1 block">Contato</label>
                    <input
                      type="text"
                      value={proposal.contact}
                      onChange={(e) => updateField("contact", e.target.value)}
                      className="field text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">E-mail</label>
                    <input
                      type="email"
                      value={proposal.clientEmail}
                      onChange={(e) => updateField("clientEmail", e.target.value)}
                      className="field text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-mono mb-1 block">Local de instalação</label>
                  <input
                    type="text"
                    value={proposal.site}
                    onChange={(e) => updateField("site", e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div>
                  <label className="label-mono mb-1 block">Pagamento</label>
                  <textarea
                    rows={2}
                    value={proposal.paymentTerms}
                    onChange={(e) => updateField("paymentTerms", e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div>
                  <label className="label-mono mb-1 block">Prazo de entrega</label>
                  <input
                    type="text"
                    value={proposal.deliveryTime}
                    onChange={(e) => updateField("deliveryTime", e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div>
                  <label className="label-mono mb-1 block">Garantia</label>
                  <input
                    type="text"
                    value={proposal.warranty}
                    onChange={(e) => updateField("warranty", e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div>
                  <label className="label-mono mb-1 block">Próxima ação / follow-up</label>
                  <input
                    type="text"
                    value={proposal.nextActionNote ?? ""}
                    onChange={(e) => updateField("nextActionNote", e.target.value)}
                    className="field text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Official A4 Letterhead Preview */}
        <LetterheadDoc
          settings={settings}
          docLabel={
            proposal.type === "completa"
              ? "Proposta comercial completa"
              : proposal.type === "simples"
                ? "Proposta comercial simples"
                : "Orçamento de produtos e serviços"
          }
          docNumber={proposal.number}
          metaLines={[
            `Emissão · ${formatDateBR(proposal.issuedAt)}`,
            `Validade · ${proposal.validityDays} dias`,
            settings.crea,
          ]}
        >
          {/* Client Strip */}
          <div className="cip-strip grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Cliente
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-900">{proposal.clientName}</div>
              {proposal.clientEmail && (
                <div className="text-[11px] text-slate-600">{proposal.clientEmail}</div>
              )}
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Contato
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                {proposal.contact || "—"}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Local de instalação
              </div>
              <div className="mt-0.5 text-[11px] text-slate-700">{proposal.site || "—"}</div>
            </div>
          </div>

          {/* Enabled Sections (first 2 before table) */}
          <div className="mt-5 space-y-4">
            {proposal.sections
              .filter((s) => s.enabled)
              .slice(0, 2)
              .map((sec, idx) => (
                <div key={sec.id} className="cip-sec">
                  <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                    {String(idx + 1).padStart(2, "0")}. {sec.title}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[12px] text-slate-700">{sec.body}</p>
                </div>
              ))}
          </div>

          {/* Commercial Table */}
          <div className="mt-6">
            <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
              Planilha Comercial e Investimento
            </h3>
            <table className="cip-table mt-2.5 w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-[#0A192F] text-left font-mono text-[9.5px] uppercase tracking-wider text-white">
                  <th className="px-2.5 py-2">Item / Especificação</th>
                  <th className="px-2.5 py-2 text-center">Qtd</th>
                  <th className="px-2.5 py-2 text-right">Unitário</th>
                  <th className="px-2.5 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {proposal.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-2.5 py-2.5">
                      <div className="font-semibold text-slate-900">{item.desc}</div>
                      {item.spec && (
                        <div className="mt-0.5 text-[10.5px] text-slate-600">{item.spec}</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-800">
                      {item.qty} {item.unit}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-800">
                      {formatReais(item.price)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono font-semibold text-slate-900">
                      {formatReais(item.qty * item.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals Box */}
            <div className="cip-totals mt-3 flex justify-end">
              <div className="w-full max-w-xs space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatReais(subtotalReais)}</span>
                </div>
                {proposal.discountPct > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Desconto comercial ({proposal.discountPct}%)</span>
                    <span className="font-mono">
                      -{formatReais(subtotalReais - totalReais)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-[#04121F]">
                  <span>Total Geral</span>
                  <span className="font-mono">{formatReais(totalReais)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Commercial Terms Box */}
          <div className="cip-terms mt-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Pagamento
              </div>
              <div className="mt-0.5 text-[11px] text-slate-800">{proposal.paymentTerms}</div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Prazo de entrega
              </div>
              <div className="mt-0.5 text-[11px] text-slate-800">{proposal.deliveryTime}</div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Garantia
              </div>
              <div className="mt-0.5 text-[11px] text-slate-800">{proposal.warranty}</div>
            </div>
          </div>

          {/* Remaining Sections */}
          <div className="mt-5 space-y-4">
            {proposal.sections
              .filter((s) => s.enabled)
              .slice(2)
              .map((sec, idx) => (
                <div key={sec.id} className="cip-sec">
                  <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                    {String(idx + 3).padStart(2, "0")}. {sec.title}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[12px] text-slate-700">{sec.body}</p>
                </div>
              ))}
          </div>

          {/* Signature Block */}
          <div className="cip-sign mt-8 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6">
            <div>
              <div className="h-8 border-b border-slate-400" />
              <div className="mt-1.5 text-xs font-bold text-slate-900">{settings.director}</div>
              <div className="text-[10.5px] text-slate-600">
                {settings.role} · {settings.crea}
              </div>
              <div className="text-[10px] text-slate-500">{settings.companyName}</div>
            </div>
            <div>
              <div className="h-8 border-b border-slate-400" />
              <div className="mt-1.5 text-xs font-bold text-slate-900">{proposal.clientName}</div>
              <div className="text-[10.5px] text-slate-600">
                Aceite comercial · Data: ____/____/______
              </div>
            </div>
          </div>
        </LetterheadDoc>
      </div>
    </div>
  );
}
