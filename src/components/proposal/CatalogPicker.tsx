"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Image as ImageIcon, Plus, Search, X } from "lucide-react";
import { brl } from "@/lib/brand";

export type PickerEntry = {
  id: string;
  kind: string;
  category: string;
  description: string;
  spec: string | null;
  unit: string;
  priceCents: number;
  code?: string | null;
  model?: string | null;
  brand?: string | null;
  segment?: string | null;
  tags?: string | null;
  imageUrl?: string | null;
};

const DEFAULT_SCOPES = [
  "Automático (segmento do item)",
  "CFTV IP",
  "Controle de Acesso",
  "Perímetro e Alarme",
  "Rede e Infraestrutura",
  "Projeto e Serviços Técnicos",
  "Manutenção",
];

/** Modal completo do catálogo ERP: busca, segmento, escolha do escopo de destino e decisão de exibir imagem. */
export function CatalogPicker({
  open,
  onClose,
  entries,
  onAdd,
  title = "Catálogo de produtos e serviços",
}: {
  open: boolean;
  onClose: () => void;
  entries: PickerEntry[];
  onAdd: (entry: PickerEntry, qty: number, options?: { targetScope?: string; includeImage?: boolean }) => void;
  title?: string;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [segmentFilter, setSegmentFilter] = useState("Todos");
  const [targetScope, setTargetScope] = useState("Automático (segmento do item)");
  const [customScope, setCustomScope] = useState("");
  const [includeImagesByDefault, setIncludeImagesByDefault] = useState(false);
  const [itemIncludeImage, setItemIncludeImage] = useState<Record<string, boolean>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [added, setAdded] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const categories = useMemo(
    () => ["Todas", ...Array.from(new Set(entries.map((entry) => entry.category))).sort((a, b) => a.localeCompare(b, "pt-BR"))],
    [entries],
  );

  const segments = useMemo(
    () => [
      "Todos",
      ...Array.from(new Set(entries.map((entry) => entry.segment).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      ),
    ],
    [entries],
  );

  const visible = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter((entry) => {
      if (category !== "Todas" && entry.category !== category) return false;
      if (segmentFilter !== "Todos" && (entry.segment ?? "") !== segmentFilter) return false;
      if (!terms.length) return true;
      const haystack = [
        entry.code,
        entry.model,
        entry.brand,
        entry.description,
        entry.category,
        entry.segment,
        entry.tags,
        entry.spec,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [entries, query, category, segmentFilter]);

  if (!open) return null;

  function resolveIncludeImage(entry: PickerEntry): boolean {
    if (!entry.imageUrl) return false;
    return itemIncludeImage[entry.id] ?? includeImagesByDefault;
  }

  function add(entry: PickerEntry) {
    const qty = Math.max(1, Math.round(quantities[entry.id] ?? 1));
    const chosenScope =
      targetScope === "__custom__"
        ? customScope.trim() || undefined
        : targetScope === "Automático (segmento do item)"
          ? undefined
          : targetScope;
    onAdd(entry, qty, { targetScope: chosenScope, includeImage: resolveIncludeImage(entry) });
    setAdded((prev) => ({ ...prev, [entry.id]: (prev[entry.id] ?? 0) + 1 }));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-line/50 p-4">
          <div>
            <div className="label-mono text-signal">Catálogo ERP em tempo real</div>
            <h2 className="mt-1 font-display text-[16px] font-semibold text-white">{title}</h2>
            <p className="mt-1 text-[11px] text-steel">
              Filtre por segmento/categoria, escolha em qual escopo da proposta o item entra e decida se deseja incluir a imagem do produto.
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn px-2 py-1.5" aria-label="Fechar catálogo">
            <X size={15} />
          </button>
        </div>

        <div className="space-y-3 border-b border-line/40 p-4">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_210px_240px]">
            <label className="flex items-center gap-2 rounded-lg border border-line/60 bg-abyss2/60 px-3 py-2">
              <Search size={14} className="text-steel" />
              <input
                autoFocus
                className="w-full bg-transparent text-[12.5px] text-silver outline-none placeholder:text-steel"
                placeholder="Buscar código, modelo, marca, descrição…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select className="field py-1.5 text-[11.5px]" value={segmentFilter} onChange={(e) => setSegmentFilter(e.target.value)}>
              {segments.map((s) => (
                <option key={s} value={s}>
                  {s === "Todos" ? "Filtrar segmento: Todos" : s}
                </option>
              ))}
            </select>
            <select className="field py-1.5 text-[11.5px] !border-signal/40" value={targetScope} onChange={(e) => setTargetScope(e.target.value)}>
              {DEFAULT_SCOPES.map((s) => (
                <option key={s} value={s}>
                  Inserir em: {s}
                </option>
              ))}
              <option value="__custom__">Outro escopo personalizado…</option>
            </select>
          </div>

          {targetScope === "__custom__" ? (
            <input
              className="field py-1.5 text-[12px]"
              placeholder="Digite o nome do escopo (ex.: CFTV Bloco B, Portaria Remota…)"
              value={customScope}
              onChange={(e) => setCustomScope(e.target.value)}
            />
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCategory(name)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                    category === name ? "border-signal/60 bg-signal/10 text-white" : "border-line/60 text-steel hover:text-silver"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-silver">
              <input
                type="checkbox"
                checked={includeImagesByDefault}
                onChange={(e) => setIncludeImagesByDefault(e.target.checked)}
              />
              Inserir foto dos produtos por padrão
            </label>
          </div>
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto">
          {visible.length === 0 ? (
            <p className="p-6 text-center text-[12px] text-steel">Nenhum item encontrado para este filtro.</p>
          ) : (
            <ul className="divide-y divide-line/40">
              {visible.map((entry) => {
                const wantImg = resolveIncludeImage(entry);
                return (
                  <li key={entry.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-navy2/40">
                    <div className="flex h-12 w-14 items-center justify-center overflow-hidden rounded border border-line/60 bg-white/95 p-0.5">
                      {entry.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={entry.imageUrl} alt={entry.description} className="h-full w-full object-contain" />
                      ) : (
                        <ImageIcon size={15} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.code ? <span className="chip !border-signal/40 !text-[9px] font-mono !text-signal">{entry.code}</span> : null}
                        <span className="chip !text-[9px]">{entry.segment || entry.category}</span>
                        {entry.brand ? <span className="chip !text-[9px]">{entry.brand}</span> : null}
                        {entry.model ? <span className="chip !text-[9px] font-mono">Mod: {entry.model}</span> : null}
                      </div>
                      <div className="mt-1 text-[13px] font-medium text-white">{entry.description}</div>
                      {entry.spec ? <div className="mt-0.5 text-[11px] leading-relaxed text-steel">{entry.spec}</div> : null}
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        <span className="font-mono text-[11px] text-signal">
                          {brl(entry.priceCents / 100)} <span className="text-steel">/ {entry.unit}</span>
                        </span>
                        {entry.imageUrl ? (
                          <label className="flex cursor-pointer items-center gap-1 text-[10.5px] text-silver">
                            <input
                              type="checkbox"
                              checked={wantImg}
                              onChange={(e) => setItemIncludeImage((prev) => ({ ...prev, [entry.id]: e.target.checked }))}
                            />
                            Inserir imagem na proposta
                          </label>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[10px] text-steel">
                        Qtd
                        <input
                          type="number"
                          min={1}
                          className="field w-16 py-1 text-center text-[12px]"
                          value={quantities[entry.id] ?? 1}
                          onChange={(event) => setQuantities((prev) => ({ ...prev, [entry.id]: Number(event.target.value) || 1 }))}
                        />
                      </label>
                      <button type="button" className="btn btn-primary px-3 py-1.5 text-[11.5px]" onClick={() => add(entry)}>
                        <Plus size={13} /> Incluir
                      </button>
                    </div>
                    {added[entry.id] ? (
                      <div className="col-span-3 -mt-1 flex items-center gap-1 text-[10.5px] text-armed">
                        <Check size={12} /> Incluído {added[entry.id]}× nesta proposta
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line/50 p-3">
          <span className="text-[11px] text-steel">
            {visible.length} de {entries.length} itens
          </span>
          <button type="button" className="btn btn-primary px-4 py-2 text-[12px]" onClick={onClose}>
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
