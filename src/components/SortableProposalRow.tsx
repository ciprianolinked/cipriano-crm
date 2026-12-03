"use client";

import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Copy,
  GripVertical,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import type { ProposalItem } from "@/db/schema";
import { formatReais } from "@/lib/format";

interface SortableProposalRowProps {
  item: ProposalItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onQuantityChange: (quantity: number) => void;
  onPriceChange: (price: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onReplace: () => void;
  onToggleImage: () => void;
  onRemove: () => void;
}

export function SortableProposalRow({
  item,
  canMoveUp,
  canMoveDown,
  onQuantityChange,
  onPriceChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onReplace,
  onToggleImage,
  onRemove,
}: SortableProposalRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({ id: item.id });

  return (
    <tr
      ref={setNodeRef}
      data-testid="proposal-item-row"
      data-item-id={item.id}
      className={isOver && !isDragging ? "bg-cyan-50" : "bg-white"}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
        position: "relative",
        boxShadow: isOver && !isDragging ? "inset 0 2px 0 #00a8bb" : undefined,
      }}
    >
      <td className="px-2.5 py-2">
        <div className="flex items-start gap-2.5">
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Arrastar ${item.desc} para outra posição ou segmento`}
            title="Arraste para ordenar ou mover para outro segmento"
            className="no-print mt-2 shrink-0 touch-none cursor-grab rounded p-1 text-slate-400 transition hover:bg-cyan-50 hover:text-[#005e70] focus-visible:outline-2 focus-visible:outline-[#005e70] active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          {item.showImage !== false && item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt={item.desc}
              className="h-12 w-12 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
            />
          ) : (
            <div className="no-print flex h-12 w-12 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 text-slate-300">
              <ImageIcon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-slate-900">{item.desc}</div>
            {item.spec && (
              <div className="mt-0.5 text-[10px] leading-snug text-slate-600">{item.spec}</div>
            )}
          </div>
        </div>
      </td>
      <td className="px-2 py-2 text-center font-mono text-slate-700">{item.unit}</td>
      <td className="px-2 py-2 text-center font-mono">
        <input
          type="number"
          min={1}
          value={item.qty}
          onChange={(event) => onQuantityChange(Math.max(1, Number(event.target.value)))}
          aria-label={`Quantidade de ${item.desc}`}
          className="no-print w-14 rounded border border-slate-200 px-1 py-0.5 text-center font-mono text-[11px] text-slate-900"
        />
        <span className="hidden print:inline">{item.qty}</span>
      </td>
      <td className="px-2.5 py-2 text-right font-mono">
        <input
          type="number"
          min={0}
          step="0.01"
          value={item.price}
          onChange={(event) => onPriceChange(Number(event.target.value))}
          aria-label={`Preço unitário de ${item.desc}`}
          className="no-print w-24 rounded border border-slate-200 px-1.5 py-0.5 text-right font-mono text-[11px] text-slate-900"
        />
        <span className="hidden print:inline">{formatReais(item.price)}</span>
      </td>
      <td className="px-2.5 py-2 text-right font-mono font-semibold text-slate-900">
        {formatReais(item.qty * item.price)}
      </td>
      <td className="no-print px-1 py-2 text-right">
        <div className="flex items-center justify-end gap-0.5">
          <button
            type="button"
            title="Mover item para cima"
            aria-label={`Mover ${item.desc} para cima`}
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Mover item para baixo"
            aria-label={`Mover ${item.desc} para baixo`}
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Duplicar item nesta proposta"
            aria-label={`Duplicar ${item.desc}`}
            onClick={onDuplicate}
            className="rounded p-1 text-slate-400 transition hover:bg-cyan-50 hover:text-[#005e70]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Substituir por outro item do catálogo"
            aria-label={`Substituir ${item.desc} por um produto do catálogo`}
            onClick={onReplace}
            className="rounded p-1 text-slate-400 transition hover:bg-cyan-50 hover:text-[#005e70]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={item.showImage !== false ? "Ocultar imagem no documento" : "Mostrar imagem no documento"}
            aria-label={`${item.showImage !== false ? "Ocultar" : "Mostrar"} imagem de ${item.desc}`}
            disabled={!item.imageUrl}
            onClick={onToggleImage}
            className={`rounded p-1 transition ${
              item.imageUrl && item.showImage !== false
                ? "text-[#005e70] hover:bg-[#005e70]/10"
                : "text-slate-400 hover:bg-slate-100"
            } disabled:opacity-30`}
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Remover este item da proposta"
            aria-label={`Remover ${item.desc}`}
            onClick={onRemove}
            className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
