"use client";

import React, { useEffect, useState } from "react";
import { Plus, ClipboardCheck, Check, Printer, Trash2, X } from "lucide-react";
import { LetterheadDoc, type LetterheadSettings } from "@/components/LetterheadDoc";
import { formatDateBR } from "@/lib/format";
import type { HandoverCheckItem } from "@/db/schema";

interface HandoverTermRow {
  id: string;
  number: string;
  proposalId: string | null;
  proposalNumber: string | null;
  clientName: string;
  contact: string;
  site: string;
  deliveredAt: string;
  status: string;
  checklist: HandoverCheckItem[];
  observations: string;
  technicalResponsible: string;
  clientSignature: string;
}

interface ProposalOpt {
  id: string;
  number: string;
  clientId: string | null;
  clientName: string;
  contact: string;
  site: string;
}

export default function TermosEntregaPage() {
  const [terms, setTerms] = useState<HandoverTermRow[]>([]);
  const [proposals, setProposals] = useState<ProposalOpt[]>([]);
  const [settings, setSettings] = useState<LetterheadSettings | null>(null);
  const [selected, setSelected] = useState<HandoverTermRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [pickedProposalId, setPickedProposalId] = useState("");
  const [clientName, setClientName] = useState("");
  const [site, setSite] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    const [tRes, pRes, sRes] = await Promise.all([
      fetch("/api/handover-terms").then((r) => r.json()),
      fetch("/api/proposals").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]);
    const list = tRes.terms ?? [];
    setTerms(list);
    if (!selected && list.length > 0) setSelected(list[0]);
    setProposals(pRes.proposals ?? []);
    setSettings(sRes.settings ?? null);
  }

  useEffect(() => {
    loadAll();
  }, []);

  function pickProposal(id: string) {
    setPickedProposalId(id);
    const p = proposals.find((x) => x.id === id);
    if (p) {
      setClientName(p.clientName);
      setSite(p.site);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) return;
    setSaving(true);
    try {
      const p = proposals.find((x) => x.id === pickedProposalId);
      const res = await fetch("/api/handover-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalId: p?.id ?? null,
          proposalNumber: p?.number ?? null,
          clientId: p?.clientId ?? null,
          clientName,
          contact: p?.contact ?? "",
          site,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setCreateOpen(false);
        setSelected(d.term);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSelected() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/handover-terms/${selected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selected),
      });
      if (res.ok) {
        const d = await res.json();
        setSelected(d.term);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir este termo de entrega?")) return;
    await fetch(`/api/handover-terms/${id}`, { method: "DELETE" });
    setSelected(null);
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-mono text-signal">Comissionamento e entrega técnica</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Termos de entrega</h1>
          <p className="mt-1 max-w-3xl text-sm text-steel">
            Formalize a conclusão de obras e implantações com checklist técnico, entrega de
            credenciais (LGPD), assinatura do cliente e PDF oficial em papel timbrado A4.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Novo termo de entrega
        </button>
      </div>

      {/* Term Selector Cards */}
      <div className="no-print grid grid-cols-1 gap-3 md:grid-cols-3">
        {terms.map((t) => {
          const doneCount = t.checklist.filter((c) => c.checked).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t)}
              className={`card p-4 text-left transition ${
                selected?.id === t.id
                  ? "border-signal/60 bg-signal/[0.06]"
                  : "hover:border-signal/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-signal">{t.number}</span>
                <span
                  className={`chip border ${
                    t.status === "assinado"
                      ? "border-armed/40 bg-armed/15 text-armed"
                      : "border-amber/40 bg-amber/15 text-amber"
                  }`}
                >
                  {t.status}
                </span>
              </div>
              <div className="mt-1.5 truncate font-display text-sm font-semibold text-white">
                {t.clientName}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-steel">
                <span>{t.proposalNumber || "Entrega avulsa"}</span>
                <span className="font-mono">
                  {doneCount}/{t.checklist.length} itens
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Term Editor + A4 Print Sheet */}
      {selected && settings && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <div className="no-print card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-signal">
                <ClipboardCheck className="h-4 w-4" />
                <span className="label-mono text-signal">Checklist de comissionamento</span>
              </div>
              <select
                value={selected.status}
                onChange={(e) => setSelected({ ...selected, status: e.target.value })}
                className="field w-32 py-1 text-xs"
              >
                <option value="rascunho">Rascunho</option>
                <option value="assinado">Assinado</option>
              </select>
            </div>

            <div className="space-y-2">
              {selected.checklist.map((chk, idx) => (
                <label
                  key={chk.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line/60 bg-abyss2/60 p-2.5 text-xs text-silver"
                >
                  <input
                    type="checkbox"
                    checked={chk.checked}
                    onChange={(e) => {
                      const next = [...selected.checklist];
                      next[idx] = { ...next[idx], checked: e.target.checked };
                      setSelected({ ...selected, checklist: next });
                    }}
                    className="mt-0.5 accent-signal"
                  />
                  <span>{chk.label}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="label-mono mb-1 block">Observações técnicas</label>
              <textarea
                rows={3}
                value={selected.observations}
                onChange={(e) => setSelected({ ...selected, observations: e.target.value })}
                className="field text-xs"
              />
            </div>

            <div>
              <label className="label-mono mb-1 block">Nome / assinatura do cliente</label>
              <input
                type="text"
                value={selected.clientSignature}
                onChange={(e) => setSelected({ ...selected, clientSignature: e.target.value })}
                className="field text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSelected}
                className="btn btn-primary text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? "Salvando..." : "Salvar termo"}
              </button>
              <button type="button" onClick={() => window.print()} className="btn text-xs">
                <Printer className="h-3.5 w-3.5" />
                Imprimir / PDF
              </button>
              <button
                type="button"
                onClick={() => handleDelete(selected.id)}
                className="btn border-alarm/40 text-xs text-alarm"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </button>
            </div>
          </div>

          <LetterheadDoc
            settings={settings}
            docLabel="Termo de entrega técnica e comissionamento"
            docNumber={selected.number}
            metaLines={[
              `Entrega · ${formatDateBR(selected.deliveredAt)}`,
              selected.proposalNumber ? `Proposta ${selected.proposalNumber}` : "Comissionamento",
              settings.crea,
            ]}
          >
            <div className="cip-strip grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                  Cliente / Contratante
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-900">{selected.clientName}</div>
                <div className="text-[11px] text-slate-600">{selected.contact}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                  Local da implantação
                </div>
                <div className="mt-0.5 text-[11px] text-slate-700">{selected.site || "—"}</div>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                01. Checklist de Comissionamento e Validação
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-800">
                {selected.checklist.map((chk) => (
                  <li key={chk.id} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#005e70]">
                      [{chk.checked ? "X" : " "}]
                    </span>
                    <span>{chk.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <h3 className="border-b border-slate-200 pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#04121F]">
                02. Observações e Declaração de Recebimento
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs text-slate-700">
                {selected.observations ||
                  "Declaramos que os equipamentos e serviços especificados foram devidamente instalados, testados e entregues em pleno funcionamento técnico."}
              </p>
            </div>

            <div className="cip-sign mt-10 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6">
              <div>
                <div className="h-8 border-b border-slate-400" />
                <div className="mt-1.5 text-xs font-bold text-slate-900">
                  {selected.technicalResponsible}
                </div>
                <div className="text-[10.5px] text-slate-600">
                  Responsável técnico · {settings.crea}
                </div>
              </div>
              <div>
                <div className="flex h-8 items-end border-b border-slate-400 pb-1 font-mono text-xs text-slate-900">
                  {selected.clientSignature}
                </div>
                <div className="mt-1.5 text-xs font-bold text-slate-900">{selected.clientName}</div>
                <div className="text-[10.5px] text-slate-600">
                  Aceite da entrega técnica · {formatDateBR(selected.deliveredAt)}
                </div>
              </div>
            </div>
          </LetterheadDoc>
        </div>
      )}

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="card w-full max-w-lg space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Novo termo de entrega</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="label-mono mb-1 block">Vincular proposta (opcional)</label>
              <select
                value={pickedProposalId}
                onChange={(e) => pickProposal(e.target.value)}
                className="field"
              >
                <option value="">— Selecionar proposta —</option>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} · {p.clientName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-mono mb-1 block">Cliente *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Local da obra</label>
              <input
                type="text"
                value={site}
                onChange={(e) => setSite(e.target.value)}
                className="field"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Criando..." : "Criar termo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
