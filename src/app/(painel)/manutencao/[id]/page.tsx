import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractForm } from "@/components/ContractForm";
import { DeleteContractButton } from "@/components/DeleteButton";
import { listClients, listProposals, getContract } from "@/lib/data";
import { brl, longDate } from "@/lib/domain";
import { isUuid } from "@/lib/uuid";

export const dynamic = "force-dynamic";

export default async function ContratoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [contract, clients, proposals] = await Promise.all([
    getContract(id),
    listClients(),
    listProposals(),
  ]);
  if (!contract) notFound();

  const origin = proposals.find((p) => p.id === contract.proposalId);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line/50 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
            <Link href="/manutencao" className="hover:underline">
              manutenção
            </Link>
            <span className="text-steel">/</span>
            <span>contrato</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.4rem,2.4vw,1.9rem)] font-semibold leading-tight text-white">
            {contract.title}
          </h1>
          <p className="mt-1 text-[12.5px] text-steel">
            {contract.kind} · {brl(contract.monthlyValue)} / mês · índice {contract.indexCode} ·
            reajuste {contract.nextAdjustment ? longDate(contract.nextAdjustment) : "—"}
            {origin ? ` · origem ${origin.number}` : ""}
          </p>
        </div>
        <DeleteContractButton id={contract.id} />
      </header>

      <div className="mt-4">
        <ContractForm
          contract={{
            id: contract.id,
            title: contract.title,
            kind: contract.kind,
            clientId: contract.clientId,
            proposalId: contract.proposalId,
            object: contract.object,
            monthlyValue: Number(contract.monthlyValue),
            indexCode: contract.indexCode,
            startDate: contract.startDate,
            nextAdjustment: contract.nextAdjustment,
            status: contract.status,
            notes: contract.notes,
          }}
          clients={clients.map((c) => ({ id: c.id, name: c.name }))}
          proposals={proposals.map((p) => ({
            id: p.id,
            number: p.number,
            clientName: p.clientName,
          }))}
        />
      </div>
    </>
  );
}
