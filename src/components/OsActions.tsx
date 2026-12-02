"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { generateBudgetFromOS, updateServiceOrderStatus } from "@/lib/actions";

const FLOW = [
  { id: "aberta", label: "Abrir" },
  { id: "em_campo", label: "Em campo" },
  { id: "aguardando_orcamento", label: "Aguardando orçamento" },
  { id: "aguardando_aprovacao", label: "Aguardando aprovação" },
  { id: "concluida", label: "Concluir" },
  { id: "cancelada", label: "Cancelar" },
];

export function OsActions({
  id,
  status,
  budgetProposalId,
}: {
  id: string;
  status: string;
  budgetProposalId: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="label-mono text-signal">Fluxo da OS</div>
          <h2 className="font-display text-[15px] font-semibold text-white">
            Avançar execução técnica
          </h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FLOW.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={pending || s.id === status}
              onClick={() =>
                start(async () => {
                  await updateServiceOrderStatus(id, s.id);
                  router.refresh();
                })
              }
              className={`rounded border px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] transition disabled:opacity-40 ${
                s.id === status
                  ? "border-signal/60 bg-signal/15 text-signal"
                  : "border-line/70 text-steel hover:text-silver"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/50 pt-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending || Boolean(budgetProposalId)}
          onClick={() =>
            start(async () => {
              await generateBudgetFromOS(id);
              router.refresh();
            })
          }
        >
          Gerar orçamento como proposta
        </button>
        {budgetProposalId && (
          <Link className="btn" href={`/propostas/${budgetProposalId}`}>
            Abrir orçamento vinculado →
          </Link>
        )}
        <p className="text-[10.5px] leading-relaxed text-steel">
          O orçamento cobre apenas o que for novo nesta OS — itens da proposta de origem não são
          cobrados em duplicidade.
        </p>
      </div>
    </section>
  );
}
