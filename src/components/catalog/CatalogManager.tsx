"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Filter, ImagePlus, Upload, X } from "lucide-react";
import { brl } from "@/lib/brand";
import { salePriceFromSupplier } from "@/lib/proposal/catalog";

export type CatalogRecord = {
  id: string;
  kind: string;
  category: string;
  description: string;
  spec: string | null;
  unit: string;
  supplierPriceCents: number;
  marginPct: number;
  priceCents: number;
  active: boolean;
  code?: string | null;
  brand?: string | null;
  segment?: string | null;
  tags?: string | null;
  imageUrl?: string | null;
  warranty?: string | null;
  leadTime?: string | null;
};

type ExtractedItem = { description: string; qty: number; unit: string; unitPrice: number; total: number };

const emptyForm = {
  kind: "equipamento",
  category: "CFTV",
  segment: "CFTV IP",
  brand: "",
  code: "",
  tags: "",
  description: "",
  spec: "",
  unit: "un",
  supplierPrice: "",
  margin: "30",
  imageUrl: "",
  warranty: "",
  leadTime: "",
};

const SEGMENTS = ["CFTV IP", "Controle de Acesso", "Perímetro e Alarme", "Rede e Infraestrutura", "Projeto e Serviços Técnicos", "Manutenção", "Geral"];

/** Complete ERP-style catalog: metadata, facets, search, images and supplier attachment import. */
export function CatalogManager({ items }: { items: CatalogRecord[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(items);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [segment, setSegment] = useState("");
  const [kind, setKind] = useState("");
  const [brand, setBrand] = useState("");
  const [inactive, setInactive] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [extractedItems, setExtractedItems] = useState<ExtractedItem[]>([]);
  const [extractSource, setExtractSource] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const facets = useMemo(() => ({
    categories: [...new Set(rows.map((row) => row.category))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    segments: [...new Set(rows.map((row) => row.segment).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
    brands: [...new Set(rows.map((row) => row.brand).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
  }), [rows]);

  const visible = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((row) => {
      if (row.active === inactive) return false;
      if (kind && row.kind !== kind) return false;
      if (category && row.category !== category) return false;
      if (segment && row.segment !== segment) return false;
      if (brand && row.brand !== brand) return false;
      if (!terms.length) return true;
      const haystack = [row.code, row.description, row.spec, row.brand, row.segment, row.tags, row.category].join(" ").toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [rows, query, category, segment, kind, brand, inactive]);

  const formSalePrice = salePriceFromSupplier(Number(form.supplierPrice || 0) * 100, Number(form.margin || 30));

  function payload(row: CatalogRecord) {
    return {
      id: row.id,
      description: row.description,
      spec: row.spec,
      kind: row.kind,
      category: row.category,
      unit: row.unit,
      supplierPrice: row.supplierPriceCents / 100,
      margin: row.marginPct,
      code: row.code,
      brand: row.brand,
      segment: row.segment,
      tags: row.tags,
      imageUrl: row.imageUrl,
      warranty: row.warranty,
      leadTime: row.leadTime,
      active: row.active,
      revisionNote: "Atualização ERP",
    };
  }

  async function saveRow(row: CatalogRecord) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/catalog", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(row)) });
      if (!res.ok) throw new Error("Falha ao salvar.");
      setSaved(row.id);
      setTimeout(() => setSaved(null), 1500);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  function patch(id: string, change: Partial<CatalogRecord>) {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }

  function startEdit(row: CatalogRecord) {
    setEditingId(row.id);
    setForm({
      kind: row.kind,
      category: row.category,
      segment: row.segment ?? "Geral",
      brand: row.brand ?? "",
      code: row.code ?? "",
      tags: row.tags ?? "",
      description: row.description,
      spec: row.spec ?? "",
      unit: row.unit,
      supplierPrice: (row.supplierPriceCents / 100).toString(),
      margin: row.marginPct.toString(),
      imageUrl: row.imageUrl ?? "",
      warranty: row.warranty ?? "",
      leadTime: row.leadTime ?? "",
    });
  }

  async function create() {
    if (!form.description.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Falha ao adicionar.");
      setForm({ ...emptyForm, kind: form.kind, category: form.category, margin: form.margin });
      setEditingId(null);
      setFlash("Item adicionado ao catálogo.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao adicionar.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Arquivar este item? Ele deixará de aparecer nas propostas, mas histórico e preços serão preservados.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/catalog?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Falha ao arquivar.");
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, active: false } : row)));
      setFlash("Item arquivado. Use 'Ver arquivados' para recuperá-lo.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao arquivar.");
    } finally {
      setBusy(false);
    }
  }

  async function extractAnexo(file: File) {
    setExtracting(true);
    setExtractError("");
    setExtractedItems([]);
    setExtractSource("");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/catalog/extract", { method: "POST", body: formData });
      const data = (await res.json()) as { ok?: boolean; source?: string; items?: ExtractedItem[]; error?: string };
      if (!res.ok && !data.items?.length) throw new Error(data.error || "Falha ao analisar o anexo.");
      setExtractSource(data.source ?? "");
      setExtractedItems(data.items ?? []);
      if (!data.items?.length) setExtractError(data.error || "Não identifiquei itens com preço no anexo.");
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : "Falha ao analisar o anexo.");
    } finally {
      setExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function addExtractedToCatalog() {
    if (!extractedItems.length) return;
    setBusy(true);
    try {
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: extractedItems.map((item) => ({
            kind: "equipamento",
            category: "CFTV",
            segment: segment || "CFTV IP",
            description: item.description,
            spec: "",
            unit: item.unit || "un",
            supplierPrice: item.unitPrice,
            margin: 30,
          })),
        }),
      });
      if (!res.ok) throw new Error("Falha ao adicionar os itens.");
      setExtractedItems([]);
      setExtractSource("");
      setFlash(`${extractedItems.length} item(ns) extraído(s) adicionado(s) ao catálogo.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao adicionar os itens.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="label-mono text-signal">Inserir anexo do fornecedor</div>
            <p className="mt-1 text-[11px] leading-relaxed text-steel">Envie orçamento do fornecedor (imagem, PDF ou CSV). A IA extrai itens e preços.</p>
          </div>
          <input ref={fileInputRef} type="file" accept="image/*,application/pdf,.csv,.txt" className="hidden"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) void extractAnexo(file); }} />
          <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()} disabled={extracting}>
            <Upload size={13} /> {extracting ? "Lendo anexo…" : "Selecionar anexo"}
          </button>
        </div>
        {extractError ? <p className="mt-3 text-[11.5px] text-amber">{extractError}</p> : null}
        {extractedItems.length ? (
          <div className="mt-3 rounded-lg border border-line/50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[12px] text-silver">{extractedItems.length} item(ns) identificado(s) {extractSource ? `(${extractSource})` : ""}</span>
              <button className="btn btn-primary px-3 py-1 text-[11px]" onClick={addExtractedToCatalog} disabled={busy}>Adicionar ao catálogo</button>
            </div>
            <div className="max-h-[220px] overflow-auto">
              <table className="w-full text-left text-[11px]">
                <tbody>
                  {extractedItems.map((item, i) => (
                    <tr key={i} className="border-t border-line/40 text-silver">
                      <td className="px-2 py-1.5">{item.description}</td>
                      <td className="px-2 py-1.5 text-right">{brl(item.unitPrice)}</td>
                      <td className="px-2 py-1.5 text-right">{brl(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      <section className="card p-4">
        <div className="label-mono text-signal">{editingId ? "Editar item" : "Novo item manual"}</div>
        <p className="mb-3 mt-1 text-[11px] text-steel">Informe o preço do fornecedor e a margem (BDI/markup). O preço de venda é calculado automaticamente. Campos ERP são opcionais.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block"><span className="label-mono mb-1 block">Tipo</span>
            <select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="equipamento">Equipamento</option><option value="servico">Serviço</option>
            </select>
          </label>
          <Field label="Código / SKU"><input className="field" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="EX: CAM-4K-08" /></Field>
          <Field label="Segmento"><select className="field" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })}>{SEGMENTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Categoria"><input className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
          <Field label="Marca"><input className="field" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Hikvision, Intelbras…" /></Field>
          <Field label="Descrição *"><input className="field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Especificação"><input className="field" value={form.spec} onChange={(e) => setForm({ ...form, spec: e.target.value })} /></Field>
          <Field label="Unidade"><input className="field" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></Field>
          <Field label="Preço fornecedor (R$)"><input className="field" type="number" step="0.01" value={form.supplierPrice} onChange={(e) => setForm({ ...form, supplierPrice: e.target.value })} /></Field>
          <Field label="Margem / BDI (%)"><input className="field" type="number" step="0.01" value={form.margin} onChange={(e) => setForm({ ...form, margin: e.target.value })} /></Field>
          <Field label="Tags (vírgulas)"><input className="field" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="poe, 4k, externa" /></Field>
          <Field label="Garantia"><input className="field" value={form.warranty} onChange={(e) => setForm({ ...form, warranty: e.target.value })} placeholder="24 meses" /></Field>
          <Field label="Prazo de entrega"><input className="field" value={form.leadTime} onChange={(e) => setForm({ ...form, leadTime: e.target.value })} placeholder="12 dias úteis" /></Field>
          <Field label="URL da imagem do produto"><input className="field" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://… ou /images/produto.png" /></Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {form.imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={form.imageUrl} alt="Prévia do produto" className="h-14 rounded border border-line/60 object-contain" onError={() => setForm((f) => ({ ...f, imageUrl: "" }))} />
          ) : null}
          <span className="text-[12px] text-silver">Preço de venda: <b className="text-signal">{brl(formSalePrice / 100)}</b></span>
        </div>
        {error ? <p className="mt-2 text-[11px] text-alarm">{error}</p> : null}
        {flash ? <p className="mt-2 text-[11px] text-armed">{flash}</p> : null}
        <div className="mt-2 flex gap-2">
          <button className="btn btn-primary" onClick={create} disabled={busy || !form.description.trim()}>
            {busy ? "Salvando…" : editingId ? "Salvar alterações" : "Adicionar ao catálogo"}
          </button>
          {editingId ? <button className="btn" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancelar</button> : null}
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/50 p-3">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-line/60 px-3 py-1.5">
            <Filter size={14} className="text-steel" />
            <input className="w-full min-w-[180px] bg-transparent text-[12px] text-silver outline-none placeholder:text-steel"
              placeholder="Buscar por código, descrição, marca, tags…" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query ? <button onClick={() => setQuery("")} className="text-steel hover:text-white"><X size={13} /></button> : null}
          </div>
          <select className="field w-auto py-1.5 text-[11.5px]" value={segment} onChange={(e) => setSegment(e.target.value)}>
            <option value="">Todos os segmentos</option>
            {facets.segments.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas as categorias</option>
            {facets.categories.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">Todas as marcas</option>
            {facets.brands.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tipo</option><option value="equipamento">Equipamento</option><option value="servico">Serviço</option>
          </select>
          <label className="flex items-center gap-1.5 text-[11px] text-steel">
            <input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} /> Ver arquivados
          </label>
          <span className="text-[11px] text-steel">{visible.length} de {rows.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] text-left text-[12px]">
            <thead>
              <tr className="bg-navy/50 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                <th className="px-3 py-2">Imagem</th>
                <th className="px-3 py-2">Código</th>
                <th className="px-3 py-2">Segmento</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2">Descrição / marca</th>
                <th className="px-3 py-2">Especificação / tags</th>
                <th className="px-3 py-2">Un.</th>
                <th className="px-3 py-2 text-right">Fornecedor</th>
                <th className="px-3 py-2 text-right">BDI</th>
                <th className="px-3 py-2 text-right">Venda</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className="border-t border-line/40 text-silver">
                  <td className="px-3 py-1.5">
                    {row.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={row.imageUrl} alt="" className="h-10 w-12 cursor-zoom-in rounded border border-line/50 object-contain"
                        onClick={() => setPreviewImage(row.imageUrl!)} />
                    ) : <ImagePlus size={15} className="text-steel/60" />}
                  </td>
                  <td className="px-3 py-1.5"><input className="field w-[90px] py-1 text-[11px]" value={row.code ?? ""} onChange={(e) => patch(row.id, { code: e.target.value })} /></td>
                  <td className="px-3 py-1.5"><input className="field w-[110px] py-1 text-[11px]" value={row.segment ?? ""} onChange={(e) => patch(row.id, { segment: e.target.value })} /></td>
                  <td className="px-3 py-1.5"><input className="field min-w-[90px] py-1 text-[11px]" value={row.category} onChange={(e) => patch(row.id, { category: e.target.value })} /></td>
                  <td className="px-3 py-1.5">
                    <input className="field min-w-[170px] py-1 text-[11px]" value={row.description} onChange={(e) => patch(row.id, { description: e.target.value })} />
                    <input className="field mt-1 min-w-[100px] py-1 text-[10px]" value={row.brand ?? ""} onChange={(e) => patch(row.id, { brand: e.target.value })} placeholder="marca" />
                  </td>
                  <td className="px-3 py-1.5">
                    <input className="field min-w-[170px] py-1 text-[11px]" value={row.spec ?? ""} onChange={(e) => patch(row.id, { spec: e.target.value })} />
                    <input className="field mt-1 min-w-[100px] py-1 text-[10px]" value={row.tags ?? ""} onChange={(e) => patch(row.id, { tags: e.target.value })} placeholder="tags" />
                  </td>
                  <td className="px-3 py-1.5"><input className="field w-[50px] py-1 text-[11px]" value={row.unit} onChange={(e) => patch(row.id, { unit: e.target.value })} /></td>
                  <td className="px-3 py-1.5 text-right">
                    <input className="field w-[88px] py-1 text-[11px] text-right" type="number" step="0.01" value={row.supplierPriceCents / 100}
                      onChange={(e) => patch(row.id, { supplierPriceCents: Math.round(Number(e.target.value) * 100), priceCents: salePriceFromSupplier(Math.round(Number(e.target.value) * 100), row.marginPct) })} />
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <input className="field w-[56px] py-1 text-[11px] text-right" type="number" step="0.01" value={row.marginPct}
                      onChange={(e) => { const margin = Math.max(0, Math.min(100, Number(e.target.value || 0))); patch(row.id, { marginPct: margin, priceCents: salePriceFromSupplier(row.supplierPriceCents, margin) }); }} />
                  </td>
                  <td className="px-3 py-1.5 text-right font-medium text-signal">{row.supplierPriceCents === 0 ? <span className="chip !border-amber/50 !text-amber">sem preço</span> : brl(row.priceCents / 100)}</td>
                  <td className="px-3 py-1.5 text-right">
                    <div className="flex items-center gap-1">
                      {editingId === row.id ? (
                        <>
                          <button className="text-[10.5px] text-signal hover:underline" onClick={() => saveRow(row)} disabled={busy}>{saved === row.id ? "salvo" : "salvar"}</button>
                          <button className="text-[10.5px] text-steel" onClick={() => setEditingId(null)}>cancelar</button>
                        </>
                      ) : (
                        <>
                          <button className="text-[10.5px] text-signal hover:underline" onClick={() => startEdit(row)}>editar</button>
                          <button className="text-[10.5px] text-steel hover:text-alarm" onClick={() => remove(row.id)}>{row.active ? "arquivar" : "arquivado"}</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-8 text-center text-[12px] text-steel">Nenhum item encontrado para estes filtros.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {previewImage ? (
        <div role="dialog" aria-modal="true" aria-label="Imagem do produto" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" onClick={() => setPreviewImage(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewImage} alt="Imagem ampliada do produto" className="max-h-[85vh] max-w-full rounded object-contain" />
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label-mono mb-1 block">{label}</span>{children}</label>;
}
