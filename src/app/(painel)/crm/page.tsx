import { KanbanBoard } from "@/components/KanbanBoard";
import { PageHeader } from "@/components/ui";
import { listProposals } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  const all = await listProposals({ includeArchived: true });

  const cards = all.map((p) => ({
    id: p.id,
    number: p.number,
    clientName: p.clientName,
    type: p.type,
    stage: p.stage,
    value: Number(p.value || 0),
    nextAction: p.nextAction,
    nextActionDue: p.nextActionDue ? p.nextActionDue.toISOString() : null,
    validUntil: p.validUntil,
    lastActivityAt: p.lastActivityAt ? p.lastActivityAt.toISOString() : null,
  }));

  return (
    <>
      <PageHeader
        chip="Funil comercial"
        title="CRM · Kanban de propostas"
        description="Arraste os cards entre as etapas. Ao mover para “Proposta enviada”, o follow-up D+2 é agendado automaticamente."
      />
      <KanbanBoard cards={cards} />
    </>
  );
}
