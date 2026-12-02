import { ensureBootstrap, listCatalog } from "@/lib/data";
import { ensureSchema } from "@/lib/db-migrations";
import { CatalogManager } from "@/components/catalog/CatalogManager";
import { loadDatabasePage } from "@/components/system/load-database-page";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const loaded = await loadDatabasePage(async () => {
    await ensureSchema();
    await ensureBootstrap();
    return listCatalog();
  });
  if (!loaded.ok) return loaded.recovery;
  const items = loaded.data;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 lg:px-7 lg:py-7">
      <header className="border-b border-line/50 pb-4">
        <div className="label-mono text-signal">Catálogo ERP · tempo real</div>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-semibold text-white">
          Catálogo de equipamentos e serviços
        </h1>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-steel">
          Código automático, proteção contra itens duplicados (liberando modelos diferentes), preenchimento assistido por IA,
          imagens por URL, colagem (<kbd className="rounded border border-line/70 px-1 font-mono text-[10px] text-silver">Ctrl+V</kbd>) ou arraste,
          salvamento automático na tabela e popup completo de edição.
        </p>
      </header>
      <div className="mt-4">
        <CatalogManager
          items={items.map((i) => ({
            id: i.id,
            kind: i.kind,
            category: i.category,
            description: i.description,
            spec: i.spec,
            unit: i.unit,
            supplierPriceCents: i.supplierPriceCents,
            marginPct: i.marginPct,
            priceCents: i.priceCents,
            active: i.active,
            code: i.code,
            model: i.model,
            brand: i.brand,
            segment: i.segment,
            tags: i.tags,
            imageUrl: i.imageUrl,
            warranty: i.warranty,
            leadTime: i.leadTime,
          }))}
        />
      </div>
    </div>
  );
}
