"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { updateProposalStage } from "@/lib/actions";
import { brl, shortDate, STAGES } from "@/lib/domain";

export type KanbanCard = {
  id: string;
  number: string;
  clientName: string;
  type: string;
  stage: string;
  value: number;
  nextAction: string | null;
  nextActionDue: string | null;
  validUntil: string;
  lastActivityAt: string | null;
};

export function KanbanBoard({ cards }: { cards: KanbanCard[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);

  const now = new Date();

  const visible = useMemo(
    () => (includeArchived ? cards : cards.filter((c) => c.stage !== "perdido" || true)),
    [cards, includeArchived],
  );

  const totalValue = visible
    .filter((c) => c.stage !== "ganho" && c.stage !== "perdido")
    .reduce((acc, c) => acc + Number(c.value || 0), 0);

  const move = (id: string, stage: string) => {
    setDragId(null);
    setOverStage(null);
    const card = cards.find((c) => c.id === id);
    if (!card || card.stage === stage) return;
    start(async () => {
      await updateProposalStage(id, stage);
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
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          incluir arquivadas
        </label>
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-steel">
          Pipeline filtrado{" "}
          <span className="text-signal">{brl(totalValue)}</span>
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {STAGES.map((stage) => {
          const column = visible.filter((c) => c.stage === stage.id);
          const sum = column.reduce((acc, c) => acc + Number(c.value || 0), 0);
          return (
            <div
              key={stage.id}
              onDragOver={(e) => {
                e.preventDefault();
                setOverStage(stage.id);
              }}
              onDragLeave={() => setOverStage((s) => (s === stage.id ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain") || dragId;
                if (id) move(id, stage.id);
              }}
              className={`flex min-h-[320px] flex-col rounded-xl border p-2.5 transition ${
                overStage === stage.id
                  ? "border-signal/60 bg-signal/5"
                  : "border-line/60 bg-abyss2/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="truncate text-[11.5px] font-medium" style={{ color: stage.color }}>
                  {stage.label}
                </span>
                <span className="font-mono text-[10px] text-steel">{column.length}</span>
              </div>
              <div className="px-1 pb-2 font-mono text-[10px] text-steel">{brl(sum)}</div>

              <div className="flex-1 space-y-2">
                {column.map((card) => {
                  const expired = new Date(`${card.validUntil}T23:59:59`) < now;
                  const due = card.nextActionDue ? new Date(card.nextActionDue) : null;
                  const overdue = due ? due.getTime() < now.getTime() : false;
                  const stalledDays = card.lastActivityAt
                    ? Math.floor(
                        (now.getTime() - new Date(card.lastActivityAt).getTime()) / 86_400_000,
                      )
                    : 0;

                  return (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={(e) => {
                        setDragId(card.id);
                        e.dataTransfer.setData("text/plain", card.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverStage(null);
                      }}
                      className={`cursor-grab rounded-lg border border-line/70 bg-navy/60 p-2.5 transition active:cursor-grabbing ${
                        dragId === card.id ? "opacity-40" : "hover:border-signal/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          className="font-mono text-[10px] text-signal hover:underline"
                          href={`/propostas/${card.id}`}
                        >
                          {card.number}
                        </Link>
                        <span className="text-[9.5px] text-steel">
                          {card.type === "produtos_servicos" ? "itens" : card.type}
                        </span>
                      </div>
                      <Link
                        className="mt-1 block truncate text-[11.5px] font-medium text-silver hover:text-white"
                        href={`/propostas/${card.id}`}
                      >
                        {card.clientName}
                      </Link>
                      <div className="mt-1 font-display text-[13px] font-semibold text-white">
                        {brl(card.value)}
                      </div>

                      {card.nextAction && (
                        <div className="mt-2 flex gap-1.5">
                          <span className="text-[11px] text-amber">⏰</span>
                          <span className="text-[10.5px] leading-snug text-steel">
                            {card.nextAction}
                          </span>
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap gap-1">
                        {overdue && (
                          <span className="chip" style={{ borderColor: "#FF3B5C66", color: "#FF3B5C" }}>
                            atrasado
                          </span>
                        )}
                        {expired && card.stage !== "ganho" && (
                          <span className="chip" style={{ borderColor: "#FFB02066", color: "#FFB020" }}>
                            validade vencida
                          </span>
                        )}
                        {stalledDays >= 5 && card.stage !== "ganho" && card.stage !== "perdido" && (
                          <span className="chip" style={{ borderColor: "#2F80FF66", color: "#2F80FF" }}>
                            {stalledDays}d parado
                          </span>
                        )}
                      </div>

                      <div className="mt-2 border-t border-line/50 pt-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-steel">
                        {card.nextActionDue ? `ação ${shortDate(card.nextActionDue)}` : "sem ação"}
                      </div>
                    </div>
                  );
                })}

                {column.length === 0 && (
                  <div className="rounded-lg border border-dashed border-line/60 px-2 py-6 text-center text-[10.5px] text-steel">
                    arraste um card para cá
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {pending && (
        <div className="fixed bottom-4 right-4 rounded-lg border border-signal/50 bg-abyss2 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-signal">
          movendo…
        </div>
      )}
    </div>
  );
}
