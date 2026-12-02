"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  Check,
  Filter,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { brl } from "@/lib/brand";
import { fetchJson } from "@/lib/api-client";
import { salePriceFromSupplier } from "@/lib/proposal/catalog";
import {
  findSimilarCatalogConflict,
  generateCatalogCode,
  type CatalogAiSuggestion,
} from "@/lib/catalog-smart";
import {
  broadcastSync,
  extractClipboardImages,
  extractDroppedImages,
  fileToCatalogDataUrl,
  subscribeSync,
} from "@/lib/realtime-sync";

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
  model?: string | null;
  brand?: string | null;
  segment?: string | null;
  tags?: string | null;
  imageUrl?: string | null;
  warranty?: string | null;
  leadTime?: string | null;
};

type ExtractedItem = { description: string; qty: number; unit: string; unitPrice: number; total: number };

type ProductFormState = {
  kind: string;
  code: string;
  codeAuto: boolean;
  model: string;
  brand: string;
  segment: string;
  category: string;
  description: string;
  spec: string;
  unit: string;
  supplierPrice: string;
  margin: string;
  tags: string;
  warranty: string;
  leadTime: string;
  imageUrl: string;
  active: boolean;
};

const SEGMENTS = [
  "CFTV IP",
  "Controle de Acesso",
  "Perímetro e Alarme",
  "Rede e Infraestrutura",
  "Projeto e Serviços Técnicos",
  "Manutenção",
  "Geral",
];

function makeEmptyForm(existingCodes: (string | null | undefined)[]): ProductFormState {
  return {
    kind: "equipamento",
    code: generateCatalogCode({ kind: "equipamento", category: "CFTV", segment: "CFTV IP" }, existingCodes),
    codeAuto: true,
    model: "",
    brand: "",
    segment: "CFTV IP",
    category: "CFTV",
    description: "",
    spec: "",
    unit: "un",
    supplierPrice: "",
    margin: "30",
    tags: "",
    warranty: "",
    leadTime: "",
    imageUrl: "",
    active: true,
  };
}

function recordToForm(row: CatalogRecord, existingCodes: (string | null | undefined)[]): ProductFormState {
  return {
    kind: row.kind,
    code: row.code || generateCatalogCode(row, existingCodes),
    codeAuto: !row.code,
    model: row.model ?? "",
    brand: row.brand ?? "",
    segment: row.segment ?? "Geral",
    category: row.category,
    description: row.description,
    spec: row.spec ?? "",
    unit: row.unit,
    supplierPrice: (row.supplierPriceCents / 100).toString(),
    margin: row.marginPct.toString(),
    tags: row.tags ?? "",
    warranty: row.warranty ?? "",
    leadTime: row.leadTime ?? "",
    imageUrl: row.imageUrl ?? "",
    active: row.active,
  };
}

export function CatalogManager({ items }: { items: CatalogRecord[] }) {
  const [rows, setRows] = useState<CatalogRecord[]>(items);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const existingCodes = useMemo(() => rows.map((r) => r.code), [rows]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<ProductFormState>(() => makeEmptyForm(items.map((r) => r.code)));

  // Modal de edição completa do produto
  const [editModalRow, setEditModalRow] = useState<CatalogRecord | null>(null);
  const [editForm, setEditForm] = useState<ProductFormState | null>(null);

  // Modal de confirmação de exclusão contra clique acidental
  const [deleteTarget, setDeleteTarget] = useState<CatalogRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [busy, setBusy] = useState(false);
  const [aiBusyTarget, setAiBusyTarget] = useState<"create" | "edit" | null>(null);
  const [rowStatus, setRowStatus] = useState<Record<string, "saving" | "saved" | "error">>({});
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [flash, setFlash] = useState("");

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [segment, setSegment] = useState("");
  const [kind, setKind] = useState("");
  const [brand, setBrand] = useState("");
  const [inactive, setInactive] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [dropActiveTarget, setDropActiveTarget] = useState<string | null>(null);

  // Anexo de fornecedor
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [extractedItems, setExtractedItems] = useState<ExtractedItem[]>([]);
  const [extractSource, setExtractSource] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createImgInputRef = useRef<HTMLInputElement>(null);
  const editImgInputRef = useRef<HTMLInputElement>(null);

  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Sincroniza quando o servidor envia novos dados
  useEffect(() => {
    setRows(items);
  }, [items]);

  const reloadFromApi = useCallback(async () => {
    try {
      const data = await fetchJson<{ items: CatalogRecord[] }>("/api/catalog");
      if (Array.isArray(data.items)) setRows(data.items);
    } catch {
      // mantém estado local
    }
  }, []);

  // Tempo real entre abas e componentes
  useEffect(() => {
    const unsub = subscribeSync(["catalog"], () => {
      void reloadFromApi();
    });
    return unsub;
  }, [reloadFromApi]);

  useEffect(() => {
    const timers = saveTimers.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const facets = useMemo(
    () => ({
      categories: [...new Set(rows.map((row) => row.category))].sort((a, b) => a.localeCompare(b, "pt-BR")),
      segments: [...new Set(rows.map((row) => row.segment).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
      brands: [...new Set(rows.map((row) => row.brand).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
    }),
    [rows],
  );

  const visible = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((row) => {
      if (row.active === inactive) return false;
      if (kind && row.kind !== kind) return false;
      if (category && row.category !== category) return false;
      if (segment && row.segment !== segment) return false;
      if (brand && row.brand !== brand) return false;
      if (!terms.length) return true;
      const haystack = [row.code, row.model, row.description, row.spec, row.brand, row.segment, row.tags, row.category]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [rows, query, category, segment, kind, brand, inactive]);

  // Conflito em tempo real no formulário de criação
  const createConflict = useMemo(() => {
    if (!createForm.description.trim()) return null;
    return findSimilarCatalogConflict(
      {
        code: createForm.code,
        model: createForm.model,
        brand: createForm.brand,
        kind: createForm.kind,
        category: createForm.category,
        segment: createForm.segment,
        description: createForm.description,
        active: true,
      },
      rows,
    );
  }, [createForm, rows]);

  // Conflito em tempo real no modal de edição
  const editConflict = useMemo(() => {
    if (!editModalRow || !editForm || !editForm.description.trim()) return null;
    return findSimilarCatalogConflict(
      {
        id: editModalRow.id,
        code: editForm.code,
        model: editForm.model,
        brand: editForm.brand,
        kind: editForm.kind,
        category: editForm.category,
        segment: editForm.segment,
        description: editForm.description,
        active: editForm.active,
      },
      rows,
    );
  }, [editModalRow, editForm, rows]);

  function updateCreateField(patch: Partial<ProductFormState>) {
    setCreateForm((prev) => {
      const next = { ...prev, ...patch };
      if (next.codeAuto && ("description" in patch || "category" in patch || "segment" in patch || "kind" in patch)) {
        next.code = generateCatalogCode(
          { kind: next.kind, category: next.category, segment: next.segment, description: next.description },
          existingCodes,
        );
      }
      return next;
    });
    setError("");
  }

  function payloadFromRow(row: CatalogRecord) {
    return {
      id: row.id,
      description: row.description,
      spec: row.spec ?? "",
      kind: row.kind,
      category: row.category,
      unit: row.unit,
      supplierPrice: row.supplierPriceCents / 100,
      margin: row.marginPct,
      code: row.code ?? "",
      model: row.model ?? "",
      brand: row.brand ?? "",
      segment: row.segment ?? "",
      tags: row.tags ?? "",
      imageUrl: row.imageUrl ?? "",
      warranty: row.warranty ?? "",
      leadTime: row.leadTime ?? "",
      active: row.active,
      revisionNote: "Edição em tempo real",
    };
  }

  const persistRowNow = useCallback(async (rowToSave: CatalogRecord) => {
    setRowStatus((prev) => ({ ...prev, [rowToSave.id]: "saving" }));
    setRowError((prev) => {
      const copy = { ...prev };
      delete copy[rowToSave.id];
      return copy;
    });
    try {
      const data = await fetchJson<{ item: CatalogRecord }>("/api/catalog", {
        method: "PATCH",
        body: JSON.stringify(payloadFromRow(rowToSave)),
      });
      setRows((prev) => prev.map((r) => (r.id === data.item.id ? { ...r, ...data.item } : r)));
      setRowStatus((prev) => ({ ...prev, [rowToSave.id]: "saved" }));
      broadcastSync("catalog");
      setTimeout(() => {
        setRowStatus((prev) => (prev[rowToSave.id] === "saved" ? { ...prev, [rowToSave.id]: undefined as never } : prev));
      }, 2200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao salvar automaticamente.";
      setRowStatus((prev) => ({ ...prev, [rowToSave.id]: "error" }));
      setRowError((prev) => ({ ...prev, [rowToSave.id]: msg }));
    }
  }, []);

  /** Atualiza o estado local imediatamente e agenda auto-save em 550ms! */
  function autoPatchRow(id: string, change: Partial<CatalogRecord>, immediate = false) {
    let updatedRow: CatalogRecord | null = null;
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        updatedRow = { ...row, ...change };
        return updatedRow;
      }),
    );
    if (saveTimers.current[id]) clearTimeout(saveTimers.current[id]);
    if (immediate) {
      const target = updatedRow ?? rowsRef.current.find((r) => r.id === id);
      if (target) void persistRowNow({ ...target, ...change });
      return;
    }
    saveTimers.current[id] = setTimeout(() => {
      const latest = rowsRef.current.find((r) => r.id === id);
      if (latest) void persistRowNow(latest);
    }, 550);
  }

  function flushRowSave(id: string) {
    if (saveTimers.current[id]) {
      clearTimeout(saveTimers.current[id]);
      delete saveTimers.current[id];
      const latest = rowsRef.current.find((r) => r.id === id);
      if (latest) void persistRowNow(latest);
    }
  }

  function openEditModal(row: CatalogRecord) {
    setModalError("");
    setEditModalRow(row);
    setEditForm(recordToForm(row, existingCodes.filter((c) => c !== row.code)));
  }

  async function saveEditModal() {
    if (!editModalRow || !editForm) return;
    if (!editForm.description.trim()) {
      setModalError("Informe a descrição do produto.");
      return;
    }
    if (editConflict) {
      setModalError(editConflict.message);
      return;
    }
    setBusy(true);
    setModalError("");
    try {
      const data = await fetchJson<{ item: CatalogRecord }>("/api/catalog", {
        method: "PATCH",
        body: JSON.stringify({
          id: editModalRow.id,
          kind: editForm.kind,
          code: editForm.code.trim(),
          model: editForm.model.trim(),
          brand: editForm.brand.trim(),
          segment: editForm.segment,
          category: editForm.category.trim() || "CFTV",
          description: editForm.description.trim(),
          spec: editForm.spec.trim(),
          unit: editForm.unit.trim() || "un",
          supplierPrice: Number(editForm.supplierPrice || 0),
          margin: Number(editForm.margin || 30),
          tags: editForm.tags.trim(),
          warranty: editForm.warranty.trim(),
          leadTime: editForm.leadTime.trim(),
          imageUrl: editForm.imageUrl.trim(),
          active: editForm.active,
          revisionNote: "Atualização no popup do catálogo",
        }),
      });
      setRows((prev) => prev.map((r) => (r.id === data.item.id ? data.item : r)));
      setEditModalRow(null);
      setEditForm(null);
      setFlash(`Produto "${data.item.description}" atualizado em tempo real.`);
      broadcastSync("catalog");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Não foi possível atualizar o produto.");
    } finally {
      setBusy(false);
    }
  }

  async function createProduct() {
    if (!createForm.description.trim()) {
      setError("Informe a descrição do produto.");
      return;
    }
    if (createConflict) {
      setError(createConflict.message);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await fetchJson<{ items: CatalogRecord[] }>("/api/catalog", {
        method: "POST",
        body: JSON.stringify({
          kind: createForm.kind,
          code: createForm.code.trim(),
          model: createForm.model.trim(),
          brand: createForm.brand.trim(),
          segment: createForm.segment,
          category: createForm.category.trim() || "CFTV",
          description: createForm.description.trim(),
          spec: createForm.spec.trim(),
          unit: createForm.unit.trim() || "un",
          supplierPrice: Number(createForm.supplierPrice || 0),
          margin: Number(createForm.margin || 30),
          tags: createForm.tags.trim(),
          warranty: createForm.warranty.trim(),
          leadTime: createForm.leadTime.trim(),
          imageUrl: createForm.imageUrl.trim(),
        }),
      });
      const added = data.items ?? [];
      const nextRows = [...added, ...rowsRef.current];
      setRows(nextRows);
      setCreateForm(makeEmptyForm(nextRows.map((r) => r.code)));
      setCreateOpen(false);
      setFlash(`Produto "${added[0]?.description ?? createForm.description}" adicionado com código ${added[0]?.code ?? createForm.code}.`);
      broadcastSync("catalog");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao adicionar o produto.");
    } finally {
      setBusy(false);
    }
  }

  async function fillWithAi(target: "create" | "edit") {
    const current = target === "create" ? createForm : editForm;
    if (!current || !current.description.trim()) {
      const msg = "Digite primeiro o nome ou modelo do produto para preencher os demais campos com IA.";
      if (target === "create") setError(msg);
      else setModalError(msg);
      return;
    }
    setAiBusyTarget(target);
    if (target === "create") setError("");
    else setModalError("");
    try {
      const data = await fetchJson<{ suggestion: CatalogAiSuggestion; source: string }>("/api/catalog/ai-fill", {
        method: "POST",
        body: JSON.stringify({
          description: current.description,
          model: current.model,
          brand: current.brand,
          category: current.category,
          segment: current.segment,
          kind: current.kind,
        }),
      });
      const s = data.suggestion;
      const apply = (prev: ProductFormState): ProductFormState => ({
        ...prev,
        kind: s.kind || prev.kind,
        code: prev.codeAuto || !prev.code.trim() ? s.code : prev.code,
        model: prev.model.trim() || s.model,
        brand: prev.brand.trim() || s.brand,
        category: s.category || prev.category,
        segment: s.segment || prev.segment,
        unit: s.unit || prev.unit,
        spec: prev.spec.trim() || s.spec,
        tags: prev.tags.trim() || s.tags,
        warranty: prev.warranty.trim() || s.warranty,
        leadTime: prev.leadTime.trim() || s.leadTime,
      });
      if (target === "create") setCreateForm(apply);
      else setEditForm((prev) => (prev ? apply(prev) : prev));
      setFlash(
        data.source === "ia"
          ? "Campos preenchidos com IA. Revise os detalhes antes de salvar."
          : "Campos preenchidos automaticamente pelo motor técnico Cipriano.",
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível preencher automaticamente.";
      if (target === "create") setError(msg);
      else setModalError(msg);
    } finally {
      setAiBusyTarget(null);
    }
  }

  async function applyImageFileToTarget(file: File, target: "create" | "edit" | { rowId: string }) {
    try {
      const dataUrl = await fileToCatalogDataUrl(file);
      if (target === "create") {
        setCreateForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      } else if (target === "edit") {
        setEditForm((prev) => (prev ? { ...prev, imageUrl: dataUrl } : prev));
      } else {
        autoPatchRow(target.rowId, { imageUrl: dataUrl }, true);
      }
      setFlash("Imagem aplicada! Atualizada em tempo real.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível processar a imagem.";
      if (target === "edit") setModalError(msg);
      else setError(msg);
    }
  }

  function handlePasteImage(event: ClipboardEvent, target: "create" | "edit" | { rowId: string }) {
    const imgs = extractClipboardImages(event.clipboardData);
    if (imgs.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      void applyImageFileToTarget(imgs[0], target);
    }
  }

  function handleDropImage(event: DragEvent, target: "create" | "edit" | { rowId: string }) {
    const imgs = extractDroppedImages(event.dataTransfer);
    setDropActiveTarget(null);
    if (imgs.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      void applyImageFileToTarget(imgs[0], target);
    }
  }

  // Listener global de Ctrl+V quando o modal de edição ou formulário de novo produto está aberto
  useEffect(() => {
    if (!editModalRow && !createOpen) return;
    const onWindowPaste = (event: globalThis.ClipboardEvent) => {
      const imgs = extractClipboardImages(event.clipboardData);
      if (!imgs.length) return;
      event.preventDefault();
      void applyImageFileToTarget(imgs[0], editModalRow ? "edit" : "create");
    };
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editModalRow, createOpen]);

  async function confirmPermanentDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await fetchJson(`/api/catalog?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setFlash(`Item "${deleteTarget.description}" excluído do catálogo.`);
      setDeleteTarget(null);
      broadcastSync("catalog");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao excluir o item.");
    } finally {
      setDeleting(false);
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
    setError("");
    try {
      const data = await fetchJson<{ items: CatalogRecord[]; skipped?: string[] }>("/api/catalog", {
        method: "POST",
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
      const added = data.items ?? [];
      setRows((prev) => [...added, ...prev]);
      setExtractedItems([]);
      setExtractSource("");
      const skipMsg = data.skipped?.length ? ` (${data.skipped.length} semelhante(s)/duplicado(s) ignorado(s))` : "";
      setFlash(`${added.length} item(ns) adicionado(s) com código automático${skipMsg}.`);
      broadcastSync("catalog");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao adicionar os itens.");
    } finally {
      setBusy(false);
    }
  }

  const createSalePrice = salePriceFromSupplier(Number(createForm.supplierPrice || 0) * 100, Number(createForm.margin || 30));
  const editSalePrice = editForm
    ? salePriceFromSupplier(Number(editForm.supplierPrice || 0) * 100, Number(editForm.margin || 30))
    : 0;

  return (
    <div className="space-y-4">
      {/* Barra superior de ações rápidas + anexo do fornecedor */}
      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="label-mono text-signal">Cadastro inteligente & importação</div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
              Cadastre produtos com código automático e IA, cole ou arraste imagens direto do clipboard (<b className="text-silver">Ctrl+V</b>) ou importe orçamentos de fornecedores.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.csv,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void extractAnexo(file);
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={extracting}
            >
              <Upload size={14} /> {extracting ? "Lendo anexo…" : "Importar anexo fornecedor"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setCreateForm(makeEmptyForm(existingCodes));
                setError("");
                setCreateOpen((v) => !v);
              }}
            >
              <Plus size={14} /> {createOpen ? "Fechar novo produto" : "Novo produto / serviço"}
            </button>
          </div>
        </div>

        {extractError ? <p className="mt-3 text-[11.5px] text-amber">{extractError}</p> : null}
        {extractedItems.length ? (
          <div className="mt-3 rounded-lg border border-line/50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[12px] text-silver">
                {extractedItems.length} item(ns) identificado(s) {extractSource ? `(${extractSource})` : ""}
              </span>
              <button className="btn btn-primary px-3 py-1 text-[11px]" onClick={addExtractedToCatalog} disabled={busy}>
                Adicionar ao catálogo
              </button>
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

      {error ? (
        <div role="alert" className="flex items-start justify-between gap-2 rounded-lg border border-alarm/35 bg-alarm/5 p-3 text-[12px] text-alarm">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="text-alarm/80 hover:text-alarm"><X size={14} /></button>
        </div>
      ) : null}
      {flash ? (
        <div role="status" className="flex items-start justify-between gap-2 rounded-lg border border-armed/30 bg-armed/5 p-3 text-[12px] text-silver">
          <span>{flash}</span>
          <button type="button" onClick={() => setFlash("")} className="text-steel hover:text-white"><X size={14} /></button>
        </div>
      ) : null}

      {/* Painel de Novo Produto com Código Automático, IA e Imagem por Colar/Arrastar/URL */}
      {createOpen ? (
        <section
          className="card border-signal/35 p-5"
          onPaste={(e) => handlePasteImage(e, "create")}
          onDragOver={(e) => {
            e.preventDefault();
            setDropActiveTarget("create");
          }}
          onDragLeave={() => setDropActiveTarget(null)}
          onDrop={(e) => handleDropImage(e, "create")}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/50 pb-3">
            <div>
              <div className="label-mono text-signal">Novo item do catálogo</div>
              <h2 className="mt-1 font-display text-base font-semibold text-white">Adicionar produto ou serviço</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn !border-signal/45 !bg-signal/10 !text-signal text-[11.5px]"
                onClick={() => void fillWithAi("create")}
                disabled={aiBusyTarget === "create"}
              >
                {aiBusyTarget === "create" ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {aiBusyTarget === "create" ? "Preenchendo…" : "Preencher campos com IA"}
              </button>
              <button type="button" className="btn px-2 py-1.5" onClick={() => setCreateOpen(false)} aria-label="Fechar">
                <X size={15} />
              </button>
            </div>
          </div>

          <ProductFormFields
            form={createForm}
            salePriceCents={createSalePrice}
            conflictMessage={createConflict?.message ?? null}
            dropActive={dropActiveTarget === "create"}
            imgInputRef={createImgInputRef}
            onChange={updateCreateField}
            onRegenerateCode={() =>
              setCreateForm((prev) => ({
                ...prev,
                codeAuto: true,
                code: generateCatalogCode(
                  { kind: prev.kind, category: prev.category, segment: prev.segment, description: prev.description },
                  existingCodes,
                ),
              }))
            }
            onSelectImageFile={(file) => void applyImageFileToTarget(file, "create")}
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/40 pt-3">
            <span className="text-[11px] text-steel">
              Dica: pressione <b className="text-silver">Ctrl+V</b> em qualquer lugar deste painel para colar a imagem do produto.
            </span>
            <div className="flex gap-2">
              <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void createProduct()}
                disabled={busy || !createForm.description.trim() || Boolean(createConflict)}
              >
                {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
                {busy ? "Salvando…" : "Adicionar ao catálogo"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Filtros + Tabela com Auto-save em tempo real */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/50 p-3">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-line/60 px-3 py-1.5">
            <Filter size={14} className="text-steel" />
            <input
              className="w-full min-w-[180px] bg-transparent text-[12px] text-silver outline-none placeholder:text-steel"
              placeholder="Buscar por código, modelo, descrição, marca, tags…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="text-steel hover:text-white">
                <X size={13} />
              </button>
            ) : null}
          </div>
          <select className="field w-auto py-1.5 text-[11.5px]" value={segment} onChange={(e) => setSegment(e.target.value)}>
            <option value="">Todos os segmentos</option>
            {facets.segments.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas as categorias</option>
            {facets.categories.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">Todas as marcas</option>
            {facets.brands.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select className="field w-auto py-1.5 text-[11.5px]" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tipo</option>
            <option value="equipamento">Equipamento</option>
            <option value="servico">Serviço</option>
          </select>
          <label className="flex items-center gap-1.5 text-[11px] text-steel">
            <input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} /> Inativos
          </label>
          <span className="font-mono text-[10.5px] text-steel">
            {visible.length} / {rows.length}
          </span>
        </div>

        <div className="border-b border-line/30 bg-abyss2/40 px-3 py-1.5 text-[10.5px] text-steel">
          Edição rápida: qualquer campo alterado na tabela <b className="text-silver">salva automaticamente</b>. Clique em{" "}
          <b className="text-signal">Editar</b> para abrir o popup completo (com IA e imagem por Ctrl+V/arraste).
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1220px] text-left text-[12px]">
            <thead>
              <tr className="bg-navy/50 font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                <th className="px-3 py-2">Imagem</th>
                <th className="px-3 py-2">Código</th>
                <th className="px-3 py-2">Descrição / Modelo</th>
                <th className="px-3 py-2">Marca / Segmento</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2">Un.</th>
                <th className="px-3 py-2 text-right">Fornecedor</th>
                <th className="px-3 py-2 text-right">BDI %</th>
                <th className="px-3 py-2 text-right">Venda</th>
                <th className="px-3 py-2 text-right">Ações / Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const st = rowStatus[row.id];
                const rErr = rowError[row.id];
                return (
                  <tr key={row.id} className="border-t border-line/40 align-top text-silver hover:bg-navy2/20">
                    <td
                      className={`px-3 py-2 ${dropActiveTarget === row.id ? "bg-signal/15" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropActiveTarget(row.id);
                      }}
                      onDragLeave={() => setDropActiveTarget(null)}
                      onDrop={(e) => handleDropImage(e, { rowId: row.id })}
                      onPaste={(e) => handlePasteImage(e, { rowId: row.id })}
                      title="Clique para ampliar ou editar · Arraste uma imagem aqui"
                    >
                      {row.imageUrl ? (
                        <div className="group relative h-11 w-14">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={row.imageUrl}
                            alt={row.description}
                            className="h-11 w-14 cursor-zoom-in rounded border border-line/60 bg-white/95 object-contain p-0.5"
                            onClick={() => setPreviewImage(row.imageUrl!)}
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="flex h-11 w-14 items-center justify-center rounded border border-dashed border-line/70 text-steel hover:border-signal/60 hover:text-signal"
                          title="Adicionar imagem ao produto"
                        >
                          <ImagePlus size={15} />
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        aria-label={`Código de ${row.description}`}
                        className="field w-[98px] py-1 font-mono text-[11px]"
                        value={row.code ?? ""}
                        placeholder="Automático"
                        onChange={(e) => autoPatchRow(row.id, { code: e.target.value })}
                        onBlur={() => flushRowSave(row.id)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        aria-label={`Descrição de ${row.description}`}
                        className="field min-w-[200px] py-1 text-[11.5px] font-medium text-white"
                        value={row.description}
                        onChange={(e) => autoPatchRow(row.id, { description: e.target.value })}
                        onBlur={() => flushRowSave(row.id)}
                      />
                      <div className="mt-1 flex gap-1.5">
                        <input
                          aria-label={`Modelo de ${row.description}`}
                          className="field w-[135px] py-0.5 font-mono text-[10.5px]"
                          value={row.model ?? ""}
                          placeholder="Modelo (opcional)"
                          onChange={(e) => autoPatchRow(row.id, { model: e.target.value })}
                          onBlur={() => flushRowSave(row.id)}
                        />
                        <input
                          aria-label={`Especificação de ${row.description}`}
                          className="field min-w-[150px] flex-1 py-0.5 text-[10.5px]"
                          value={row.spec ?? ""}
                          placeholder="Especificação técnica"
                          onChange={(e) => autoPatchRow(row.id, { spec: e.target.value })}
                          onBlur={() => flushRowSave(row.id)}
                        />
                      </div>
                      {rErr ? <p className="mt-1 text-[10.5px] text-alarm">{rErr}</p> : null}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="field w-[125px] py-1 text-[11px]"
                        value={row.brand ?? ""}
                        placeholder="Marca"
                        onChange={(e) => autoPatchRow(row.id, { brand: e.target.value })}
                        onBlur={() => flushRowSave(row.id)}
                      />
                      <select
                        className="field mt-1 w-[125px] py-0.5 text-[10.5px]"
                        value={row.segment ?? "Geral"}
                        onChange={(e) => autoPatchRow(row.id, { segment: e.target.value }, true)}
                      >
                        {Array.from(new Set([...SEGMENTS, ...(row.segment ? [row.segment] : [])])).map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="field w-[100px] py-1 text-[11px]"
                        value={row.category}
                        onChange={(e) => autoPatchRow(row.id, { category: e.target.value })}
                        onBlur={() => flushRowSave(row.id)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="field w-[54px] py-1 text-center text-[11px]"
                        value={row.unit}
                        onChange={(e) => autoPatchRow(row.id, { unit: e.target.value })}
                        onBlur={() => flushRowSave(row.id)}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        className="field w-[92px] py-1 text-right text-[11px]"
                        type="number"
                        step="0.01"
                        value={row.supplierPriceCents / 100}
                        onChange={(e) => {
                          const sup = Math.round((Number(e.target.value) || 0) * 100);
                          autoPatchRow(row.id, {
                            supplierPriceCents: sup,
                            priceCents: salePriceFromSupplier(sup, row.marginPct),
                          });
                        }}
                        onBlur={() => flushRowSave(row.id)}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        className="field w-[60px] py-1 text-right text-[11px]"
                        type="number"
                        step="0.01"
                        value={row.marginPct}
                        onChange={(e) => {
                          const margin = Math.max(0, Math.min(100, Number(e.target.value || 0)));
                          autoPatchRow(row.id, {
                            marginPct: margin,
                            priceCents: salePriceFromSupplier(row.supplierPriceCents, margin),
                          });
                        }}
                        onBlur={() => flushRowSave(row.id)}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-signal">
                      {row.supplierPriceCents === 0 && row.priceCents === 0 ? (
                        <span className="chip !border-amber/50 !text-amber">sem preço</span>
                      ) : (
                        brl(row.priceCents / 100)
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn px-2.5 py-1 text-[11px] !border-signal/40 !text-signal"
                          onClick={() => openEditModal(row)}
                        >
                          <Pencil size={12} /> Editar
                        </button>
                        <button
                          type="button"
                          className="btn px-2 py-1 text-[11px] !border-alarm/35 !text-alarm"
                          onClick={() => setDeleteTarget(row)}
                          aria-label={`Excluir ${row.description}`}
                          title="Excluir produto"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <div className="mt-1 text-right font-mono text-[9.5px]">
                        {st === "saving" ? <span className="text-amber">salvando…</span> : null}
                        {st === "saved" ? <span className="text-armed">salvo ✓</span> : null}
                        {st === "error" ? <span className="text-alarm">erro ao salvar</span> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-[12px] text-steel">
                    Nenhum item encontrado para estes filtros.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {/* POPUP DE EDIÇÃO COMPLETA DO PRODUTO */}
      {editModalRow && editForm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Editar produto ${editModalRow.description}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setEditModalRow(null);
              setEditForm(null);
            }
          }}
          onPaste={(e) => handlePasteImage(e, "edit")}
          onDragOver={(e) => {
            e.preventDefault();
            setDropActiveTarget("edit");
          }}
          onDragLeave={() => setDropActiveTarget(null)}
          onDrop={(e) => handleDropImage(e, "edit")}
        >
          <div className="card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/50 p-4">
              <div>
                <div className="label-mono text-signal">Editar produto · {editForm.code || "Sem código"}</div>
                <h2 className="mt-1 font-display text-[16px] font-semibold text-white">{editModalRow.description}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn !border-signal/45 !bg-signal/10 !text-signal text-[11.5px]"
                  onClick={() => void fillWithAi("edit")}
                  disabled={aiBusyTarget === "edit"}
                >
                  {aiBusyTarget === "edit" ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  {aiBusyTarget === "edit" ? "Preenchendo…" : "Completar com IA"}
                </button>
                <button
                  type="button"
                  className="btn px-2 py-1.5"
                  onClick={() => {
                    setEditModalRow(null);
                    setEditForm(null);
                  }}
                  aria-label="Fechar edição"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="scroll-thin flex-1 overflow-y-auto p-5">
              {modalError ? (
                <div role="alert" className="mb-3 rounded-lg border border-alarm/40 bg-alarm/5 p-3 text-[12px] text-alarm">
                  {modalError}
                </div>
              ) : null}

              <ProductFormFields
                form={editForm}
                salePriceCents={editSalePrice}
                conflictMessage={editConflict?.message ?? null}
                dropActive={dropActiveTarget === "edit"}
                imgInputRef={editImgInputRef}
                onChange={(patch) => {
                  setEditForm((prev) => (prev ? { ...prev, ...patch } : prev));
                  setModalError("");
                }}
                onRegenerateCode={() =>
                  setEditForm((prev) =>
                    prev
                      ? {
                          ...prev,
                          codeAuto: true,
                          code: generateCatalogCode(
                            { kind: prev.kind, category: prev.category, segment: prev.segment, description: prev.description },
                            existingCodes.filter((c) => c !== editModalRow.code),
                          ),
                        }
                      : prev,
                  )
                }
                onSelectImageFile={(file) => void applyImageFileToTarget(file, "edit")}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/50 p-4">
              <button
                type="button"
                className="btn !border-alarm/40 !text-alarm text-[11.5px]"
                onClick={() => {
                  const target = editModalRow;
                  setEditModalRow(null);
                  setEditForm(null);
                  setDeleteTarget(target);
                }}
              >
                <Trash2 size={13} /> Excluir produto…
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditModalRow(null);
                    setEditForm(null);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void saveEditModal()}
                  disabled={busy || !editForm.description.trim() || Boolean(editConflict)}
                >
                  {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
                  {busy ? "Atualizando…" : "Salvar alterações"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* POPUP DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão de produto"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="card w-full max-w-md p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-alarm/40 bg-alarm/10 text-alarm">
                <AlertTriangle size={19} />
              </span>
              <div>
                <div className="label-mono text-alarm">Confirmação de exclusão</div>
                <h3 className="mt-1 font-display text-[16px] font-semibold text-white">Excluir item do catálogo?</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-silver">
                  Você está prestes a excluir <b>{deleteTarget.description}</b>
                  {deleteTarget.code ? ` (${deleteTarget.code})` : ""}
                  {deleteTarget.model ? ` · Modelo ${deleteTarget.model}` : ""}.
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-steel">
                  As propostas já salvas não serão afetadas, mas este produto sairá permanentemente do catálogo.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t border-line/40 pt-3">
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn !border-alarm/60 !bg-alarm/15 !text-alarm hover:!bg-alarm/25"
                onClick={() => void confirmPermanentDelete()}
                disabled={deleting}
              >
                {deleting ? <LoaderCircle size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {deleting ? "Excluindo…" : "Sim, excluir permanentemente"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {previewImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Imagem do produto"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
          onClick={() => setPreviewImage(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewImage} alt="Imagem ampliada do produto" className="max-h-[85vh] max-w-full rounded bg-white p-2 object-contain" />
        </div>
      ) : null}
    </div>
  );
}

function ProductFormFields({
  form,
  salePriceCents,
  conflictMessage,
  dropActive,
  imgInputRef,
  onChange,
  onRegenerateCode,
  onSelectImageFile,
}: {
  form: ProductFormState;
  salePriceCents: number;
  conflictMessage: string | null;
  dropActive: boolean;
  imgInputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (patch: Partial<ProductFormState>) => void;
  onRegenerateCode: () => void;
  onSelectImageFile: (file: File) => void;
}) {
  return (
    <div className="mt-4 space-y-4">
      {conflictMessage ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber/45 bg-amber/10 p-3 text-[11.5px] leading-relaxed text-amber">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>{conflictMessage}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Descrição / Nome do produto *">
          <input
            className="field"
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Ex.: Câmera IP Bullet 4K ColorVu"
          />
        </Field>
        <Field label="Modelo (diferencia variantes)">
          <input
            className="field font-mono"
            value={form.model}
            onChange={(e) => onChange({ model: e.target.value })}
            placeholder="Ex.: DS-2CD2087G2 / VIP 3430"
          />
        </Field>
        <Field label="Código / SKU (automático)">
          <div className="flex gap-1">
            <input
              className="field font-mono"
              value={form.code}
              onChange={(e) => onChange({ code: e.target.value, codeAuto: false })}
              placeholder="CAM-0001"
            />
            <button
              type="button"
              className="btn px-2.5"
              onClick={onRegenerateCode}
              title="Gerar código automático"
            >
              <Wand2 size={13} />
            </button>
          </div>
        </Field>
        <Field label="Marca / Fabricante">
          <input
            className="field"
            value={form.brand}
            onChange={(e) => onChange({ brand: e.target.value })}
            placeholder="Hikvision, Intelbras, Control iD…"
          />
        </Field>

        <Field label="Tipo">
          <select className="field" value={form.kind} onChange={(e) => onChange({ kind: e.target.value })}>
            <option value="equipamento">Equipamento</option>
            <option value="servico">Serviço</option>
          </select>
        </Field>
        <Field label="Segmento / Escopo">
          <select className="field" value={form.segment} onChange={(e) => onChange({ segment: e.target.value })}>
            {Array.from(new Set([...SEGMENTS, ...(form.segment ? [form.segment] : [])])).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Categoria">
          <input className="field" value={form.category} onChange={(e) => onChange({ category: e.target.value })} placeholder="CFTV, Acesso, Rede…" />
        </Field>
        <Field label="Unidade">
          <input className="field" value={form.unit} onChange={(e) => onChange({ unit: e.target.value })} placeholder="un, m, porta, vb…" />
        </Field>

        <Field label="Preço fornecedor (R$)">
          <input
            className="field"
            type="number"
            step="0.01"
            value={form.supplierPrice}
            onChange={(e) => onChange({ supplierPrice: e.target.value })}
          />
        </Field>
        <Field label="Margem / BDI (%)">
          <input
            className="field"
            type="number"
            step="0.01"
            value={form.margin}
            onChange={(e) => onChange({ margin: e.target.value })}
          />
        </Field>
        <Field label="Garantia">
          <input className="field" value={form.warranty} onChange={(e) => onChange({ warranty: e.target.value })} placeholder="12 meses fabricante" />
        </Field>
        <Field label="Prazo de entrega">
          <input className="field" value={form.leadTime} onChange={(e) => onChange({ leadTime: e.target.value })} placeholder="5 a 10 dias úteis" />
        </Field>

        <div className="sm:col-span-2 lg:col-span-3">
          <Field label="Especificação técnica">
            <input
              className="field"
              value={form.spec}
              onChange={(e) => onChange({ spec: e.target.value })}
              placeholder="Resolução, protocolo, proteção IP, alimentação PoE…"
            />
          </Field>
        </div>
        <Field label="Tags (busca rápida)">
          <input className="field" value={form.tags} onChange={(e) => onChange({ tags: e.target.value })} placeholder="poe, 4k, externa" />
        </Field>
      </div>

      {/* Área de Imagem: URL em tempo real + Ctrl+V + Arrastar e Soltar */}
      <div
        className={`rounded-xl border-2 border-dashed p-3.5 transition ${
          dropActive ? "border-signal bg-signal/10" : "border-line/70 bg-abyss2/40"
        }`}
      >
        <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="flex h-20 w-24 items-center justify-center overflow-hidden rounded-lg border border-line/60 bg-white/95 p-1">
            {form.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={form.imageUrl} alt="Prévia do produto" className="h-full w-full object-contain" />
            ) : (
              <span className="text-center font-mono text-[9.5px] text-slate-500">Sem imagem</span>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="label-mono text-signal">Imagem do produto (URL, Colar Ctrl+V ou Arrastar)</div>
            <input
              className="field text-[11.5px]"
              value={form.imageUrl.startsWith("data:image/") ? "" : form.imageUrl}
              onChange={(e) => onChange({ imageUrl: e.target.value })}
              placeholder={
                form.imageUrl.startsWith("data:image/")
                  ? "Imagem colada/carregada pronta ✓ (ou cole uma URL aqui para substituir)"
                  : "Cole uma imagem com Ctrl+V, arraste o arquivo aqui ou informe a URL https://…"
              }
            />
            <p className="text-[10.5px] text-steel">
              Copie qualquer imagem da tela ou navegador e aperte <b className="text-silver">Ctrl+V</b>, ou arraste o arquivo para cá.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onSelectImageFile(file);
                e.target.value = "";
              }}
            />
            <button type="button" className="btn px-3 py-1.5 text-[11px]" onClick={() => imgInputRef.current?.click()}>
              <ImagePlus size={13} /> Escolher arquivo
            </button>
            {form.imageUrl ? (
              <button
                type="button"
                className="btn px-3 py-1 text-[10.5px] !text-alarm"
                onClick={() => onChange({ imageUrl: "" })}
              >
                Remover imagem
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-signal/25 bg-signal/5 px-3.5 py-2.5">
        <span className="text-[12px] text-silver">Preço de venda calculado (Fornecedor + BDI)</span>
        <span className="font-display text-lg font-bold text-signal">{brl(salePriceCents / 100)}</span>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label-mono mb-1 block">{label}</span>
      {children}
    </label>
  );
}
