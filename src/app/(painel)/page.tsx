import Link from "next/link";
import { FollowUpItem } from "@/components/FollowUpItem";
import { Kpi, PageHeader, SectionHeader, StageChip } from "@/components/ui";
import { getDashboard, getSettings, listServiceOrders } from "@/lib/data";
import { brl, num, shortDate, shortDateTime, STAGES } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function PainelPage() {
  const [dash, cfg, osList] = await Promise.all([getDashboard(), getSettings(), listServiceOrders()]);

  const stageRows = STAGES.map((s) => {
    const rows = dash.proposals.filter((p) => p.stage === s.id);
    const total = rows.reduce((acc, p) => acc + Number(p.value || 0), 0);
    return { ...s, count: rows.length, total };
  });
  const maxValue = Math.max(...stageRows.map((r) => r.total), 1);

  const stalledHint = dash.stalledProposals[0];

  return (
    <>
      <PageHeader
        chip="Central comercial"
        title="Propostas e CRM da Cipriano Tech & Security"
        description={`Timbrado oficial, três formatos de proposta, geração assistida por IA, PDF em A4 e controle de funil com lembretes de follow-up. ${cfg.businessHours}.`}
        actions={
          <>
            <Link className="btn btn-primary" href="/propostas/nova">
              Gerar proposta em 60s
            </Link>
            <Link className="btn" href="/crm">
              Abrir CRM
            </Link>
          </>
        }
      />

      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        <Kpi
          label="Pipeline aberto"
          value={brl(dash.pipelineValue)}
          hint={`${dash.open.length} propostas ativas`}
          tone="signal"
        />
        <Kpi
          label="Ganho acumulado"
          value={brl(dash.wonValue)}
          hint={`${dash.won.length} contratos fechados`}
        />
        <Kpi
          label="Taxa de conversão"
          value={`${num(dash.conversion, 0)}%`}
          hint={`${dash.won.length + dash.lost.length} negócios encerrados`}
        />
        <Kpi
          label="Ticket médio"
          value={brl(dash.ticketAverage)}
          hint={`${dash.proposals.length} documentos emitidos`}
        />
        <Kpi
          label="Follow-ups atrasados"
          value={String(dash.overdueCount)}
          hint={`${dash.stalledCount} propostas sem movimento há 5+ dias`}
          tone="alarm"
        />
        <Link
          className="rounded-xl border border-line/60 bg-abyss2/40 p-3 transition hover:border-signal/50"
          href="/os"
        >
          <div className="label-mono">Ordens de serviço</div>
          <div className="mt-1 font-display text-[20px] font-semibold text-white">
            {osList.filter((o) => !["concluida", "cancelada"].includes(o.status)).length}
          </div>
          <div className="mt-0.5 text-[10.5px] text-steel">campo e orçamentos</div>
        </Link>
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {/* Foco de hoje */}
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="label-mono text-signal">Foco de hoje</div>
                <h2 className="font-display text-[15px] font-semibold text-white">
                  Onde o dinheiro está parado
                </h2>
              </div>
              <Link className="btn py-1 text-[11px]" href="/crm">
                ver funil
              </Link>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div
                className="rounded-lg border p-2.5"
                style={{ borderColor: "#FF3B5C55", background: "#FF3B5C0d" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-silver">Lembretes vencidos</span>
                  <span className="font-mono text-[10px]" style={{ color: "#FF3B5C" }}>
                    {dash.overdueCount}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {dash.overdueSamples.map((f) => {
                    const p = dash.proposals.find((x) => x.id === f.proposalId);
                    return (
                      <p key={f.id} className="truncate text-[10.5px] text-steel">
                        {p?.clientName ?? "—"} · {shortDate(f.dueAt)}
                      </p>
                    );
                  })}
                  {dash.overdueCount === 0 && (
                    <p className="truncate text-[10.5px] text-steel">nenhum lembrete vencido</p>
                  )}
                </div>
              </div>

              <div
                className="rounded-lg border p-2.5"
                style={{ borderColor: "#FFB02055", background: "#FFB0200d" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-silver">Validade vencida</span>
                  <span className="font-mono text-[10px]" style={{ color: "#FFB020" }}>
                    {dash.validExpiredCount}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {dash.validExpiredSamples.map((p) => (
                    <p key={p.id} className="truncate text-[10.5px] text-steel">
                      {p.clientName} · {p.validityDays} dias
                    </p>
                  ))}
                  {dash.validExpiredCount === 0 && (
                    <p className="truncate text-[10.5px] text-steel">todas dentro da validade</p>
                  )}
                </div>
              </div>

              <div
                className="rounded-lg border p-2.5"
                style={{ borderColor: "#2F80FF55", background: "#2F80FF0d" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-silver">
                    Sem movimento (5+ dias)
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: "#2F80FF" }}>
                    {dash.stalledCount}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {dash.stalledSamples.map((p) => (
                    <p key={p.id} className="truncate text-[10.5px] text-steel">
                      {p.clientName} · {shortDate(p.lastActivityAt ?? p.createdAt)}
                    </p>
                  ))}
                  {dash.stalledCount === 0 && (
                    <p className="truncate text-[10.5px] text-steel">funil em movimento</p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Funil */}
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="label-mono">Funil comercial</div>
                <h2 className="font-display text-[15px] font-semibold text-white">
                  Distribuição por etapa
                </h2>
              </div>
              <span className="font-mono text-[10px] text-steel">arraste os cards no CRM</span>
            </div>
            <div className="mt-3 space-y-2">
              {stageRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[130px_minmax(0,1fr)_92px] items-center gap-2"
                >
                  <span className="truncate text-[11.5px] text-silver">{row.label}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-navy/60">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(3, (row.total / maxValue) * 100)}%`,
                        background: row.color,
                      }}
                    />
                  </div>
                  <span className="text-right font-mono text-[10.5px] text-steel">
                    {row.count} · {brl(row.total)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Últimas propostas */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 pb-2">
              <div>
                <div className="label-mono">Documentos recentes</div>
                <h2 className="font-display text-[15px] font-semibold text-white">
                  Últimas propostas
                </h2>
              </div>
              <Link className="btn py-1 text-[11px]" href="/propostas">
                todas
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[12px]">
                <thead>
                  <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                    <th className="px-4 py-2">Número</th>
                    <th className="px-4 py-2">Cliente</th>
                    <th className="px-4 py-2">Tipo</th>
                    <th className="px-4 py-2 text-right">Valor</th>
                    <th className="px-4 py-2">Etapa</th>
                    <th className="px-4 py-2">Próxima ação</th>
                  </tr>
                </thead>
                <tbody>
                  {dash.recent.map((p) => (
                    <tr key={p.id} className="row-hover border-t border-line/40 text-silver">
                      <td className="px-4 py-2 font-mono text-[10px] text-signal">
                        <Link href={`/propostas/${p.id}`}>{p.number}</Link>
                      </td>
                      <td className="px-4 py-2">
                        <Link className="hover:text-signal" href={`/propostas/${p.id}`}>
                          {p.clientName}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-[11px] text-steel">
                        {p.type.replace("_", " / ")}
                      </td>
                      <td className="px-4 py-2 text-right font-medium">{brl(p.value)}</td>
                      <td className="px-4 py-2">
                        <StageChip stage={p.stage} />
                      </td>
                      <td className="px-4 py-2 text-[10.5px] text-steel">
                        {p.nextActionDue ? shortDateTime(p.nextActionDue) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="space-y-3">
          {/* Agenda de vendas */}
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <div className="label-mono text-signal">Sua agenda de vendas</div>
              <span className="chip">{dash.followUps.length} abertos</span>
            </div>
            <div className="mt-2">
              <div className="space-y-2">
                {dash.followUps.slice(0, 3).map((f) => {
                  const p = dash.proposals.find((x) => x.id === f.proposalId);
                  return (
                    <FollowUpItem
                      key={f.id}
                      id={f.id}
                      proposalId={f.proposalId}
                      clientName={p?.clientName ?? "—"}
                      number={p?.number ?? "—"}
                      title={f.title}
                      overdue={f.dueAt.getTime() < dash.now.getTime()}
                    />
                  );
                })}
                {dash.followUps.length === 0 && (
                  <p className="text-[11.5px] text-steel">Nenhum follow-up em aberto.</p>
                )}
              </div>
            </div>
            <Link className="btn mt-2 w-full py-1 text-[11px]" href="/crm">
              Gerenciar follow-ups
            </Link>
          </section>

          {/* Identidade */}
          <section className="card p-4">
            <div className="label-mono">Identidade aplicada</div>
            <h2 className="font-display text-[15px] font-semibold text-white">
              Papel timbrado oficial
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
              Cabeçalho navy com assinatura completa, filete ciano, tabelas técnicas e rodapé com
              CREA, CNPJ e contatos.
            </p>
            <div className="mt-3 flex overflow-hidden rounded-lg border border-line/60">
              <div className="h-9 flex-1" style={{ background: "#0A192F" }} title="Navy profundo #0A192F" />
              <div className="h-9 flex-1" style={{ background: "#00E5FF" }} title="Ciano sinal #00E5FF" />
              <div className="h-9 flex-1" style={{ background: "#2F80FF" }} title="Azul rede #2F80FF" />
              <div className="h-9 flex-1" style={{ background: "#C6D2E0" }} title="Prata #C6D2E0" />
              <div className="h-9 flex-1" style={{ background: "#FFB020" }} title="Âmbar cerca #FFB020" />
            </div>
            <div className="mt-2 grid gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-steel">
              <span>Space Grotesk · display</span>
              <span>IBM Plex Sans · texto</span>
              <span>IBM Plex Mono · dados técnicos</span>
            </div>
            <Link className="btn mt-3 w-full py-1 text-[11px]" href="/configuracoes">
              Editar dados do timbrado
            </Link>
          </section>

          {/* Automações */}
          <section className="card p-4">
            <div className="label-mono text-signal">Otimização de tempo</div>
            <h2 className="font-display text-[15px] font-semibold text-white">
              O que já está automatizado
            </h2>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-steel">
              <li>
                <b className="text-silver">Briefing em 60s:</b> 4 atalhos + leitura de texto livre do
                WhatsApp.
              </li>
              <li>
                <b className="text-silver">Catálogo:</b> item, especificação e preço entram sem
                redigitar.
              </li>
              <li>
                <b className="text-silver">Biblioteca de cláusulas:</b> normas, SLA, LGPD,
                aterramento e ART prontos.
              </li>
              <li>
                <b className="text-silver">Duplicar + editar:</b> proposta nova a partir da anterior
                em 2 cliques.
              </li>
              <li>
                <b className="text-silver">PDF A4:</b> timbrado oficial sem montar documento no
                Word.
              </li>
            </ul>
          </section>

          {/* Rotina */}
          <section className="card p-4">
            <div className="label-mono text-signal">Rotina para não perder feedback</div>
            <ol className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-steel">
              <li>
                <b className="text-silver">1.</b> Enviou? Mova para “Proposta enviada” — o CRM já
                agenda D+2.
              </li>
              <li>
                <b className="text-silver">2.</b> D+2: confirme recebimento e pergunte quem decide.
              </li>
              <li>
                <b className="text-silver">3.</b> D+5: envie um dado novo (cronograma, laudo, ART).
              </li>
              <li>
                <b className="text-silver">4.</b> D+10: proponha reunião de ajuste de escopo.
              </li>
              <li>
                <b className="text-silver">5.</b> Fechou ou perdeu? Registre o motivo e arquive.
              </li>
            </ol>
            {stalledHint && (
              <p className="mt-3 border-t border-line/50 pt-2 text-[10.5px] text-steel">
                Parado há mais tempo:{" "}
                <Link className="text-signal hover:underline" href={`/propostas/${stalledHint.id}`}>
                  {stalledHint.number}
                </Link>
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
