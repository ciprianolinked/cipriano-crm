"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import { completeFollowUp } from "@/lib/actions";

export function FollowUpItem({
  id,
  proposalId,
  clientName,
  number,
  title,
  overdue,
}: {
  id: string;
  proposalId: string;
  clientName: string;
  number: string;
  title: string;
  overdue: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div
      className={`rounded-lg border p-2.5 ${
        overdue ? "border-alarm/50 bg-alarm/5" : "border-line/60 bg-navy/20"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          className="truncate text-[12px] font-medium text-white hover:text-signal"
          href={`/propostas/${proposalId}`}
        >
          {clientName}
        </Link>
        <span
          className={`font-mono text-[9px] uppercase tracking-[0.12em] ${
            overdue ? "text-alarm" : "text-signal"
          }`}
        >
          {overdue ? "atrasado" : "agendado"}
        </span>
      </div>
      <div className="font-mono text-[9px] tracking-[0.12em] text-steel">{number}</div>
      <p className="mt-1 text-[11px] leading-snug text-silver">{title}</p>
      <div className="mt-1.5 flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await completeFollowUp(id);
              router.refresh();
            })
          }
          className="rounded border border-signal/40 bg-signal/10 px-2 py-0.5 text-[10px] text-signal transition hover:bg-signal/20 disabled:opacity-50"
        >
          concluir
        </button>
        <Link
          className="rounded border border-line/60 px-2 py-0.5 text-[10px] text-steel transition hover:text-silver"
          href={`/propostas/${proposalId}`}
        >
          abrir
        </Link>
      </div>
    </div>
  );
}
