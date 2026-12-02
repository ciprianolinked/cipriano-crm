"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, ArrowUpRight } from "lucide-react";
import {
  formatBRL,
  formatDateBR,
  formatShortDateTimeBR,
  getStageMeta,
  PROPOSAL_STAGES,
  addDays,
  daysBetween,
} from "@/lib/format";

interface DashboardProps {
  initialProposals: Array<{
    id: string;
    number: string;
    type: string;
    status: string;
    archived: boolean;
    clientName: string;
    totalCents: number;
    issuedAt: string;
    validityDays: number;
    nextActionAt: string | null;
    nextActionNote: string | null;
    updatedAt: string;
  }>;
  initialActivities: Array<{
    id: string;
    proposalId: string | null;
    proposalNumber: string | null;
    clientName: string;
    title: string;
    dueAt: string;
    done: boolean;
  }>;
  openOsCount: number;
  hours: string;
}

export function DashboardClient({
  initialProposals,
  initialActivities,
  openOsCount,
  hours,
}: DashboardProps) {
  const [activities, setActivities] = useState(initialActivities);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const now = new Date();
  const activeProposals = initialProposals.filter((p) => !p.archived);
  const openProposals = activeProposals.filter(
    (p) => p.status !== "ganho" && p.status !== "perdido"
  );
  const wonProposals = activeProposals.filter((p) => p.status === "ganho");
  const lostProposals = activeProposals.filter((p) => p.status === "perdido");
  const closedCount = wonProposals.length + lostProposals.length;

  const pipelineCents = openProposals.reduce((sum, p) => sum + p.totalCents, 0);
  const wonCents = wonProposals.reduce((sum, p) => sum + p.totalCents, 0);
  const conversionRate = closedCount > 0 ? Math.round((wonProposals.length / closedCount) * 100) : 0;
  const totalEmittedCents = activeProposals.reduce((sum, p) => sum + p.totalCents, 0);
  const avgTicketCents =
    activeProposals.length > 0 ? Math.round(totalEmittedCents / activeProposals.length) : 0;

  const openActivities = activities.filter((a) => !a.done);
  const overdueActivities = openActivities.filter((a) => new Date(a.dueAt) < now);

  const expiredValidityProposals = openProposals.filter((p) => {
    const exp = addDays(new Date(p.issuedAt), p.validityDays || 15);
    return exp < now;
  });

  const staleProposals = openProposals.filter((p) => {
    const days = daysBetween(new Date(p.updatedAt), now);
    return days >= 5;
  });

  const maxStageValue = Math.max(
    1,
    ...PROPOSAL_STAGES.map((stage) =>
      activeProposals
        .filter((p) => p.status === stage.key)
        .reduce((sum, p) => sum + p.totalCents, 0)
    )
  );

  async function markActivityDone(id: string) {
    setCompletingId(id);
    try {
      const res = await fetch("/api/activities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, done: true }),
      });
      if (res.ok) {
        setActivities((prev) => prev.map((a) => (a.id === id ? { ...a, done: true } : a)));
      }
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="card relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-signal/10 blur-3xl" />
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
          <div className="max-w-2xl">
            <div className="label-mono text-signal">Central comercial</div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Propostas e CRM da Cipriano Tech &amp; Security
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-silver/85">
              Timbrado oficial, três formatos de proposta, geração assistida por IA, PDF em A4 e
              controle de funil com lembretes de follow-up.{" "}
              <span className="text-steel">{hours}.</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/propostas/nova" className="btn btn-primary">
              Gerar proposta em 60s
            </Link>
            <Link href="/crm" className="btn">
              Abrir CRM
            </Link>
          </div>
        </div>
      </section>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="card p-4">
          <div className="label-mono">Pipeline aberto</div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {formatBRL(pipelineCents)}
          </div>
          <div className="mt-1 text-xs text-steel">{openProposals.length} propostas ativas</div>
        </div>

        <div className="card p-4">
          <div className="label-mono">Ganho acumulado</div>
          <div className="mt-2 font-display text-xl font-bold text-armed">
            {formatBRL(wonCents)}
          </div>
          <div className="mt-1 text-xs text-steel">{wonProposals.length} contratos fechados</div>
        </div>

        <div className="card p-4">
          <div className="label-mono">Taxa de conversão</div>
          <div className="mt-2 font-display text-xl font-bold text-signal">{conversionRate}%</div>
          <div className="mt-1 text-xs text-steel">{closedCount} negócios encerrados</div>
        </div>

        <div className="card p-4">
          <div className="label-mono">Ticket médio</div>
          <div className="mt-2 font-display text-xl font-bold text-white">
            {formatBRL(avgTicketCents)}
          </div>
          <div className="mt-1 text-xs text-steel">
            {activeProposals.length} documentos emitidos
          </div>
        </div>

        <div className="card p-4">
          <div className="label-mono">Follow-ups atrasados</div>
          <div className="mt-2 font-display text-xl font-bold text-alarm">
            {overdueActivities.length}
          </div>
          <div className="mt-1 text-xs text-steel">
            {staleProposals.length} propostas sem movimento há 5+ dias
          </div>
        </div>

        <Link href="/os" className="card block p-4 transition hover:border-signal/50">
          <div className="label-mono">Ordens de serviço</div>
          <div className="mt-2 font-display text-xl font-bold text-white">{openOsCount}</div>
          <div className="mt-1 text-xs text-steel">campo e orçamentos</div>
        </Link>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Foco de hoje */}
          <section className="card p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="label-mono text-amber">Foco de hoje</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-white">
                  Onde o dinheiro está parado
                </h2>
              </div>
              <Link href="/crm" className="text-xs font-medium text-signal hover:underline">
                ver funil
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-alarm/30 bg-alarm/[0.06] p-3.5">
                <div className="flex items-center justify-between text-xs font-medium text-alarm">
                  <span>Lembretes vencidos</span>
                  <span className="font-mono text-sm font-bold">{overdueActivities.length}</span>
                </div>
                <p className="mt-2 truncate text-[11.5px] text-silver/85">
                  {overdueActivities[0]
                    ? `${overdueActivities[0].clientName} · ${formatDateBR(overdueActivities[0].dueAt)}`
                    : "Nenhum lembrete vencido"}
                </p>
              </div>

              <div className="rounded-xl border border-amber/30 bg-amber/[0.06] p-3.5">
                <div className="flex items-center justify-between text-xs font-medium text-amber">
                  <span>Validade vencida</span>
                  <span className="font-mono text-sm font-bold">
                    {expiredValidityProposals.length}
                  </span>
                </div>
                <p className="mt-2 truncate text-[11.5px] text-silver/85">
                  {expiredValidityProposals[0]
                    ? `${expiredValidityProposals[0].clientName} · ${expiredValidityProposals[0].validityDays} dias`
                    : "Todas dentro da validade"}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-navy/50 p-3.5">
                <div className="flex items-center justify-between text-xs font-medium text-signal">
                  <span>Sem movimento (5+ dias)</span>
                  <span className="font-mono text-sm font-bold">{staleProposals.length}</span>
                </div>
                <p className="mt-2 truncate text-[11.5px] text-silver/85">
                  {staleProposals[0]
                    ? `${staleProposals[0].clientName} · ${formatDateBR(staleProposals[0].updatedAt)}`
                    : "Pipeline em dia"}
                </p>
              </div>
            </div>
          </section>

          {/* Funil comercial */}
          <section className="card p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="label-mono">Funil comercial</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-white">
                  Distribuição por etapa
                </h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                arraste os cards no CRM
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {PROPOSAL_STAGES.map((stage) => {
                const list = activeProposals.filter((p) => p.status === stage.key);
                const sum = list.reduce((acc, p) => acc + p.totalCents, 0);
                const pct = Math.max(list.length > 0 ? 4 : 0, Math.round((sum / maxStageValue) * 100));

                return (
                  <div key={stage.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-silver">{stage.label}</span>
                      <span className="font-mono text-steel">
                        {list.length} · <span className="text-white">{formatBRL(sum)}</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-abyss2">
                      <div
                        className={`h-full rounded-full transition-all ${stage.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Documentos recentes */}
          <section className="card p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="label-mono">Documentos recentes</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-white">
                  Últimas propostas
                </h2>
              </div>
              <Link href="/propostas" className="text-xs font-medium text-signal hover:underline">
                todas
              </Link>
            </div>

            <div className="mt-4 overflow-x-auto scroll-thin">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line/70 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                    <th className="pb-2.5 pr-3">Número</th>
                    <th className="pb-2.5 pr-3">Cliente</th>
                    <th className="pb-2.5 pr-3">Tipo</th>
                    <th className="pb-2.5 pr-3">Valor</th>
                    <th className="pb-2.5 pr-3">Etapa</th>
                    <th className="pb-2.5">Próxima ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/40">
                  {activeProposals.slice(0, 6).map((p) => {
                    const st = getStageMeta(p.status);
                    return (
                      <tr key={p.id} className="transition hover:bg-navy2/40">
                        <td className="py-3 pr-3 font-mono text-[11.5px] font-medium text-signal">
                          <Link href={`/propostas/${p.id}`} className="hover:underline">
                            {p.number}
                          </Link>
                        </td>
                        <td className="max-w-[240px] truncate py-3 pr-3 font-medium text-white">
                          <Link href={`/propostas/${p.id}`} className="hover:underline">
                            {p.clientName}
                          </Link>
                        </td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-steel">{p.type}</td>
                        <td className="py-3 pr-3 font-mono text-white">
                          {formatBRL(p.totalCents)}
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`chip border ${st.badge}`}>{st.shortLabel}</span>
                        </td>
                        <td className="py-3 font-mono text-[11px] text-steel">
                          {p.nextActionAt ? formatShortDateTimeBR(p.nextActionAt) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Sua agenda de vendas */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <p className="label-mono text-signal">Sua agenda de vendas</p>
              <span className="chip border-signal/35 bg-signal/10 text-signal">
                {openActivities.length} abertos
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {openActivities.length === 0 ? (
                <div className="rounded-xl border border-line/60 bg-navy/40 p-3.5 text-xs text-steel">
                  Nenhum follow-up pendente no momento.
                </div>
              ) : (
                openActivities.slice(0, 4).map((act) => {
                  const isLate = new Date(act.dueAt) < now;
                  return (
                    <div
                      key={act.id}
                      className="rounded-xl border border-line/70 bg-navy/50 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white">
                          {act.clientName}
                        </span>
                        {isLate && (
                          <span className="chip border-alarm/40 bg-alarm/15 text-alarm">
                            atrasado
                          </span>
                        )}
                      </div>
                      {act.proposalNumber && (
                        <div className="mt-1 font-mono text-[10.5px] text-signal">
                          {act.proposalNumber}
                        </div>
                      )}
                      <p className="mt-1.5 text-xs leading-relaxed text-silver/85">{act.title}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={completingId === act.id}
                          onClick={() => markActivityDone(act.id)}
                          className="btn px-2.5 py-1 text-[11px]"
                        >
                          <Check className="h-3.5 w-3.5 text-armed" />
                          concluir
                        </button>
                        {act.proposalId && (
                          <Link
                            href={`/propostas/${act.proposalId}`}
                            className="btn px-2.5 py-1 text-[11px]"
                          >
                            abrir
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <Link href="/crm" className="btn mt-4 w-full text-xs">
              Gerenciar follow-ups
            </Link>
          </section>

          {/* Identidade aplicada */}
          <section className="card p-5">
            <p className="label-mono">Identidade aplicada</p>
            <h2 className="mt-1 font-display text-base font-semibold text-white">
              Papel timbrado oficial
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-silver/80">
              Cabeçalho navy com assinatura completa, filete ciano, tabelas técnicas e rodapé com
              CREA, CNPJ e contatos.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip">Space Grotesk · display</span>
              <span className="chip">IBM Plex Sans · texto</span>
              <span className="chip">IBM Plex Mono · dados técnicos</span>
            </div>
            <Link href="/configuracoes" className="btn mt-4 w-full text-xs">
              Editar dados do timbrado
            </Link>
          </section>

          {/* Otimização de tempo */}
          <section className="card p-5">
            <p className="label-mono">Otimização de tempo</p>
            <h2 className="mt-1 font-display text-base font-semibold text-white">
              O que já está automatizado
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-silver/85">
              <li>
                <b className="text-white">Briefing em 60s:</b> 4 atalhos + leitura de texto livre
                do WhatsApp.
              </li>
              <li>
                <b className="text-white">Catálogo:</b> item, especificação e preço entram sem
                redigitar.
              </li>
              <li>
                <b className="text-white">Biblioteca de cláusulas:</b> normas, SLA, LGPD,
                aterramento e ART prontos.
              </li>
              <li>
                <b className="text-white">Duplicar + editar:</b> proposta nova a partir da anterior
                em 2 cliques.
              </li>
              <li>
                <b className="text-white">PDF A4:</b> timbrado oficial sem montar documento no
                Word.
              </li>
            </ul>
          </section>

          {/* Rotina para não perder feedback */}
          <section className="card p-5">
            <p className="label-mono text-armed">Rotina para não perder feedback</p>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-silver/85">
              <li>
                <b className="font-mono text-signal">1.</b> Enviou? Mova para “Proposta enviada” —
                o CRM já agenda D+2.
              </li>
              <li>
                <b className="font-mono text-signal">2.</b> D+2: confirme recebimento e pergunte
                quem decide.
              </li>
              <li>
                <b className="font-mono text-signal">3.</b> D+5: envie um dado novo (cronograma,
                laudo, ART).
              </li>
              <li>
                <b className="font-mono text-signal">4.</b> D+10: proponha reunião de ajuste de
                escopo.
              </li>
              <li>
                <b className="font-mono text-signal">5.</b> Fechou ou perdeu? Registre o motivo e
                arquive.
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
