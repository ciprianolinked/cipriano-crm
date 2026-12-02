"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Printer, Trash2, Check, FileText, Plus } from "lucide-react";
import { LetterheadDoc, type LetterheadSettings } from "@/components/LetterheadDoc";
import {
  formatBRL,
  formatDateBR,
  OS_STATUSES,
  getOsStatusMeta,
  getOsKindLabel,
  getOsPriorityMeta,
} from "@/lib/format";
import type { ServiceOrderItem } from "@/db/schema";

interface ServiceOrderDetail {
  id: string;
  number: string;
  kind: string;
  status: string;
  priority: string;
  clientName: string;
  contact: string;
  phone: string;
  email: string;
  site: string;
  description: string;
  diagnosis: string;
  solution: string;
  technician: string;
  scheduledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  laborCents: number;
  items: ServiceOrderItem[];
  notes: string;
  clientSignature: string;
  originProposalId: string | null;
  originProposalNumber: string | null;
  budgetProposalId: string | null;
  budgetProposalNumber: string | null;
  budgetTotalCents: number;
}

export default function ServiceOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [os, setOs] = useState<ServiceOrderDetail | null>(null);
  const [settings, setSettings] = useState<LetterheadSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [generatingBudget, setGeneratingBudget] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/service-orders/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([oData, sData]) => {
      if (oData?.serviceOrder) setOs(oData.serviceOrder);
      if (sData?.settings) setSettings(sData.settings);
    });
  }, [id]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  async function saveOs(override?: Partial<ServiceOrderDetail>) {
    if (!os) return;
    setSaving(true);
    try {
      const payload = { ...os, ...override };
      const res = await fetch(`/api/service-orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const d = await res.json();
        setOs(d.serviceOrder);
        notify("Ordem de serviço salva.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateBudget() {
    setGeneratingBudget(true);
    try {
      const res = await fetch(`/api/service-orders/${id}`, { method: "POST" });
      if (res.ok) {
        const d = await res.json();
        setOs(d.serviceOrder);
        notify(`Orçamento ${d.proposal.number} gerado e vinculado à OS!`);
      }
    } finally {
      setGeneratingBudget(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Excluir esta ordem de serviço?")) return;
    const res = await fetch(`/api/service-orders/${id}`, { method: "DELETE" });
    if (res.ok) router.push("/os");
  }

  if (!os || !settings) {
    return <div className="card p-8 text-sm text-steel">Carregando ordem de serviço...</div>;
  }

  const partsCents = (os.items ?? []).reduce((s, i) => s + i.qty * i.priceCents, 0);
  const totalCents = os.laborCents + partsCents;
  const stMeta = getOsStatusMeta(os.status);
  const prMeta = getOsPriorityMeta(os.priority);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="no-print card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/os" className="btn px-2.5 py-2">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-signal">{os.number}</span>
                <span className="chip">{getOsKindLabel(os.kind)}</span>
                {os.originProposalNumber && (
                  <Link
                    href={os.originProposalId ? `/propostas/${os.originProposalId}` : "/propostas"}
                    className="chip border-signal/35 text-signal hover:underline"
                  >
                    Origem {os.originProposalNumber}
                  </Link>
                )}
              </div>
              <h1 className="mt-0.5 font-display text-lg font-bold text-white">{os.clientName}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {os.budgetProposalId ? (
              <Link
                href={`/propostas/${os.budgetProposalId}`}
                className="btn border-armed/40 text-xs text-armed"
              >
                <FileText className="h-3.5 w-3.5" />
                Abrir orçamento {os.budgetProposalNumber}
              </Link>
            ) : (
              <button
                type="button"
                disabled={generatingBudget}
                onClick={handleGenerateBudget}
                className="btn text-xs"
              >
                <FileText className="h-3.5 w-3.5 text-amber" />
                {generatingBudget ? "Gerando..." : "Gerar orçamento vinculado"}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => saveOs()}
              className="btn border-signal/50 text-xs text-white"
            >
              <Check className="h-3.5 w-3.5 text-armed" />
              {saving ? "Salvando..." : "Salvar"}
            </button>
            <button type="button" onClick={() => window.print()} className="btn btn-primary text-xs">
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button type="button" onClick={() => window.print()} className="btn text-xs">
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="btn border-alarm/40 text-xs text-alarm"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          </div>
        </div>

        {/* Status pipeline */}
        <div className="flex flex-col justify-between gap-3 border-t border-line/60 pt-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {OS_STATUSES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => saveOs({ status: s.key })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  os.status === s.key
                    ? s.badge
                    : "border-line/70 bg-abyss2/60 text-steel hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="text-left lg:text-right">
            <div className="text-xs text-steel">
              Peças {formatBRL(partsCents)} · Mão de obra {formatBRL(os.laborCents)}
            </div>
            <div className="font-display text-xl font-bold text-signal">
              {formatBRL(totalCents)}
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-lg border border-armed/40 bg-armed/10 px-3 py-2 text-xs text-armed">
            {toast}
          </div>
        )}
      </div>

      {/* Editor + A4 Letterhead */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[410px_minmax(0,1fr)]">
        <div className="no-print card space-y-3.5 p-4">
          <div className="label-mono text-signal">Relatório técnico de campo</div>
          <div>
            <label className="label-mono mb-1 block">Técnico responsável</label>
            <input
              type="text"
              value={os.technician}
              onChange={(e) => setOs({ ...os, technician: e.target.value })}
              className="field text-xs"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Descrição do chamado</label>
            <textarea
              rows={3}
              value={os.description}
              onChange={(e) => setOs({ ...os, description: e.target.value })}
              className="field text-xs"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Diagnóstico técnico</label>
            <textarea
              rows={3}
              value={os.diagnosis}
              onChange={(e) => setOs({ ...os, diagnosis: e.target.value })}
              className="field text-xs"
            />
          </div>
          <div>
            <label className="label-mono mb-1 block">Solução executada</label>
            <textarea
              rows={3}
              value={os.solution}
              onChange={(e) => setOs({ ...os, solution: e.target.value })}
              className="field text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label-mono mb-1 block">Mão de obra (R$)</label>
              <input
                type="number"
                step="0.01"
                value={os.laborCents / 100}
                onChange={(e) =>
                  setOs({ ...os, laborCents: Math.round(Number(e.target.value) * 100) })
                }
                className="field text-xs"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Assinatura cliente</label>
              <input
                type="text"
                value={os.clientSignature}
                onChange={(e) => setOs({ ...os, clientSignature: e.target.value })}
                placeholder="Nome de quem acompanhou"
                className="field text-xs"
              />
            </div>
          </div>

          <div className="border-t border-line/60 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="label-mono">Peças / insumos ({os.items.length})</span>
              <button
                type="button"
                onClick={() =>
                  setOs({
                    ...os,
                    items: [
                      ...os.items,
                      {
                        id: `part-${Date.now()}`,
                        desc: "Peça / material aplicado",
                        unit: "un",
                        qty: 1,
                        priceCents: 0,
                      },
                    ],
                  })
                }
                className="btn px-2 py-1 text-[11px]"
              >
                <Plus className="h-3 w-3" />
                Peça
              </button>
            </div>
            <div className="space-y-2">
              {os.items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-[1fr_56px_80px] gap-1.5">
                  <input
                    type="text"
                    value={item.desc}
                    onChange={(e) => {
                      const next = [...os.items];
                      next[idx] = { ...next[idx], desc: e.target.value };
                      setOs({ ...os, items: next });
                    }}
                    className="field py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...os.items];
                      next[idx] = { ...next[idx], qty: Math.max(1, Number(e.target.value)) };
                      setOs({ ...os, items: next });
                    }}
                    className="field py-1 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.priceCents / 100}
                    onChange={(e) => {
                      const next = [...os.items];
                      next[idx] = {
                        ...next[idx],
                        priceCents: Math.round(Number(e.target.value) * 100),
                      };
                      setOs({ ...os, items: next });
                    }}
                    className="field py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Official A4 Service Order Letterhead */}
        <LetterheadDoc
          settings={settings}
          docLabel="Ordem de serviço"
          docNumber={os.number}
          metaLines={[
            `${stMeta.label} · Prioridade ${prMeta.label}`,
            os.originProposalNumber ? `Proposta ${os.originProposalNumber}` : getOsKindLabel(os.kind),
            settings.crea,
          ]}
        >
          <div className="cip-strip grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Cliente
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-900">{os.clientName}</div>
              <div className="text-[11px] text-slate-600">{os.phone || os.email}</div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Técnico responsável
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900">{os.technician}</div>
              <div className="text-[11px] text-slate-600">
                Agendada: {formatDateBR(os.scheduledAt)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                Local do atendimento
              </div>
              <div className="mt-0.5 text-[11px] text-slate-700">{os.site || "—"}</div>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div className="cip-sec">
              <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                01. Descrição da ocorrência / solicitação
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs text-slate-700">
                {os.description || "—"}
              </p>
            </div>
            <div className="cip-sec">
              <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                02. Diagnóstico técnico
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs text-slate-700">
                {os.diagnosis || "—"}
              </p>
            </div>
            <div className="cip-sec">
              <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                03. Solução aplicada
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs text-slate-700">
                {os.solution || "—"}
              </p>
            </div>
          </div>

          <div className="cip-totals mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Peças e materiais</span>
              <span className="font-mono">{formatBRL(partsCents)}</span>
            </div>
            <div className="mt-1 flex justify-between text-slate-600">
              <span>Mão de obra técnica</span>
              <span className="font-mono">{formatBRL(os.laborCents)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-[#04121F]">
              <span>Total da Ordem de Serviço</span>
              <span className="font-mono">{formatBRL(totalCents)}</span>
            </div>
          </div>

          <div className="cip-sign mt-8 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6">
            <div>
              <div className="h-8 border-b border-slate-400" />
              <div className="mt-1.5 text-xs font-bold text-slate-900">{os.technician}</div>
              <div className="text-[10.5px] text-slate-600">
                Responsável técnico · {settings.crea}
              </div>
            </div>
            <div>
              <div className="flex h-8 items-end border-b border-slate-400 pb-1 font-mono text-xs text-slate-800">
                {os.clientSignature}
              </div>
              <div className="mt-1.5 text-xs font-bold text-slate-900">{os.clientName}</div>
              <div className="text-[10.5px] text-slate-600">
                Conferência do atendimento · {formatDateBR(os.finishedAt)}
              </div>
            </div>
          </div>
        </LetterheadDoc>
      </div>
    </div>
  );
}
