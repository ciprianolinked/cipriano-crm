"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, Edit, Trash2, X, Upload, Sparkles, Image as ImageIcon } from "lucide-react";
import { formatBRL } from "@/lib/format";

interface CatalogItem {
  id: string;
  code: string;
  kind: string;
  category: string;
  segment: string;
  brand: string | null;
  model: string | null;
  description: string;
  spec: string;
  unit: string;
  supplierPriceCents: number;
  marginPct: number;
  priceCents: number;
  warranty: string | null;
  leadTime: string | null;
  imageUrl: string | null;
  tags: string[];
  active: boolean;
}

const EMPTY_ITEM = {
  code: "",
  kind: "equipamento",
  category: "CFTV",
  segment: "CFTV IP",
  brand: "",
  model: "",
  description: "",
  spec: "",
  unit: "un",
  supplierPriceReais: 0,
  warranty: "12 meses fabricante",
  leadTime: "5 a 10 dias úteis",
  imageUrl: "",
  tags: "",
};

export default function CatalogoPage() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [facets, setFacets] = useState({
    categories: [] as string[],
    segments: [] as string[],
    brands: [] as string[],
  });
  const [query, setQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [errorMsg, setErrorMsg] = useState("");
  const [enrichMsg, setEnrichMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const [rowImageBusy, setRowImageBusy] = useState<string | null>(null);

  // Supplier Bulk Importer Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState("");

  async function loadCatalog() {
    const res = await fetch("/api/catalog").then((r) => r.json());
    setItems(res.items ?? []);
    if (res.facets) setFacets(res.facets);
  }

  useEffect(() => {
    loadCatalog();
  }, []);

  function openNew() {
    setEditingId(null);
    setForm(EMPTY_ITEM);
    setErrorMsg("");
    setEnrichMsg("");
    setModalOpen(true);
  }

  function openEdit(item: CatalogItem) {
    setEditingId(item.id);
    const baseCostCents = item.supplierPriceCents || item.priceCents;
    setForm({
      code: item.code,
      kind: item.kind,
      category: item.category,
      segment: item.segment,
      brand: item.brand ?? "",
      model: item.model ?? "",
      description: item.description,
      spec: item.spec ?? "",
      unit: item.unit,
      supplierPriceReais: Number((baseCostCents / 100).toFixed(2)),
      warranty: item.warranty ?? "",
      leadTime: item.leadTime ?? "",
      imageUrl: item.imageUrl ?? "",
      tags: Array.isArray(item.tags) ? item.tags.join(", ") : "",
    });
    setErrorMsg("");
    setEnrichMsg("");
    setModalOpen(true);
  }

  function handlePasteImage(e: React.ClipboardEvent) {
    const file = Array.from(e.clipboardData.items)
      .find((i) => i.type.startsWith("image/"))
      ?.getAsFile();
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      const url = editingId ? `/api/catalog/${editingId}` : "/api/catalog";
      const method = editingId ? "PUT" : "POST";
      const costCents = Math.max(0, Math.round(form.supplierPriceReais * 100));
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code || undefined,
          kind: form.kind,
          category: form.category,
          segment: form.segment,
          brand: form.brand || null,
          model: form.model || null,
          description: form.description,
          spec: form.spec,
          unit: form.unit,
          supplierPriceCents: costCents,
          priceCents: costCents,
          marginPct: 0,
          warranty: form.warranty || null,
          leadTime: form.leadTime || null,
          imageUrl: form.imageUrl || null,
          tags: form.tags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erro ao salvar item");
        return;
      }
      setModalOpen(false);
      await loadCatalog();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remover este item do catálogo?")) return;
    await fetch(`/api/catalog/${id}`, { method: "DELETE" });
    await loadCatalog();
  }

  async function handleEnrichAi() {
    if (!form.description.trim()) return;
    setEnriching(true);
    setEnrichMsg("");
    try {
      const res = await fetch("/api/ai/catalog-enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: form.description,
          brand: form.brand,
          model: form.model,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        const e = d.enriched;
        if (e) {
          setForm((prev) => ({
            ...prev,
            kind: e.kind || prev.kind,
            category: e.category || prev.category,
            segment: e.segment || prev.segment,
            brand: e.brand || prev.brand,
            model: e.model || prev.model,
            spec: e.spec || prev.spec,
            unit: e.unit || prev.unit,
            warranty: e.warranty || prev.warranty,
            leadTime: e.leadTime || prev.leadTime,
            imageUrl: e.imageUrl || prev.imageUrl,
            tags: Array.isArray(e.tags) ? e.tags.join(", ") : prev.tags,
          }));
          setEnrichMsg(
            d.imageFound
              ? `Preenchido (${d.model}) + imagem oficial carregada de ${d.imageSource}.`
              : `Preenchido (${d.model}). Nenhuma imagem direta encontrada — você pode colar com Ctrl+V ou informar a URL.`
          );
        }
      }
    } finally {
      setEnriching(false);
    }
  }

  /** Busca imagem oficial do fabricante para um item do catálogo e grava a URL. */
  async function fetchImageForItem(item: CatalogItem): Promise<string | null> {
    const res = await fetch("/api/ai/catalog-enrich", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: item.description,
        brand: item.brand,
        model: item.model,
      }),
    });
    if (!res.ok) return null;
    const d = await res.json();
    return (d.enriched as { imageUrl?: string | null } | undefined)?.imageUrl ?? null;
  }

  async function handleRowImage(item: CatalogItem) {
    setRowImageBusy(item.id);
    try {
      const url = await fetchImageForItem(item);
      if (url) {
        await fetch(`/api/catalog/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl: url }),
        });
        await loadCatalog();
      }
    } finally {
      setRowImageBusy(null);
    }
  }

  /** Preenche em lote as imagens oficiais de todos os itens que ainda não possuem foto. */
  async function handleBulkImages() {
    const missing = items.filter((i) => !i.imageUrl);
    if (missing.length === 0) {
      setBulkProgress("Todos os itens já possuem imagem.");
      return;
    }
    setBulkBusy(true);
    setBulkProgress(`Buscando imagens oficiais de ${missing.length} item(ns)...`);
    let found = 0;
    for (let idx = 0; idx < missing.length; idx += 1) {
      const item = missing[idx];
      setBulkProgress(
        `Buscando imagens oficiais... ${idx + 1}/${missing.length} (${item.code}) · ${found} encontrada(s)`
      );
      try {
        const url = await fetchImageForItem(item);
        if (url) {
          found += 1;
          await fetch(`/api/catalog/${item.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageUrl: url }),
          });
        }
      } catch {
        // segue para o próximo item
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    await loadCatalog();
    setBulkProgress(`Concluído: ${found} de ${missing.length} imagem(ns) oficial(is) adicionada(s).`);
    setBulkBusy(false);
  }

  async function handleInlineCostSave(item: CatalogItem, newCostReais: number) {
    const newCostCents = Math.max(0, Math.round(newCostReais * 100));
    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id
          ? { ...x, supplierPriceCents: newCostCents, priceCents: newCostCents, marginPct: 0 }
          : x
      )
    );
    await fetch(`/api/catalog/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supplierPriceCents: newCostCents, priceCents: newCostCents, marginPct: 0 }),
    });
  }

  async function handleSupplierFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => "");
    setImportText(text);
    e.target.value = "";
  }

  async function handleRunImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importText.trim()) return;
    setImporting(true);
    setImportResult("");
    try {
      const res = await fetch("/api/catalog/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: importText }),
      });
      const d = await res.json();
      if (!res.ok) {
        setImportResult(d.error || "Erro ao importar.");
        return;
      }
      setImportResult(
        `${d.importedCount} item(ns) importado(s) com custo base.${
          d.skippedDuplicates?.length
            ? ` ${d.skippedDuplicates.length} duplicado(s) ignorado(s).`
            : ""
        }`
      );
      await loadCatalog();
    } finally {
      setImporting(false);
    }
  }

  const filtered = items.filter((item) => {
    if (segmentFilter !== "all" && item.segment !== segmentFilter) return false;
    if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
    if (brandFilter !== "all" && (item.brand ?? "") !== brandFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.brand ?? "").toLowerCase().includes(q) ||
        (item.model ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal">Catálogo ERP · tempo real</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Catálogo de equipamentos e serviços
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-steel">
          Base técnica de custos (fornecedor). O <strong className="text-white">Markup e BDI</strong>{" "}
          agora são ajustados diretamente em cada proposta — em massa ou por produto — garantindo
          precificação estratégica caso a caso.
        </p>
      </div>

      {/* Smart Registration Banner */}
      <section className="card flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
        <div>
          <div className="label-mono text-signal">Cadastro inteligente &amp; importação</div>
          <p className="mt-1 text-xs text-silver/85">
            Cadastre itens com código automático, preenchimento técnico por IA (com busca automática
            de imagem oficial do fabricante) ou importe listas de distribuidores.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={bulkBusy}
            onClick={handleBulkImages}
            className="btn border-signal/40 text-xs text-signal"
          >
            <Sparkles className={`h-3.5 w-3.5 ${bulkBusy ? "animate-pulse" : ""}`} />
            {bulkBusy ? "Buscando imagens..." : "Buscar imagens com IA (itens sem foto)"}
          </button>
          <button
            type="button"
            onClick={() => {
              setImportResult("");
              setImportOpen(true);
            }}
            className="btn text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-signal" />
            Importar anexo fornecedor
          </button>
          <button type="button" onClick={openNew} className="btn btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Novo produto / serviço
          </button>
        </div>
        {bulkProgress && (
          <p className="text-[11.5px] text-steel">
            {bulkProgress}
          </p>
        )}
      </section>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar código, descrição, marca..."
            className="field pl-8 text-xs"
          />
        </div>
        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="field text-xs"
        >
          <option value="all">Todos os segmentos</option>
          {facets.segments.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="field text-xs"
        >
          <option value="all">Todas as categorias</option>
          {facets.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="field text-xs"
        >
          <option value="all">Todas as marcas</option>
          {facets.brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* Table (Base Cost Only — Markup & BDI removed from catalog) */}
      <section className="card overflow-hidden">
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line/70 bg-abyss2/60 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Item / Especificação</th>
                <th className="px-4 py-3">Segmento / Marca</th>
                <th className="px-4 py-3 text-right">Custo base (R$)</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/40">
              {filtered.map((item) => {
                const costCents = item.supplierPriceCents || item.priceCents;
                return (
                  <tr key={item.id} className="transition hover:bg-navy2/40">
                    <td className="px-4 py-3 font-mono font-semibold text-signal">{item.code}</td>
                    <td className="max-w-md px-4 py-3">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.description}
                            className="h-9 w-9 shrink-0 rounded-md border border-line/70 bg-white object-contain p-0.5"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line/50 bg-abyss2/70 text-steel/50">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-white">{item.description}</div>
                          {item.spec && (
                            <div className="mt-0.5 line-clamp-1 text-[11px] text-steel">
                              {item.spec}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="chip">{item.segment || item.category}</span>
                        {item.brand && <span className="text-[11px] text-silver">{item.brand}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-white">
                      <div className="inline-flex items-center gap-1">
                        <span className="text-[11px] text-steel">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          defaultValue={Number((costCents / 100).toFixed(2))}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isNaN(val) && Math.round(val * 100) !== costCents) {
                              handleInlineCostSave(item, val);
                            }
                          }}
                          title="Custo base — salva automaticamente ao sair"
                          className="w-24 rounded border border-line/70 bg-abyss2/80 px-2 py-0.5 text-right font-mono text-xs font-semibold text-white focus:border-signal"
                        />
                        <span className="text-[11px] text-steel">/{item.unit}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-steel">
                        {formatBRL(costCents)} base
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          disabled={rowImageBusy === item.id}
                          onClick={() => handleRowImage(item)}
                          title="Buscar imagem oficial do fabricante"
                          className={`btn px-2 py-1 text-[11px] ${
                            item.imageUrl ? "border-armed/40 text-armed" : ""
                          }`}
                        >
                          <Sparkles
                            className={`h-3 w-3 ${rowImageBusy === item.id ? "animate-pulse" : ""}`}
                          />
                          Imagem
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="btn px-2.5 py-1 text-[11px]"
                        >
                          <Edit className="h-3 w-3" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="btn border-alarm/40 px-2 py-1 text-[11px] text-alarm"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit / Create Modal */}
      {modalOpen && (
        <div
          onPaste={handlePasteImage}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSubmit}
            className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="label-mono text-signal">Catálogo ERP</p>
                <h2 className="font-display text-lg font-bold text-white">
                  {editingId ? "Editar item do catálogo" : "Novo produto ou serviço"}
                </h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-alarm/50 bg-alarm/15 p-3 text-xs text-alarm">
                {errorMsg}
              </div>
            )}
            {enrichMsg && (
              <div className="rounded-lg border border-armed/40 bg-armed/10 p-3 text-xs text-armed">
                {enrichMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label-mono mb-1 block">Código (auto se vazio)</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="CAM-0010"
                  className="field font-mono text-xs"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Tipo</label>
                <select
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value })}
                  className="field text-xs"
                >
                  <option value="equipamento">Equipamento</option>
                  <option value="servico">Serviço</option>
                  <option value="material">Material</option>
                </select>
              </div>
              <div>
                <label className="label-mono mb-1 block">Categoria</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="field text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="label-mono">Descrição *</label>
                  <button
                    type="button"
                    disabled={enriching || !form.description.trim()}
                    onClick={handleEnrichAi}
                    className="btn border-signal/50 px-2.5 py-1 text-[11px] text-signal"
                  >
                    <Sparkles className="h-3 w-3" />
                    {enriching
                      ? "Preenchendo + buscando imagem do fabricante..."
                      : "Preencher com IA + imagem do fabricante"}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ex: Câmera IP Intelbras VIP 1230 B FC+ ou Leitor Facial Hikvision DS-K1T673DX"
                  className="field text-xs"
                />
              </div>

              <div>
                <label className="label-mono mb-1 block">Marca</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="field text-xs"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Modelo</label>
                <input
                  type="text"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                  className="field text-xs"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Segmento</label>
                <input
                  type="text"
                  value={form.segment}
                  onChange={(e) => setForm({ ...form, segment: e.target.value })}
                  className="field text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="label-mono mb-1 block">Especificação técnica</label>
                <textarea
                  rows={2}
                  value={form.spec}
                  onChange={(e) => setForm({ ...form, spec: e.target.value })}
                  className="field text-xs"
                />
              </div>

              <div>
                <label className="label-mono mb-1 block text-signal">Custo base / fornecedor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.supplierPriceReais}
                  onChange={(e) =>
                    setForm({ ...form, supplierPriceReais: Math.max(0, Number(e.target.value)) })
                  }
                  className="field font-mono text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Unidade</label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="field text-xs"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Garantia</label>
                <input
                  type="text"
                  value={form.warranty}
                  onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                  className="field text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="label-mono mb-1 block">
                  Imagem do fabricante (preenchida pela IA, URL ou Ctrl+V)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://... ou clique em Preencher com IA"
                    className="field flex-1 text-xs"
                  />
                  {form.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.imageUrl}
                      alt="Prévia do produto"
                      className="h-12 w-12 shrink-0 rounded-lg border border-signal/40 bg-white object-contain p-1"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-line/60 bg-abyss2/60 p-3 text-[11px] text-steel">
              O preço de venda é calculado automaticamente em cada proposta usando o{" "}
              <strong className="text-silver">Markup (%)</strong> e o{" "}
              <strong className="text-silver">BDI (%)</strong> daquela negociação.
            </div>

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setModalOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Salvando..." : "Salvar no catálogo"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Supplier Bulk Importer Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRunImport}
            className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="label-mono text-signal">Importação de fornecedor</p>
                <h2 className="font-display text-lg font-bold text-white">
                  Importar orçamento / tabela de distribuidor (custo base)
                </h2>
              </div>
              <button type="button" onClick={() => setImportOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="btn cursor-pointer text-xs">
                <Upload className="h-3.5 w-3.5 text-signal" />
                Carregar arquivo (.csv / .txt)
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleSupplierFileSelect}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-steel">
                Importa com custo base (markup e BDI definidos na proposta)
              </span>
            </div>

            <textarea
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`Cole linhas separadas por ";" ou texto de orçamento. Exemplo:\nCâmera IP 4MP ColorVu DS-2CD1047G2-L; Hikvision; un; 420,00\nSwitch PoE 16 Portas SF 1600 PoE; Intelbras; un; 980,00`}
              className="field font-mono text-xs"
            />

            {importResult && (
              <div className="rounded-lg border border-armed/40 bg-armed/10 p-3 text-xs text-armed">
                {importResult}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setImportOpen(false)} className="btn">
                Fechar
              </button>
              <button type="submit" disabled={importing} className="btn btn-primary">
                {importing ? "Importando..." : "Importar para o catálogo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
