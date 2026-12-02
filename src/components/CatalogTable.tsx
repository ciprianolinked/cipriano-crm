"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCatalogItem, saveCatalogItem, toggleCatalogItem } from "@/lib/actions";
import { brl } from "@/lib/domain";

export type CatalogRow = {
  id: string;
  code: string;
  description: string;
  brand: string | null;
  segment: string | null;
  category: string | null;
  unit: string;
  supplier: string | null;
  spec: string | null;
  bdi: number;
  costPrice: number;
  salePrice: number;
  imageUrl: string | null;
  active: boolean;
};

export function CatalogTable({
  rows,
  totalActive,
  totalAll,
}: {
  rows: CatalogRow[];
  totalActive: number;
  totalAll: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<CatalogRow | null>(null);
  const [creating, setCreating] = useState(false);

  const visible = showInactive ? rows : rows.filter((r) => r.active);

  const quickSave = (row: CatalogRow, field: keyof CatalogRow, value: string) => {
    const fd = new FormData();
    fd.set("id", row.id);
    fd.set("description", row.description);
    fd.set("brand", row.brand ?? "");
    fd.set("segment", row.segment ?? "");
    fd.set("category", row.category ?? "");
    fd.set("unit", row.unit);
    fd.set("supplier", row.supplier ?? "");
    fd.set("spec", row.spec ?? "");
    fd.set("bdi", String(row.bdi));
    fd.set("costPrice", String(row.costPrice));
    fd.set("salePrice", String(row.salePrice));
    fd.set("imageUrl", row.imageUrl ?? "");
    fd.set("active", row.active ? "true" : "false");
    fd.set(field === "unit" ? "unit" : field === "description" ? "description" : "brand", value);

    start(async () => {
      await saveCatalogItem(fd);
      router.refresh();
    });
  };

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[11.5px] text-steel">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-[#00E5FF]"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
          />
          Inativos{" "}
          <span className="font-mono text-silver">
            {totalAll - totalActive} / {totalAll}
          </span>
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setCreating(true);
              setEditing(null);
            }}
          >
            ＋ Novo item
          </button>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-steel">
        Edição rápida: qualquer campo alterado na tabela <b className="text-silver">salva automaticamente</b>.
        Clique em <b className="text-silver">Editar</b> para abrir o popup completo (com IA e imagem
        por Ctrl+V/arraste).
      </p>

      <section className="card mt-3 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-[12px]">
            <thead>
              <tr className="bg-navy/40 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                <th className="px-3 py-2">Imagem</th>
                <th className="px-3 py-2">Código</th>
                <th className="px-3 py-2">Descrição / Modelo</th>
                <th className="px-3 py-2">Marca / Segmento</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2">Un.</th>
                <th className="px-3 py-2">Fornecedor</th>
                <th className="px-3 py-2 text-right">BDI %</th>
                <th className="px-3 py-2 text-right">Venda</th>
                <th className="px-3 py-2">Ações / Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className={`row-hover border-t border-line/40 align-middle text-silver ${
                    row.active ? "" : "opacity-45"
                  }`}
                >
                  <td className="px-3 py-1.5">
                    {row.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.imageUrl}
                        alt={row.description}
                        loading="lazy"
                        className="h-9 w-9 rounded border border-line/60 bg-white object-contain"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded border border-line/60 bg-navy/40" />
                    )}
                  </td>
                  <td className="px-3 py-1.5 font-mono text-[10px] text-signal">{row.code}</td>
                  <td className="px-3 py-1.5">
                    <input
                      className="field w-full min-w-[200px] py-1 text-[11px]"
                      defaultValue={row.description}
                      onBlur={(e) => {
                        if (e.target.value !== row.description)
                          quickSave(row, "description", e.target.value);
                      }}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      className="field w-full min-w-[110px] py-1 text-[11px]"
                      defaultValue={row.brand ?? ""}
                      placeholder="—"
                      onBlur={(e) => {
                        if (e.target.value !== (row.brand ?? ""))
                          quickSave(row, "brand", e.target.value);
                      }}
                    />
                    <div className="mt-0.5 text-[9.5px] text-steel">{row.segment ?? "—"}</div>
                  </td>
                  <td className="px-3 py-1.5 text-[11px] text-steel">{row.category ?? "—"}</td>
                  <td className="px-3 py-1.5">
                    <input
                      className="field w-14 py-1 text-center text-[11px]"
                      defaultValue={row.unit}
                      onBlur={(e) => {
                        if (e.target.value !== row.unit) quickSave(row, "unit", e.target.value);
                      }}
                    />
                  </td>
                  <td className="px-3 py-1.5 text-[11px] text-steel">{row.supplier ?? "—"}</td>
                  <td className="px-3 py-1.5 text-right font-mono text-[10.5px] text-steel">
                    {row.bdi}
                  </td>
                  <td className="px-3 py-1.5 text-right font-medium text-silver">
                    {brl(row.salePrice)}
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="rounded border border-line/70 px-2 py-0.5 text-[10px] text-steel transition hover:border-signal/50 hover:text-signal"
                        onClick={() => {
                          setEditing(row);
                          setCreating(false);
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        title={row.active ? "Desativar" : "Ativar"}
                        onClick={() =>
                          start(async () => {
                            await toggleCatalogItem(row.id, !row.active);
                            router.refresh();
                          })
                        }
                        className="rounded border border-line/70 px-2 py-0.5 text-[10px] text-steel transition hover:border-amber/60 hover:text-amber"
                      >
                        {row.active ? "ativo" : "inativo"}
                      </button>
                      <button
                        type="button"
                        title="Excluir"
                        onClick={() => {
                          if (!confirm(`Excluir ${row.description}?`)) return;
                          start(async () => {
                            await deleteCatalogItem(row.id);
                            router.refresh();
                          });
                        }}
                        className="rounded border border-line/70 px-2 py-0.5 text-[10px] text-steel transition hover:border-alarm/60 hover:text-alarm"
                      >
                        ×
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-3 py-10 text-center text-[12px] text-steel">
                    Nenhum item neste filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {(editing || creating) && (
        <CatalogModal
          row={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
        />
      )}

      {pending && (
        <div className="fixed bottom-4 right-4 rounded-lg border border-signal/50 bg-abyss2 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-signal">
          salvando…
        </div>
      )}
    </div>
  );
}

function CatalogModal({ row, onClose }: { row: CatalogRow | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [image, setImage] = useState(row?.imageUrl ?? "");
  const [dragging, setDragging] = useState(false);

  const readFile = (file: File) => {
    if (file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
      <form
        className="card w-full max-w-2xl space-y-3 p-5"
        action={(fd) => {
          fd.set("imageUrl", image);
          if (row) fd.set("id", row.id);
          start(async () => {
            await saveCatalogItem(fd);
            onClose();
            router.refresh();
          });
        }}
        onPaste={(e) => {
          const file = Array.from(e.clipboardData.files)[0];
          if (file) readFile(file);
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="label-mono text-signal">Cadastro inteligente</div>
            <h2 className="font-display text-[15px] font-semibold text-white">
              {row ? "Editar item do catálogo" : "Novo item do catálogo"}
            </h2>
          </div>
          <button type="button" className="btn py-1 text-[11px]" onClick={onClose}>
            fechar
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) readFile(file);
          }}
          className={`flex items-center gap-3 rounded-lg border border-dashed p-3 transition ${
            dragging ? "border-signal bg-signal/5" : "border-line/70"
          }`}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="h-16 w-16 rounded border border-line/60 bg-white object-contain" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded border border-line/60 bg-navy/40 text-[10px] text-steel">
              sem imagem
            </div>
          )}
          <div className="min-w-0 flex-1">
            <input
              className="field"
              placeholder="URL da imagem"
              value={image.startsWith("data:") ? "" : image}
              onChange={(e) => setImage(e.target.value)}
            />
            <p className="mt-1 text-[10px] text-steel">
              Cole com <b className="text-silver">Ctrl+V</b>, arraste ou informe a URL.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[10.5px] text-steel">Descrição / modelo *</label>
            <input
              name="description"
              className="field"
              required
              defaultValue={row?.description ?? ""}
            />
          </div>
          <L label="Código (automático se vazio)" name="code" value={row?.code ?? ""} />
          <L label="Marca" name="brand" value={row?.brand ?? ""} />
          <L label="Segmento" name="segment" value={row?.segment ?? ""} />
          <L label="Categoria" name="category" value={row?.category ?? ""} />
          <L label="Unidade" name="unit" value={row?.unit ?? "UN"} />
          <L label="Fornecedor" name="supplier" value={row?.supplier ?? ""} />
          <L label="Especificação" name="spec" value={row?.spec ?? ""} />
          <L label="BDI %" name="bdi" value={String(row?.bdi ?? 18)} />
          <L label="Custo (R$)" name="costPrice" value={String(row?.costPrice ?? 0)} />
          <L label="Venda (R$)" name="salePrice" value={String(row?.salePrice ?? 0)} />
          <label className="flex items-center gap-2 text-[11.5px] text-steel">
            <input
              type="checkbox"
              name="active"
              value="true"
              defaultChecked={row?.active ?? true}
              className="h-3.5 w-3.5 accent-[#00E5FF]"
            />
            Item ativo
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-line/50 pt-3">
          <button type="button" className="btn" onClick={onClose}>
            cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Salvando…" : "Salvar item"}
          </button>
        </div>
      </form>
    </div>
  );
}

function L({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10.5px] text-steel">{label}</label>
      <input name={name} className="field" defaultValue={value} />
    </div>
  );
}
