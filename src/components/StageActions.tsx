"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { updateProposalStage } from "@/lib/actions";
import { STAGES } from "@/lib/domain";

export function StageActions({
  proposalId,
  stage,
  compact = false,
}: {
  proposalId: string;
  stage: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className={compact ? "flex flex-wrap gap-1" : "flex flex-wrap gap-1.5"}>
      {STAGES.map((s) => {
        const active = s.id === stage;
        return (
          <button
            key={s.id}
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await updateProposalStage(proposalId, s.id);
                router.refresh();
              })
            }
            className={`rounded border px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] transition disabled:opacity-50 ${
              active
                ? "border-transparent text-abyss"
                : "border-line/70 text-steel hover:text-silver"
            }`}
            style={active ? { background: s.color, color: "#04121f" } : undefined}
          >
            {s.short}
          </button>
        );
      })}
    </div>
  );
}
