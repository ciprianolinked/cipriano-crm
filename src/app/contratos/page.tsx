"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, FileSignature, Edit, Printer, Trash2, X, Check } from "lucide-react";
import { LetterheadDoc, type LetterheadSettings } from "@/components/LetterheadDoc";
import { formatBRL, formatDateBR } from "@/lib/format";

interface ContractRow {
  id: string;
  clientName: string;
  title: string;
  proposalId: string | null;
  proposalNumber: string | null;
  proposalRevision: number;
  documentRevision: number;
  documentBody: string;
  monthlyCents: number;
  contractKind: string;
  contractValueCents: number;
  status: string;
  indexName: string;
  updatedAt: string;
}

interface ProposalOpt {
  id: string;
  number: string;
  clientId: string | null;
  clientName: string;
  revision: number;
  totalCents: number;
  items: Array<{ desc: string; price: number }>;
}

export default function ContratosPage() {
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [proposals, setProposals] = useState<ProposalOpt[]>([]);
  const [settings, setSettings] = useState<LetterheadSettings | null>(null);
  const [selected, setSelected] = useState<ContractRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [pickedProposalId, setPickedProposalId] = useState("");
  const [contractKind, setContractKind] = useState<"manutencao" | "fornecimento">("manutencao");
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    const [mRes, pRes, sRes] = await Promise.all([
      fetch("/api/maintenance").then((r) => r.json()),
      fetch("/api/proposals").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]);
    setContracts(mRes.contracts ?? []);
    setProposals(pRes.proposals ?? []);
    setSettings(sRes.settings ?? null);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateContract(e: React.FormEvent) {
    e.preventDefault();
    const p = proposals.find((x) => x.id === pickedProposalId);
    if (!p) return;
    setSaving(true);
    try {
      const monthlyCents =
        contractKind === "manutencao"
          ? Math.round((p.items[0]?.price ?? p.totalCents / 1200) * 100)
          : 0;
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: p.clientId,
          clientName: p.clientName,
          proposalId: p.id,
          proposalNumber: p.number,
          proposalRevision: p.revision,
          contractKind,
          monthlyCents,
          contractValueCents: p.totalCents,
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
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
      const res = await fetch(`/api/maintenance/${selected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selected.title,
          status: selected.status,
          documentBody: selected.documentBody,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setSelected(d.contract);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir esta minuta de contrato?")) return;
    await fetch(`/api/maintenance/${id}`, { method: "DELETE" });
    setSelected(null);
    await loadAll();
  }

  const fornecimentoCount = contracts.filter((c) => c.contractKind === "fornecimento").length;
  const manutencaoCount = contracts.filter((c) => c.contractKind === "manutencao").length;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-mono text-signal">Documentos e formalização</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Contratos das propostas
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-steel">
            Gere somente quando o cliente optar. Minutas de fornecimento, serviços e manutenção
            ficam vinculadas à proposta e à revisão de origem.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Gerar contrato
        </button>
      </div>

      {/* KPI Counters */}
      <section className="no-print grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <div className="label-mono">Minutas</div>
          <div className="mt-2 font-display text-2xl font-bold text-white">
            {String(contracts.length).padStart(2, "0")}
          </div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Fornecimento / serviços</div>
          <div className="mt-2 font-display text-2xl font-bold text-signal">
            {String(fornecimentoCount).padStart(2, "0")}
          </div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Manutenção mensal</div>
          <div className="mt-2 font-display text-2xl font-bold text-armed">
            {String(manutencaoCount).padStart(2, "0")}
          </div>
        </div>
      </section>

      {/* Contracts Table */}
      <section className="no-print card overflow-hidden">
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line/70 bg-abyss2/60 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="px-4 py-3">Cliente / contrato</th>
                <th className="px-4 py-3">Proposta</th>
                <th className="px-4 py-3">Modalidade</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3">Atualizado</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/40">
              {contracts.map((c) => (
                <tr key={c.id} className="transition hover:bg-navy2/40">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-white">{c.clientName}</div>
                    <div className="text-[11px] text-steel">
                      {c.title} · Minuta R{String(c.documentRevision).padStart(2, "0")}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-signal">
                    {c.proposalNumber ? `${c.proposalNumber} / R${c.proposalRevision}` : "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="chip">
                      {c.contractKind === "manutencao" ? "Manutenção mensal" : "Fornecimento"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-white">
                    {c.contractKind === "manutencao"
                      ? `${formatBRL(c.monthlyCents)} / mês`
                      : formatBRL(c.contractValueCents)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`chip border ${
                        c.status === "ativo"
                          ? "border-armed/40 bg-armed/15 text-armed"
                          : "border-amber/40 bg-amber/15 text-amber"
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-steel">
                    {formatDateBR(c.updatedAt)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="btn px-3 py-1.5 text-xs"
                    >
                      <Edit className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="no-print card flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5 text-xs text-silver">
          <FileSignature className="h-4 w-4 text-signal" />
          Contratos mensais ativos continuam integrados aos alertas de reajuste do CRM.
        </div>
        <Link href="/manutencao" className="text-xs font-medium text-signal hover:underline">
          Abrir manutenção →
        </Link>
      </div>

      {/* Selected Contract Editor + A4 Print */}
      {selected && settings && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <div className="no-print card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div className="label-mono text-signal">Editor da minuta</div>
              <button type="button" onClick={() => setSelected(null)} className="btn p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="label-mono mb-1 block">Título</label>
              <input
                type="text"
                value={selected.title}
                onChange={(e) => setSelected({ ...selected, title: e.target.value })}
                className="field text-xs"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Situação</label>
              <select
                value={selected.status}
                onChange={(e) => setSelected({ ...selected, status: e.target.value })}
                className="field text-xs"
              >
                <option value="rascunho">Rascunho</option>
                <option value="ativo">Ativo</option>
                <option value="encerrado">Encerrado</option>
              </select>
            </div>
            <div>
              <label className="label-mono mb-1 block">Cláusulas da minuta</label>
              <textarea
                rows={14}
                value={selected.documentBody}
                onChange={(e) => setSelected({ ...selected, documentBody: e.target.value })}
                className="field font-sans text-xs leading-relaxed"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSelected}
                className="btn btn-primary text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? "Salvando..." : "Salvar minuta"}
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
            docLabel="Minuta contratual"
            docNumber={
              selected.proposalNumber
                ? `CT-${selected.proposalNumber}-R${selected.documentRevision}`
                : `CT-R${selected.documentRevision}`
            }
            metaLines={[
              selected.contractKind === "manutencao" ? "Manutenção mensal" : "Fornecimento / serviços",
              `Situação: ${selected.status}`,
              settings.crea,
            ]}
          >
            <h2 className="font-display text-base font-bold text-[#04121F]">{selected.title}</h2>
            <div className="mt-4 whitespace-pre-line text-xs leading-relaxed text-slate-800">
              {selected.documentBody}
            </div>
            <div className="cip-sign mt-10 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6">
              <div>
                <div className="h-8 border-b border-slate-400" />
                <div className="mt-1.5 text-xs font-bold text-slate-900">{settings.director}</div>
                <div className="text-[10.5px] text-slate-600">{settings.legalName}</div>
              </div>
              <div>
                <div className="h-8 border-b border-slate-400" />
                <div className="mt-1.5 text-xs font-bold text-slate-900">{selected.clientName}</div>
                <div className="text-[10.5px] text-slate-600">Contratante · Testemunhas</div>
              </div>
            </div>
          </LetterheadDoc>
        </div>
      )}

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateContract} className="card w-full max-w-lg space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Gerar contrato a partir de proposta
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="label-mono mb-1 block">Proposta de origem *</label>
              <select
                required
                value={pickedProposalId}
                onChange={(e) => setPickedProposalId(e.target.value)}
                className="field"
              >
                <option value="">— Selecione uma proposta —</option>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} · {p.clientName} ({formatBRL(p.totalCents)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-mono mb-1 block">Modalidade</label>
              <select
                value={contractKind}
                onChange={(e) => setContractKind(e.target.value as "manutencao" | "fornecimento")}
                className="field"
              >
                <option value="manutencao">Manutenção mensal</option>
                <option value="fornecimento">Fornecimento / serviços</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Gerando..." : "Gerar minuta"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
