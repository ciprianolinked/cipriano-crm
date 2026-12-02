"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import {
  formatBRL,
  formatDateBR,
  getStageMeta,
  addDays,
  PROPOSAL_TYPES,
} from "@/lib/format";

interface ProposalRow {
  id: string;
  number: string;
  type: string;
  status: string;
  archived: boolean;
  clientName: string;
  contact: string;
  totalCents: number;
  issuedAt: string;
  validityDays: number;
  nextActionNote: string | null;
  items: Array<{ desc: string }>;
}

function ProposalsListInner() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("tipo") ?? "all";
  const [typeFilter, setTypeFilter] = useState(initialType);
  const [query, setQuery] = useState("");
  const [proposals, setProposals] = useState<ProposalRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTypeFilter(searchParams.get("tipo") ?? "all");
  }, [searchParams]);

  useEffect(() => {
    fetch("/api/proposals")
      .then((r) => r.json())
      .then((d) => setProposals(d.proposals ?? []))
      .finally(() => setLoading(false));
  }, []);

  const active = proposals.filter((p) => !p.archived);
  const filtered = active.filter((p) => {
    if (typeFilter !== "all" && p.type !== typeFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        p.number.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        (p.contact ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalEmitted = active.reduce((acc, p) => acc + p.totalCents, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-mono text-signal">Documentos</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Propostas comerciais</h1>
          <p className="mt-1 text-sm text-steel">
            {active.length} documentos · {formatBRL(totalEmitted)} em valor emitido. Edite, duplique
            e baixe em PDF A4.
          </p>
        </div>
        <Link href="/propostas/nova" className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Nova proposta
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className={`btn py-1.5 text-xs ${
              typeFilter === "all" ? "border-signal/60 bg-signal/15 text-white" : ""
            }`}
          >
            Todos os formatos
          </button>
          {PROPOSAL_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTypeFilter(t.key)}
              className={`btn py-1.5 text-xs ${
                typeFilter === t.key ? "border-signal/60 bg-signal/15 text-white" : ""
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-steel" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar número, cliente ou contato..."
            className="field pl-9 text-xs"
          />
        </div>
      </div>

      {/* Table */}
      <section className="card overflow-hidden">
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line/70 bg-abyss2/60 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="px-4 py-3">Número</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Formato</th>
                <th className="px-4 py-3">Etapa</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3">Emissão</th>
                <th className="px-4 py-3">Validade</th>
                <th className="px-4 py-3">Próxima ação</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/40">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-steel">
                    Carregando propostas...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-steel">
                    Nenhuma proposta encontrada neste filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const st = getStageMeta(p.status);
                  const validUntil = addDays(new Date(p.issuedAt), p.validityDays || 15);
                  const isMaintenance = p.items?.some((i) =>
                    i.desc.toLowerCase().includes("manutenção")
                  );
                  return (
                    <tr key={p.id} className="transition hover:bg-navy2/40">
                      <td className="px-4 py-3.5 font-mono font-semibold text-signal">
                        <Link href={`/propostas/${p.id}`} className="hover:underline">
                          {p.number}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/propostas/${p.id}`}
                          className="font-medium text-white hover:underline"
                        >
                          {p.clientName}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-steel">
                          {p.contact && <span>{p.contact}</span>}
                          {isMaintenance && (
                            <span className="chip border-signal/30 bg-signal/10 text-signal">
                              Manutenção mensal
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-silver">{p.type}</td>
                      <td className="px-4 py-3.5">
                        <span className={`chip border ${st.badge}`}>{st.shortLabel}</span>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-white">
                        {formatBRL(p.totalCents)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-steel">
                        {formatDateBR(p.issuedAt)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-steel">
                        {formatDateBR(validUntil)}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3.5 text-silver/80">
                        {p.nextActionNote || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/propostas/${p.id}`}
                          className="btn px-2.5 py-1 text-[11.5px]"
                        >
                          Abrir / reformular
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Format Guide Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PROPOSAL_TYPES.map((t) => {
          const count = active.filter((p) => p.type === t.key).length;
          return (
            <div key={t.key} className="card p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-white">{t.label}</h3>
                <span className="chip border-signal/35 bg-signal/10 text-signal">{count}</span>
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-steel">
                {t.pages}
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-silver/80">{t.desc}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export default function PropostasPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-steel">Carregando...</div>}>
      <ProposalsListInner />
    </Suspense>
  );
}
