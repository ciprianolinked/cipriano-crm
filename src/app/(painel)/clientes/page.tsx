import Link from "next/link";
import { ClientManager } from "@/components/ClientManager";
import { PageHeader } from "@/components/ui";
import { listClients, listProposals } from "@/lib/data";
import { brl, stageOf } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const [clients, proposals] = await Promise.all([listClients(), listProposals()]);

  const rows = clients.map((c) => {
    const own = proposals.filter((p) => p.clientId === c.id);
    const open = own.filter((p) => !["ganho", "perdido"].includes(p.stage));
    const reference = open[0] ?? own[0];
    const stage = reference?.stage ?? "novo";
    return {
      id: c.id,
      name: c.name,
      legalName: c.legalName ?? "",
      cnpj: c.cnpj ?? "",
      contactName: c.contactName ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      city: c.city ?? "",
      state: c.state ?? "",
      address: c.address ?? "",
      notes: c.notes ?? "",
      propCount: String(own.length),
      stage,
      stageLabel: stageOf(stage).label,
      totalValue: brl(reference?.value ?? 0),
    };
  });

  return (
    <>
      <PageHeader
        chip="Base comercial"
        title={`${clients.length} clientes`}
        description="Cadastro disponível na criação de propostas, contratos e ordens de serviço."
      />

      <div className="mt-4">
        <ClientManager clients={rows} />
      </div>

      <p className="mt-5 text-center text-[11.5px] text-steel">
        Clientes salvos ficam disponíveis na criação de propostas.{" "}
        <Link className="text-signal hover:underline" href="/propostas/nova">
          Criar uma proposta →
        </Link>
      </p>
    </>
  );
}
