import { ServiceOrderForm } from "@/components/ServiceOrderForm";
import { PageHeader } from "@/components/ui";
import { listClients, listProposals } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function NovaOsPage() {
  const [clients, proposals] = await Promise.all([listClients(), listProposals()]);

  return (
    <>
      <PageHeader
        chip="Operação em campo"
        title="Nova ordem de serviço"
        description="Quatro etapas: origem, cliente, classificação e serviço. O orçamento de peças e mão de obra extra vira proposta vinculada à OS."
      />
      <div className="mt-4">
        <ServiceOrderForm
          clients={clients.map((c) => ({
            id: c.id,
            name: c.name,
            contactName: c.contactName,
            phone: c.phone,
            email: c.email,
            city: c.city,
            state: c.state,
          }))}
          proposals={proposals.map((p) => ({
            id: p.id,
            number: p.number,
            clientName: p.clientName,
            clientId: p.clientId,
            location: p.location,
          }))}
        />
      </div>
    </>
  );
}
