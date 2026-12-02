import { ContractForm } from "@/components/ContractForm";
import { PageHeader } from "@/components/ui";
import { listClients, listProposals } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function NovoContratoPage() {
  const [clients, proposals] = await Promise.all([listClients(), listProposals()]);

  return (
    <>
      <PageHeader
        chip="Carteira de manutenção"
        title="Novo contrato"
        description="Vincule a proposta de origem, defina mensalidade e índice de reajuste. A minuta fica em rascunho até a assinatura."
      />
      <div className="mt-4">
        <ContractForm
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
