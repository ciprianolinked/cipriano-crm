"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Plus, Check, Search, ArrowUpRight } from "lucide-react";
import {
  formatBRL,
  formatDateBR,
  PROPOSAL_STAGES,
  addDays,
  daysBetween,
} from "@/lib/format";

interface CrmProposal {
  id: string;
  number: string;
  type: string;
  status: string;
  archived: boolean;
  clientName: string;
  totalCents: number;
  issuedAt: string;
  validityDays: number;
  nextActionAt: string | null;
  nextActionNote: string | null;
  updatedAt: string;
}

interface ActivityItem {
  id: string;
  proposalId: string | null;
  proposalNumber: string | null;
  clientName: string;
  title: string;
  dueAt: string;
  done: boolean;
}

export default function CrmKanbanPage() {
  const [proposals, setProposals] = useState<CrmProposal[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskProposalId, setNewTaskProposalId] = useState("");
  const [newTaskDue, setNewTaskDue] = useState(() => new Date().toISOString().slice(0, 10));

  async function loadAll() {
    const [pRes, aRes] = await Promise.all([
      fetch("/api/proposals").then((r) => r.json()),
      fetch("/api/activities").then((r) => r.json()),
    ]);
    setProposals(pRes.proposals ?? []);
    setActivities(aRes.activities ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const now = new Date();
  const filtered = proposals.filter((p) => {
    if (!includeArchived && p.archived) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        p.number.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openPipelineCents = filtered
    .filter((p) => p.status !== "ganho" && p.status !== "perdido")
    .reduce((acc, p) => acc + p.totalCents, 0);

  async function moveProposal(proposalId: string, newStatus: string) {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target || target.status === newStatus) return;

    setProposals((prev) =>
      prev.map((p) => (p.id === proposalId ? { ...p, status: newStatus } : p))
    );

    const res = await fetch(`/api/proposals/${proposalId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      await loadAll();
    }
  }

  async function toggleActivity(act: ActivityItem) {
    await fetch("/api/activities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: act.id, done: !act.done }),
    });
    await loadAll();
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const prop = proposals.find((p) => p.id === newTaskProposalId);
    await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposalId: prop?.id ?? null,
        proposalNumber: prop?.number ?? null,
        clientName: prop?.clientName ?? "Follow-up geral",
        title: newTaskTitle,
        dueAt: new Date(newTaskDue + "T14:00:00").toISOString(),
      }),
    });
    setNewTaskTitle("");
    await loadAll();
  }

  const openActivities = activities.filter((a) => !a.done);

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="label-mono text-signal">CRM · Kanban</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Funil comercial e follow-ups
          </h1>
          <p className="mt-1 text-sm text-steel">
            Arraste os cards entre colunas para atualizar a etapa. Mover para “Proposta enviada”
            agenda follow-up D+2 automaticamente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar cliente ou número..."
              className="field pl-8 text-xs"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-silver">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="accent-signal"
            />
            incluir arquivadas
          </label>

          <div className="card px-3.5 py-2">
            <div className="label-mono text-[8.5px]">Pipeline filtrado</div>
            <div className="font-mono text-sm font-bold text-signal">
              {formatBRL(openPipelineCents)}
            </div>
          </div>
        </div>
      </div>

      {/* 5-Column Drag-and-Drop Kanban */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
        {PROPOSAL_STAGES.map((stage) => {
          const stageCards = filtered.filter((p) => p.status === stage.key);
          const stageSum = stageCards.reduce((sum, p) => sum + p.totalCents, 0);
          const isOver = dragOverStage === stage.key;

          return (
            <div
              key={stage.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStage(stage.key);
              }}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverStage(null);
                const id = e.dataTransfer.getData("text/plain") || draggedId;
                if (id) moveProposal(id, stage.key);
                setDraggedId(null);
              }}
              className={`flex min-h-[360px] flex-col rounded-2xl border p-3 transition ${
                isOver
                  ? "border-signal/70 bg-signal/[0.06]"
                  : "border-line/70 bg-abyss2/60"
              }`}
            >
              <div className="border-b border-line/50 pb-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{stage.label}</span>
                  <span className={`chip border ${stage.badge}`}>{stageCards.length}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-steel">{formatBRL(stageSum)}</div>
              </div>

              <div className="mt-3 flex-1 space-y-2.5">
                {stageCards.length === 0 ? (
                  <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-line/60 text-[11px] text-steel">
                    arraste um card para cá
                  </div>
                ) : (
                  stageCards.map((card) => {
                    const isOpen = card.status !== "ganho" && card.status !== "perdido";
                    const actionOverdue =
                      isOpen && card.nextActionAt && new Date(card.nextActionAt) < now;
                    const validityExpired =
                      isOpen &&
                      addDays(new Date(card.issuedAt), card.validityDays || 15) < now;
                    const idleDays = daysBetween(new Date(card.updatedAt), now);

                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(card.id);
                          e.dataTransfer.setData("text/plain", card.id);
                        }}
                        className="card cursor-grab space-y-2 p-3 transition hover:border-signal/50 active:cursor-grabbing"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[10.5px] font-semibold text-signal">
                            {card.number}
                          </span>
                          <span className="font-mono text-[9.5px] uppercase text-steel">
                            {card.type}
                          </span>
                        </div>

                        <Link
                          href={`/propostas/${card.id}`}
                          className="block text-xs font-semibold leading-snug text-white hover:text-signal hover:underline"
                        >
                          {card.clientName}
                        </Link>

                        <div className="font-mono text-sm font-bold text-white">
                          {formatBRL(card.totalCents)}
                        </div>

                        {card.nextActionNote && isOpen && (
                          <div className="rounded-lg border border-line/60 bg-abyss2/80 p-2 text-[11px] text-silver/85">
                            <div className="flex items-start gap-1.5">
                              <Clock className="mt-0.5 h-3 w-3 shrink-0 text-amber" />
                              <span>{card.nextActionNote}</span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1">
                          {actionOverdue && (
                            <span className="chip border-alarm/40 bg-alarm/15 text-alarm">
                              atrasado
                            </span>
                          )}
                          {validityExpired && (
                            <span className="chip border-amber/40 bg-amber/15 text-amber">
                              validade vencida
                            </span>
                          )}
                          {isOpen && idleDays >= 5 && (
                            <span className="chip border-line bg-navy/80 text-steel">
                              {idleDays}d parado
                            </span>
                          )}
                        </div>

                        {card.nextActionAt && isOpen && (
                          <div className="font-mono text-[10px] text-steel">
                            ação {formatDateBR(card.nextActionAt)}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Follow-ups Agenda Manager */}
      <section className="card p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <p className="label-mono text-signal">Agenda de follow-ups</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Lembretes comerciais ({openActivities.length} abertos)
            </h2>
          </div>

          <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-2">
            <select
              value={newTaskProposalId}
              onChange={(e) => setNewTaskProposalId(e.target.value)}
              className="field w-52 text-xs"
            >
              <option value="">Vincular proposta (opcional)</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} · {p.clientName}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Descreva o próximo passo..."
              className="field w-64 text-xs"
            />
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="field w-36 text-xs"
            />
            <button type="submit" className="btn btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" />
              Agendar
            </button>
          </form>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {activities.map((act) => (
            <div
              key={act.id}
              className={`rounded-xl border p-3.5 ${
                act.done
                  ? "border-line/40 bg-abyss2/40 opacity-60"
                  : "border-line/70 bg-navy/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">
                  {act.clientName}
                </span>
                <span className="font-mono text-[10px] text-steel">
                  {formatDateBR(act.dueAt)}
                </span>
              </div>
              {act.proposalNumber && (
                <div className="mt-0.5 font-mono text-[10.5px] text-signal">
                  {act.proposalNumber}
                </div>
              )}
              <p className="mt-1.5 text-xs text-silver/85">{act.title}</p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleActivity(act)}
                  className="btn px-2.5 py-1 text-[11px]"
                >
                  <Check className="h-3 w-3 text-armed" />
                  {act.done ? "reabrir" : "concluir"}
                </button>
                {act.proposalId && (
                  <Link
                    href={`/propostas/${act.proposalId}`}
                    className="btn px-2.5 py-1 text-[11px]"
                  >
                    proposta
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
