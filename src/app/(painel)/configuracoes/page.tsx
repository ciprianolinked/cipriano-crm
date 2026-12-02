import { SettingsForm } from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage() {
  const s = await getSettings();

  return (
    <>
      <PageHeader
        chip="Identidade"
        title="Timbrado, padrões e inteligência artificial"
        description="Os dados cadastrados aqui aparecem no cabeçalho e no rodapé de todas as propostas e contratos gerados em PDF A4."
      />

      <div className="mt-4">
        <SettingsForm
          settings={{
            brandName: s.brandName,
            legalName: s.legalName,
            tagline: s.tagline,
            technicalManager: s.technicalManager,
            managerRole: s.managerRole,
            crea: s.crea,
            cnpj: s.cnpj,
            whatsapp: s.whatsapp,
            phone: s.phone,
            email: s.email,
            site: s.site,
            address: s.address,
            businessHours: s.businessHours,
            defaultValidityDays: s.defaultValidityDays,
            paymentTerms: s.paymentTerms,
            deliveryTerm: s.deliveryTerm,
            warranty: s.warranty,
            geminiApiKey: s.geminiApiKey,
            geminiModels: (s.geminiModels as string[]) ?? [],
            openaiKey: s.openaiKey,
            openaiBaseUrl: s.openaiBaseUrl,
            openaiModel: s.openaiModel,
          }}
        />
      </div>
    </>
  );
}
