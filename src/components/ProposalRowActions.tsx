"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { archiveProposal, duplicateProposal } from "@/lib/actions";

export function ProposalRowActions({ id, archived }: { id: string; archived: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        title="Duplicar e editar"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await duplicateProposal(id);
            if (res.ok && "id" in res && res.id) {
              router.push(`/propostas/${res.id}`);
            } else {
              router.refresh();
            }
          })
        }
        className="rounded border border-line/70 px-2 py-1 text-[10px] text-steel transition hover:border-signal/50 hover:text-signal disabled:opacity-50"
      >
        duplicar
      </button>
      <button
        type="button"
        title={archived ? "Reativar" : "Arquivar"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            await archiveProposal(id, !archived);
            router.refresh();
          })
        }
        className="rounded border border-line/70 px-2 py-1 text-[10px] text-steel transition hover:border-alarm/60 hover:text-alarm disabled:opacity-50"
      >
        {archived ? "reativar" : "arquivar"}
      </button>
    </div>
  );
}
