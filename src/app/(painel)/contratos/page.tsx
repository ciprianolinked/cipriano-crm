import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { listContracts, listProposals } from "@/lib/data";
import { brl, shortDate } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function ContratosPage() {
  const [contracts, proposals] = await Promise.all([listContracts(), listProposals()]);
  const byId = new Map(proposals.map((p) => [p.id, p]));

  return (
    <>
      <PageHeader
        chip="Documentos e formalização"
        title="Contratos das propostas"
        description="Gere somente quando o cliente optar. Minutas de fornecimento, serviços e manutenção ficam vinculadas à proposta e à revisão de origem."
        actions={
          <Link className="btn" href="/manutencao/novo">
            ＋ Nova minuta
          </Link>
        }
      />

      <div className="mt-4">
        {contracts.length === 0 ? (
          <EmptyState
            title="Nenhuma minuta gerada"
            description="Os contratos nascem de uma proposta aprovada. Marque “Elaborar contrato após salvar” na criação da proposta ou gere a minuta pela carteira de manutenção."
            action={
              <Link className="btn btn-primary" href="/propostas">
                Ver propostas
              </Link>
            }
          />
        ) : (
          <section className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-[12px]">
                <thead>
                  <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                    <th className="px-4 py-2">Minuta</th>
                    <th className="px-4 py-2">Tipo</th>
                    <th className="px-4 py-2">Proposta de origem</th>
                    <th className="px-4 py-2">Valor</th>
                    <th className="px-4 py-2">Situação</th>
                    <th className="px-4 py-2 text-right">Abrir</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.map((c) => {
                    const origin = c.proposalId ? byId.get(c.proposalId) : undefined;
                    return (
                      <tr key={c.id} className="row-hover border-t border-line/40 text-silver">
                        <td className="px-4 py-2">
                          <span className="text-[12px]">{c.title}</span>
                          <div className="mt-0.5 text-[10px] text-steel">
                            criada em {shortDate(c.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-[11px] text-steel">{c.kind}</td>
                        <td className="px-4 py-2">
                          {origin ? (
                            <Link
                              className="font-mono text-[10px] text-signal hover:underline"
                              href={`/propostas/${origin.id}`}
                            >
                              {origin.number} / {origin.revision}
                            </Link>
                          ) : (
                            <span className="text-[11px] text-steel">avulsa</span>
                          )}
                        </td>
                        <td className="px-4 py-2 font-medium">
                          {c.monthlyValue > 0 ? `${brl(c.monthlyValue)}/mês` : "—"}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className="chip"
                            style={{
                              borderColor:
                                c.status === "ativo"
                                  ? "#35E39A66"
                                  : c.status === "encerrado"
                                    ? "#FF3B5C66"
                                    : "#FFB02066",
                              color:
                                c.status === "ativo"
                                  ? "#35E39A"
                                  : c.status === "encerrado"
                                    ? "#FF3B5C"
                                    : "#FFB020",
                            }}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Link className="btn py-1 text-[10.5px]" href={`/manutencao/${c.id}`}>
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
    </>
  );
}
