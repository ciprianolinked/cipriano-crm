import Link from "next/link";
import { EmptyState, Kpi, PageHeader } from "@/components/ui";
import { listServiceOrders } from "@/lib/data";
import { brl, shortDateTime } from "@/lib/domain";

export const dynamic = "force-dynamic";

const STATUS_META: Record<string, { label: string; color: string }> = {
  aberta: { label: "Aberta", color: "#7D93AD" },
  em_campo: { label: "Em campo", color: "#2F80FF" },
  aguardando_orcamento: { label: "Aguardando orçamento", color: "#FFB020" },
  aguardando_aprovacao: { label: "Aguardando aprovação", color: "#FFB020" },
  concluida: { label: "Concluída", color: "#35E39A" },
  cancelada: { label: "Cancelada", color: "#FF3B5C" },
};

export default async function OrdensServicoPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const all = await listServiceOrders();
  const filtered = status ? all.filter((o) => o.status === status) : all;

  const abertas = all.filter((o) => ["aberta", "em_campo"].includes(o.status));
  const emCampo = all.filter((o) => o.status === "em_campo");
  const aguardandoOrc = all.filter((o) => o.status === "aguardando_orcamento");
  const carteira = all
    .filter((o) => !["concluida", "cancelada"].includes(o.status))
    .reduce((acc, o) => acc + Number(o.partsValue || 0) + Number(o.laborValue || 0), 0);
  const orcamentos = all.filter((o) => o.budgetProposalId);
  const orcamentosValor = orcamentos.reduce(
    (acc, o) => acc + Number(o.partsValue || 0) + Number(o.laborValue || 0),
    0,
  );

  return (
    <>
      <PageHeader
        chip="Operação em campo"
        title="Ordens de serviço"
        description="Controle a execução técnica do começo ao fim. Quando a OS exigir peças ou mão de obra extra, o orçamento é gerado automaticamente como proposta e fica vinculado à OS para correção."
        actions={
          <Link className="btn btn-primary" href="/os/nova">
            ＋ Nova OS
          </Link>
        }
      />

      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi label="OS em aberto" value={String(abertas.length)} hint={`${emCampo.length} em campo`} />
        <Kpi
          label="Aguardando orçamento"
          value={String(aguardandoOrc.length)}
          hint="precisam de proposta"
          tone="amber"
        />
        <Kpi label="Carteira em aberto" value={brl(carteira)} hint="peças + mão de obra" tone="signal" />
        <Kpi
          label="Orçamentos vinculados"
          value={String(orcamentos.length)}
          hint={`${brl(orcamentosValor)} emitidos`}
        />
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link className={`btn py-1.5 text-[11px] ${!status ? "btn-primary" : ""}`} href="/os">
          Todas
        </Link>
        {Object.entries(STATUS_META).map(([id, meta]) => (
          <Link
            key={id}
            className={`btn py-1.5 text-[11px] ${status === id ? "btn-primary" : ""}`}
            href={`/os?status=${id}`}
          >
            {meta.label} ({all.filter((o) => o.status === id).length})
          </Link>
        ))}
      </div>

      <div className="mt-4">
        {filtered.length === 0 ? (
          <EmptyState
            title="Nenhuma OS neste filtro."
            description="Abra uma nova ordem de serviço ou ajuste os filtros acima."
            action={
              <Link className="btn btn-primary" href="/os/nova">
                ＋ Nova OS
              </Link>
            }
          />
        ) : (
          <section className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-[12px]">
                <thead>
                  <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                    <th className="px-4 py-2">OS</th>
                    <th className="px-4 py-2">Cliente</th>
                    <th className="px-4 py-2">Tipo</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Agendada</th>
                    <th className="px-4 py-2 text-right">Carteira</th>
                    <th className="px-4 py-2">Orçamento</th>
                    <th className="px-4 py-2 text-right">Abrir</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => {
                    const meta = STATUS_META[o.status] ?? STATUS_META.aberta;
                    return (
                      <tr key={o.id} className="row-hover border-t border-line/40 text-silver">
                        <td className="px-4 py-2 font-mono text-[10px] text-signal">{o.number}</td>
                        <td className="px-4 py-2">
                          {o.clientName}
                          {o.location && (
                            <div className="text-[10px] text-steel">{o.location}</div>
                          )}
                        </td>
                        <td className="px-4 py-2 text-[11px] text-steel">{o.kind}</td>
                        <td className="px-4 py-2">
                          <span className="chip" style={{ borderColor: `${meta.color}66`, color: meta.color }}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-[11px] text-steel">
                          {o.scheduledAt ? shortDateTime(o.scheduledAt) : "—"}
                        </td>
                        <td className="px-4 py-2 text-right font-medium">
                          {brl(Number(o.partsValue || 0) + Number(o.laborValue || 0))}
                        </td>
                        <td className="px-4 py-2">
                          {o.budgetProposalId ? (
                            <Link
                              className="font-mono text-[10px] text-signal hover:underline"
                              href={`/propostas/${o.budgetProposalId}`}
                            >
                              proposta
                            </Link>
                          ) : (
                            <span className="text-[11px] text-steel">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Link className="btn py-1 text-[10.5px]" href={`/os/${o.id}`}>
                            Abrir
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      <p className="mt-4 rounded-lg border border-line/60 bg-navy/20 p-3 text-[11px] leading-relaxed text-steel">
        OS com orçamento em aberto ficam em <b className="text-silver">“Aguardando aprovação”</b>{" "}
        até o cliente responder. Ao corrigir a proposta, o valor da OS é atualizado
        automaticamente.
      </p>
    </>
  );
}
