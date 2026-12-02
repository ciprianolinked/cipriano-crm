import Link from "next/link";
import { EmptyState, Kpi, PageHeader } from "@/components/ui";
import { listContracts, listIndexObservations } from "@/lib/data";
import { brl, longDate } from "@/lib/domain";

export const dynamic = "force-dynamic";

const INDEX_LABELS: Record<string, string> = {
  IPCA: "IPCA · IBGE",
  IPC: "IPC · FGV",
  "IGP-M": "IGP-M · FGV",
  "IGP-DI": "IGP-DI · FGV",
  "IPCA-15": "IPCA-15 · IBGE",
};

export default async function ManutencaoPage() {
  const [contracts, observations] = await Promise.all([
    listContracts(),
    listIndexObservations(),
  ]);

  const active = contracts.filter((c) => c.status === "ativo");
  const revenue = active.reduce((acc, c) => acc + Number(c.monthlyValue || 0), 0);
  const drafts = contracts.filter((c) => c.status === "rascunho");

  const now = new Date();
  const soon = contracts.filter((c) => {
    if (!c.nextAdjustment) return false;
    const d = new Date(`${c.nextAdjustment}T12:00:00`);
    const diff = (d.getTime() - now.getTime()) / 86_400_000;
    return diff > 0 && diff <= 365;
  });

  /* Acumulado composto em 12 meses por índice */
  const byIndex = new Map<string, { month: string; value: number; preview: boolean }[]>();
  for (const obs of observations) {
    const list = byIndex.get(obs.indexCode) ?? [];
    list.push({
      month: obs.referenceMonth,
      value: Number(obs.value),
      preview: obs.preview,
    });
    byIndex.set(obs.indexCode, list);
  }

  const comparison = [...byIndex.entries()]
    .map(([code, list]) => {
      const sorted = list.sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
      const compounded = sorted.reduce((acc, o) => acc * (1 + o.value / 100), 1) - 1;
      return {
        code,
        compounded: compounded * 100,
        count: sorted.length,
        lastMonth: sorted[sorted.length - 1]?.month ?? "—",
        preview: sorted[sorted.length - 1]?.preview ?? false,
      };
    })
    .sort((a, b) => a.compounded - b.compounded);

  const best = comparison[0];
  const lastMonth = comparison[0]?.lastMonth ?? "—";
  const [lastYear, lastMon] = lastMonth.split("-").map(Number);
  const windowStart = new Date(lastYear, lastMon - 12, 1);
  const fmtMonth = (d: Date) =>
    d.toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" });

  return (
    <>
      <PageHeader
        chip="Sua carteira"
        title="Contratos de manutenção"
        description="Minutas, mensalidades e próximos reajustes em um só lugar."
        actions={
          <Link className="btn btn-primary" href="/manutencao/novo">
            ＋ Novo contrato
          </Link>
        }
      />

      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi label="Contratos ativos" value={String(active.length).padStart(2, "0")} hint={`${contracts.length} na carteira`} tone="armed" />
        <Kpi
          label="Receita mensal"
          value={brl(revenue)}
          hint="contratos ativos"
          tone="signal"
        />
        <Kpi
          label="Reajustes próximos"
          value={String(soon.length).padStart(2, "0")}
          hint="aviso com 30 dias de antecedência"
          tone="amber"
        />
        <Kpi label="Minutas" value={String(drafts.length).padStart(2, "0")} hint="documentos vinculados" />
      </section>

      <section className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between p-4 pb-2">
          <div>
            <div className="label-mono">Carteira</div>
            <h2 className="font-display text-[15px] font-semibold text-white">
              Contratos de manutenção
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[12px]">
            <thead>
              <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                <th className="px-4 py-2">Cliente / contrato</th>
                <th className="px-4 py-2 text-right">Mensalidade</th>
                <th className="px-4 py-2">Índice</th>
                <th className="px-4 py-2">Próximo reajuste</th>
                <th className="px-4 py-2">Situação</th>
                <th className="px-4 py-2 text-right">Abrir</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((c) => (
                <tr key={c.id} className="row-hover border-t border-line/40 text-silver">
                  <td className="max-w-[420px] px-4 py-2">
                    <Link className="hover:text-signal" href={`/manutencao/${c.id}`}>
                      {c.title}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-right font-medium">{brl(c.monthlyValue)}</td>
                  <td className="px-4 py-2 font-mono text-[10.5px] text-steel">{c.indexCode}</td>
                  <td className="px-4 py-2 text-[11px] text-steel">
                    {c.nextAdjustment ? longDate(c.nextAdjustment) : "—"}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className="chip"
                      style={{
                        borderColor:
                          c.status === "ativo" ? "#35E39A66" : c.status === "encerrado" ? "#FF3B5C66" : "#FFB02066",
                        color: c.status === "ativo" ? "#35E39A" : c.status === "encerrado" ? "#FF3B5C" : "#FFB020",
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
              ))}
              {contracts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[12px] text-steel">
                    Nenhum contrato na carteira.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card mt-4 p-4">
        <div className="label-mono text-signal">Inteligência de reajuste</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Compare antes de escolher
        </h2>
        <p className="mt-1 text-[11.5px] text-steel">
          Veja o menor acumulado em uma mesma janela de 12 meses.
        </p>

        <div className="mt-3 rounded-lg border border-line/60 bg-navy/25 p-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-steel">
            Período comparado:{" "}
            <span className="text-silver">
              {fmtMonth(windowStart)} a {lastMonth.replace("-", "/")}
            </span>
          </div>
          <div className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
            Acumulado composto em 12 meses · fontes: IBGE e FGV, via BCB/SGS
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {comparison.map((row) => {
              const isBest = best?.code === row.code;
              return (
                <div
                  key={row.code}
                  className={`rounded-lg border p-2.5 ${
                    isBest ? "border-armed/60 bg-armed/5" : "border-line/60 bg-abyss/40"
                  }`}
                >
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
                    {INDEX_LABELS[row.code] ?? row.code}
                  </div>
                  <div
                    className={`mt-1 font-display text-[17px] font-bold ${
                      isBest ? "text-armed" : "text-white"
                    }`}
                  >
                    {row.compounded.toFixed(2).replace(".", ",")}%
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-steel">
                    {row.count} observações{row.preview ? " · prévia" : ""}
                  </div>
                </div>
              );
            })}
          </div>

          {best?.preview && (
            <div className="mt-3 rounded-lg border border-amber/40 bg-amber/5 p-2.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-amber">
                prévia · ciclo incompleto
              </div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-steel">
                Prévia com os últimos dados comparáveis. A janela contratual é{" "}
                {fmtMonth(new Date(lastYear, lastMon - 11, 1))} a{" "}
                {lastMonth.replace("-", "/")} e pode não estar publicada. O menor índice é uma
                referência, não uma substituição automática do índice pactuado. Confirme com o
                cliente e revise a cláusula antes de alterar um contrato assinado.
              </p>
            </div>
          )}

          <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
            Índices mensais públicos · Fontes: IBGE/FGV, distribuídos pelo Banco Central.
          </p>
          <p className="mt-1 text-[10.5px] text-steel">
            {observations.length} observações salvas.
          </p>
          <p className="mt-1 text-[10.5px] text-steel">Prévia até {lastMonth.replace("-", "/")}.</p>
        </div>
      </section>

      {contracts.length === 0 && (
        <div className="mt-4">
          <EmptyState
            title="Nenhum contrato ativo"
            description="Gere a minuta a partir de uma proposta aprovada ou cadastre um contrato avulso."
          />
        </div>
      )}
    </>
  );
}
