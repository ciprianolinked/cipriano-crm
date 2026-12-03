"use client";

import React from "react";
import { Image as ImageIcon, Plus, ChevronDown, ChevronUp, Check, ArrowLeftRight } from "lucide-react";
import { formatReais } from "@/lib/format";

export interface CatalogPickerData {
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
  priceCents: number;
  warranty: string | null;
  leadTime: string | null;
  imageUrl: string | null;
}

interface CatalogPickerRowProps {
  c: CatalogPickerData;
  qty: number;
  expanded: boolean;
  markupPct: number;
  bdiPct: number;
  actionLabel?: "Incluir" | "Substituir";
  onQty: (value: number) => void;
  onToggleDetail: () => void;
  onAdd: () => void;
}

export function CatalogPickerRow({
  c,
  qty,
  expanded,
  markupPct,
  bdiPct,
  actionLabel = "Incluir",
  onQty,
  onToggleDetail,
  onAdd,
}: CatalogPickerRowProps) {
  const baseCost = (c.supplierPriceCents || c.priceCents) / 100;
  const unitPrice = baseCost * (1 + markupPct / 100) * (1 + bdiPct / 100);
  const total = unitPrice * qty;

  return (
    <div className="rounded-lg border border-line/60 bg-navy/50 transition hover:border-signal/40">
      <div className="flex flex-col items-stretch justify-between gap-3 p-2.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-2.5">
          {c.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={c.imageUrl}
              alt={c.description}
              className="h-12 w-12 shrink-0 rounded border border-line/70 bg-white object-contain p-0.5"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-line/60 bg-abyss2/70 text-steel/60">
              <ImageIcon className="h-4 w-4" />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold text-signal">{c.code}</span>
              <span className="chip">{c.category}</span>
              {c.brand && <span className="text-[10.5px] text-steel">{c.brand}</span>}
              {c.model && (
                <span className="font-mono text-[9.5px] text-steel">{c.model}</span>
              )}
            </div>
            <div className="mt-0.5 truncate text-xs font-medium text-white">{c.description}</div>

            <div className="mt-1 flex items-center gap-3 text-[10px] text-steel">
              <button
                type="button"
                onClick={onToggleDetail}
                className="inline-flex items-center gap-1 text-signal hover:underline"
              >
                {expanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
                {expanded ? "ocultar detalhes" : "ver detalhes"}
              </button>
              <span>
                custo {formatReais(baseCost)}/{c.unit}
              </span>
              <span className="text-signal">
                venda {formatReais(unitPrice)}/{c.unit}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <div className="text-right">
            <div className="label-mono block text-[8px]">Qtd ({c.unit})</div>
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onQty(Math.max(1, qty - 1))}
                className="h-6 w-6 rounded border border-line/70 text-xs text-steel hover:border-signal hover:text-white"
                aria-label="Diminuir quantidade"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => onQty(Math.max(1, Number(e.target.value) || 1))}
                aria-label={`Quantidade para ${c.description}`}
                className="field w-14 py-1 text-center font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => onQty(qty + 1)}
                className="h-6 w-6 rounded border border-line/70 text-xs text-steel hover:border-signal hover:text-white"
                aria-label="Aumentar quantidade"
              >
                +
              </button>
            </div>
            <div className="mt-1 font-mono text-[11px] font-bold text-white">
              {formatReais(total)}
            </div>
          </div>

          <button
            type="button"
            onClick={onAdd}
            aria-label={`${actionLabel} ${c.description}`}
            className="btn btn-primary px-3 py-2 text-xs"
          >
            {actionLabel === "Substituir" ? (
              <ArrowLeftRight className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {actionLabel}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-2 border-t border-line/50 bg-abyss2/60 p-3 text-[11px] sm:grid-cols-2">
          <div>
            <div className="label-mono text-[8px]">Especificação técnica</div>
            <p className="mt-1 leading-relaxed text-silver/85">
              {c.spec || "Sem especificação técnica cadastrada."}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-steel">Segmento</span>
              <span className="text-right text-silver">{c.segment || "Geral"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Tipo</span>
              <span className="text-right text-silver">{c.kind}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Unidade</span>
              <span className="text-right font-mono text-silver">{c.unit}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Garantia</span>
              <span className="text-right text-silver">{c.warranty || "—"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Prazo de entrega</span>
              <span className="text-right text-silver">{c.leadTime || "—"}</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-line/40 pt-1.5">
              <span className="text-steel">Custo base</span>
              <span className="text-right font-mono text-steel">{formatReais(baseCost)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Markup / BDI</span>
              <span className="text-right font-mono text-signal">
                {markupPct}% / {bdiPct}%
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-steel">Preço de venda</span>
              <span className="text-right font-mono font-bold text-white">
                {formatReais(unitPrice)}/{c.unit}
              </span>
            </div>
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={onAdd}
              className="btn w-full py-1.5 text-xs text-signal"
            >
              <Check className="h-3.5 w-3.5" />
              {actionLabel === "Substituir" ? "Substituir por" : "Adicionar"} {qty} {c.unit} · {formatReais(total)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
