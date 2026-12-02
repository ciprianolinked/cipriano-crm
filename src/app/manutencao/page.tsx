"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, TrendingUp, Check, X, RefreshCw } from "lucide-react";
import { formatBRL, formatDateBR } from "@/lib/format";

interface MaintenanceContract {
  id: string;
  clientName: string;
  title: string;
  proposalNumber: string | null;
  monthlyCents: number;
  contractKind: string;
  contractValueCents: number;
  startDate: string;
  cycleMonths: number;
  indexName: string;
  status: string;
  nextReadjustAt: string | null;
  daysToReadjust: number | null;
  alert: boolean;
  accumulatedPct: number;
  projectedCents: number | null;
}

interface IndexResult {
  indexName: string;
  publisher: string;
  accumulatedPct: number;
  source: string;
}

export default function ManutencaoPage() {
  const [contracts, setContracts] = useState<MaintenanceContract[]>([]);
  const [comparison, setComparison] = useState<{
    periodStart: string;
    periodEnd: string;
    lowest: string;
    results: IndexResult[];
  } | null>(null);
  const [monthlyActiveCents, setMonthlyActiveCents] = useState(0);
  const [alertsCount, setAlertsCount] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [clientName, setClientName] = useState("");
  const [monthlyReais, setMonthlyReais] = useState(2500);
  const [indexName, setIndexName] = useState("IPCA");
  const [status, setStatus] = useState("ativo");
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    const res = await fetch("/api/maintenance").then((r) => r.json());
    setContracts(res.contracts ?? []);
    setComparison(res.comparison ?? null);
    setMonthlyActiveCents(res.monthlyActiveCents ?? 0);
    setAlertsCount((res.alerts ?? []).length);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          contractKind: "manutencao",
          monthlyCents: Math.round(monthlyReais * 100),
          indexName,
          status,
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
        setClientName("");
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(c: MaintenanceContract) {
    const next = c.status === "ativo" ? "rascunho" : "ativo";
    await fetch(`/api/maintenance/${c.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    await loadAll();
  }

  async function applyReadjust(c: MaintenanceContract, pct: number, idxName: string) {
    if (
      !confirm(
        `Aplicar reajuste de ${pct.toFixed(2)}% (${idxName}) na mensalidade de ${c.clientName}?`
      )
    )
      return;
    await fetch(`/api/maintenance/${c.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applyReadjustPct: pct, indexName: idxName }),
    });
    await loadAll();
  }

  const activeCount = contracts.filter((c) => c.status === "ativo").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel">
            <Link href="/crm" className="hover:text-signal">
              CRM
            </Link>{" "}
            / Manutenção mensal
          </div>
          <p className="label-mono mt-2 text-signal">Receita recorrente</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Manutenção &amp; contratos
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-steel">
            Transforme propostas em contratos de manutenção, acompanhe mensalidades e escolha o
            reajuste com segurança comparando IPCA, IGP-M e INPC.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Criar contrato
        </button>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="label-mono">Contratos ativos</div>
          <div className="mt-2 font-display text-2xl font-bold text-white">
            {String(activeCount).padStart(2, "0")}
          </div>
          <div className="mt-1 text-xs text-steel">{contracts.length} na carteira</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Receita mensal</div>
          <div className="mt-2 font-display text-2xl font-bold text-armed">
            {formatBRL(monthlyActiveCents)}
          </div>
          <div className="mt-1 text-xs text-steel">contratos ativos</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Reajustes próximos</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber">
            {String(alertsCount).padStart(2, "0")}
          </div>
          <div className="mt-1 text-xs text-steel">aviso com 30 dias de antecedência</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Minutas</div>
          <div className="mt-2 font-display text-2xl font-bold text-signal">
            {String(contracts.length).padStart(2, "0")}
          </div>
          <div className="mt-1 text-xs text-steel">documentos vinculados</div>
        </div>
      </section>

      {/* Economic Indices Comparison */}
      {comparison && (
        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="label-mono text-signal">Comparativo de índices oficiais (BCB / SGS)</p>
              <h2 className="mt-1 font-display text-base font-semibold text-white">
                Acumulado 12 meses ({comparison.periodStart} a {comparison.periodEnd})
              </h2>
            </div>
            <span className="chip border-armed/40 bg-armed/15 text-armed">
              Menor índice atual: {comparison.lowest}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {comparison.results.map((r) => (
              <div
                key={r.indexName}
                className={`rounded-xl border p-4 ${
                  r.indexName === comparison.lowest
                    ? "border-armed/50 bg-armed/[0.06]"
                    : "border-line/70 bg-navy/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-white">{r.indexName}</span>
                  <span className="font-mono text-[10px] text-steel">{r.publisher}</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <TrendingUp className="h-4 w-4 text-signal" />
                  <span className="font-mono text-xl font-bold text-white">
                    {r.accumulatedPct.toFixed(3)}%
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-steel">Fonte: {r.source}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Portfolio Table */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line/60 px-5 py-4">
          <div>
            <p className="label-mono">Sua carteira</p>
            <h2 className="font-display text-lg font-semibold text-white">
              Contratos de manutenção
            </h2>
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="btn text-xs">
            <Plus className="h-3.5 w-3.5" />
            Novo contrato
          </button>
        </div>

        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line/70 bg-abyss2/60 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="px-4 py-3">Cliente / contrato</th>
                <th className="px-4 py-3">Mensalidade</th>
                <th className="px-4 py-3">Índice</th>
                <th className="px-4 py-3">Projeção</th>
                <th className="px-4 py-3">Próximo reajuste</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/40">
              {contracts.map((c) => (
                <tr key={c.id} className="transition hover:bg-navy2/40">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-white">{c.clientName}</div>
                    <div className="text-[11px] text-steel">
                      {c.title} {c.proposalNumber ? `· ${c.proposalNumber}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-white">
                    {formatBRL(c.monthlyCents)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="chip">{c.indexName}</span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-signal">
                    {c.projectedCents
                      ? `${formatBRL(c.projectedCents)} (+${c.accumulatedPct.toFixed(2)}%)`
                      : "—"}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-steel">
                    {formatDateBR(c.nextReadjustAt)}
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
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleStatus(c)}
                        className="btn px-2.5 py-1 text-[11px]"
                      >
                        <Check className="h-3 w-3 text-armed" />
                        {c.status === "ativo" ? "Pausar" : "Ativar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyReadjust(c, c.accumulatedPct, c.indexName)}
                        className="btn px-2.5 py-1 text-[11px]"
                      >
                        <RefreshCw className="h-3 w-3 text-signal" />
                        Reajustar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="card w-full max-w-lg space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Novo contrato de manutenção
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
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
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label-mono mb-1 block">Mensalidade (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={monthlyReais}
                  onChange={(e) => setMonthlyReais(Number(e.target.value))}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Índice</label>
                <select
                  value={indexName}
                  onChange={(e) => setIndexName(e.target.value)}
                  className="field"
                >
                  <option value="IPCA">IPCA</option>
                  <option value="IGP-M">IGP-M</option>
                  <option value="INPC">INPC</option>
                </select>
              </div>
              <div>
                <label className="label-mono mb-1 block">Situação</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="field"
                >
                  <option value="ativo">Ativo</option>
                  <option value="rascunho">Rascunho</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Salvando..." : "Criar contrato"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
