import Link from "next/link";
import { NewProposalForm } from "@/components/NewProposalForm";
import { PageHeader } from "@/components/ui";
import { getSettings, listCatalog, listClients } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function NovaPropostaPage() {
  const [cfg, clients, catalog] = await Promise.all([
    getSettings(),
    listClients(),
    listCatalog({ includeInactive: true }),
  ]);

  return (
    <>
      <PageHeader
        chip="Briefing em 60s"
        title="Nova proposta comercial"
        description="Três etapas: formato, destinatário e escopo. Os custos indiretos são calculados sobre os equipamentos e o documento já nasce no timbrado oficial."
        actions={
          <Link className="btn" href="/propostas">
            ← voltar às propostas
          </Link>
        }
      />

      <NewProposalForm
        settings={{
          defaultValidityDays: cfg.defaultValidityDays,
          paymentTerms: cfg.paymentTerms,
        }}
        clients={clients.map((c) => ({
          id: c.id,
          name: c.name,
          contactName: c.contactName,
          city: c.city,
          state: c.state,
        }))}
        catalog={catalog.map((c) => ({
          id: c.id,
          code: c.code,
          description: c.description,
          unit: c.unit,
          salePrice: Number(c.salePrice),
          category: c.category,
        }))}
      />
    </>
  );
}
