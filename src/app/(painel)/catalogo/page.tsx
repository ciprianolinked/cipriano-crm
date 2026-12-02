import { CatalogTable } from "@/components/CatalogTable";
import { PageHeader } from "@/components/ui";
import { listCatalog } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function CatalogoPage() {
  const rows = await listCatalog({ includeInactive: true });
  const active = rows.filter((r) => r.active).length;

  return (
    <>
      <PageHeader
        chip="Catálogo ERP · tempo real"
        title="Catálogo de equipamentos e serviços"
        description="Código automático, proteção contra itens duplicados (liberando modelos diferentes), preenchimento assistido por IA, imagens por URL, colagem (Ctrl+V) ou arraste, salvamento automático na tabela e popup completo de edição."
      />

      <section className="card mt-4 p-4">
        <div className="label-mono text-signal">Cadastro inteligente &amp; importação</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Produtos com código automático e IA
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
          Cadastre produtos com código automático e IA, cole ou arraste imagens direto do clipboard (
          <b className="text-silver">Ctrl+V</b>) ou importe orçamentos de fornecedores.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
          <div className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <div className="label-mono">Itens ativos</div>
            <div className="mt-1 font-display text-[18px] font-semibold text-white">{active}</div>
          </div>
          <div className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <div className="label-mono">Total cadastrado</div>
            <div className="mt-1 font-display text-[18px] font-semibold text-white">{rows.length}</div>
          </div>
          <div className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <div className="label-mono">Categorias</div>
            <div className="mt-1 font-display text-[18px] font-semibold text-white">
              {new Set(rows.map((r) => r.category).filter(Boolean)).size}
            </div>
          </div>
          <div className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <div className="label-mono">Ticket médio de venda</div>
            <div className="mt-1 font-display text-[18px] font-semibold text-signal">
              {rows.length
                ? new Intl.NumberFormat("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  }).format(rows.reduce((a, r) => a + Number(r.salePrice || 0), 0) / rows.length)
                : "R$ 0,00"}
            </div>
          </div>
        </div>
      </section>

      <CatalogTable
        rows={rows.map((r) => ({
          id: r.id,
          code: r.code,
          description: r.description,
          brand: r.brand,
          segment: r.segment,
          category: r.category,
          unit: r.unit,
          supplier: r.supplier,
          spec: r.spec,
          bdi: Number(r.bdi),
          costPrice: Number(r.costPrice),
          salePrice: Number(r.salePrice),
          imageUrl: r.imageUrl,
          active: r.active,
        }))}
        totalActive={active}
        totalAll={rows.length}
      />
    </>
  );
}
