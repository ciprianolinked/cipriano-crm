import Link from "next/link";
import { ProposalRowActions } from "@/components/ProposalRowActions";
import { PageHeader, StageChip } from "@/components/ui";
import { listProposals } from "@/lib/data";
import { brl, PROPOSAL_TYPES, shortDate, typeLabel } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function PropostasPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { tipo } = await searchParams;
  const all = await listProposals();
  const filtered = tipo ? all.filter((p) => p.type === tipo) : all;
  const issued = all.reduce((acc, p) => acc + Number(p.value || 0), 0);

  return (
    <>
      <PageHeader
        chip="Documentos"
        title="Propostas comerciais"
        description={`${all.length} documentos · ${brl(issued)} em valor emitido. Edite, duplique e baixe em PDF A4.`}
        actions={
          <Link className="btn btn-primary" href="/propostas/nova">
            ＋ Nova proposta
          </Link>
        }
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          className={`btn py-1.5 text-[11px] ${!tipo ? "btn-primary" : ""}`}
          href="/propostas"
        >
          Todos os formatos
        </Link>
        {PROPOSAL_TYPES.map((t) => (
          <Link
            key={t.id}
            className={`btn py-1.5 text-[11px] ${tipo === t.id ? "btn-primary" : ""}`}
            href={`/propostas?tipo=${encodeURIComponent(t.id)}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <section className="card mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-[12px]">
            <thead>
              <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                <th className="px-4 py-2">Número</th>
                <th className="px-4 py-2">Cliente</th>
                <th className="px-4 py-2">Formato</th>
                <th className="px-4 py-2">Etapa</th>
                <th className="px-4 py-2 text-right">Valor</th>
                <th className="px-4 py-2">Emissão</th>
                <th className="px-4 py-2">Validade</th>
                <th className="px-4 py-2">Próxima ação</th>
                <th className="px-4 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="row-hover border-t border-line/40 align-top text-silver">
                  <td className="px-4 py-2 font-mono text-[10px] text-signal">
                    <Link className="hover:underline" href={`/propostas/${p.id}`}>
                      {p.number}
                    </Link>
                    <div className="mt-0.5 font-mono text-[9px] text-steel">{p.revision}</div>
                  </td>
                  <td className="px-4 py-2">
                    <Link className="hover:text-signal" href={`/propostas/${p.id}`}>
                      {p.clientName}
                    </Link>
                    {(p.contactName || p.clientSegment) && (
                      <div className="mt-0.5 text-[10px] text-steel">
                        {[p.contactName, p.clientSegment].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-[11px] text-steel">
                    {p.type === "produtos_servicos" ? "itens" : p.type}
                  </td>
                  <td className="px-4 py-2">
                    <StageChip stage={p.stage} />
                    {p.status === "arquivada" && (
                      <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-alarm">
                        arquivada
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right font-medium">{brl(p.value)}</td>
                  <td className="px-4 py-2 text-[11px] text-steel">{shortDate(p.issueDate)}</td>
                  <td className="px-4 py-2 text-[11px] text-steel">{shortDate(p.validUntil)}</td>
                  <td className="max-w-[240px] px-4 py-2 text-[10.5px] text-steel">
                    {p.nextAction ?? "—"}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center justify-end gap-2">
                      <ProposalRowActions id={p.id} archived={p.status === "arquivada"} />
                      <Link className="btn py-1 text-[10.5px]" href={`/propostas/${p.id}`}>
                        Abrir / reformular
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[12px] text-steel">
                    Nenhuma proposta neste formato.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {PROPOSAL_TYPES.map((t) => {
          const count = all.filter((p) => p.type === t.id).length;
          return (
            <Link
              key={t.id}
              href={`/propostas?tipo=${encodeURIComponent(t.id)}`}
              className={`card p-4 transition hover:border-signal/40 ${
                tipo === t.id ? "border-signal/60" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[13.5px] font-semibold text-white">{t.label}</h3>
                <span className="font-display text-[18px] font-bold text-signal">{count}</span>
              </div>
              <div className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
                {t.pages} · {t.blocks} {t.blocks === 1 ? "bloco" : "blocos"} ·{" "}
                {typeLabel(t.id).toLowerCase()}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-steel">{t.description}</p>
            </Link>
          );
        })}
      </div>
    </>
  );
}
