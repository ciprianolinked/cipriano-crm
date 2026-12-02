import Link from "next/link";
import { notFound } from "next/navigation";
import { OsActions } from "@/components/OsActions";
import { DeleteOsButton } from "@/components/DeleteButton";
import { getServiceOrder, listClients, listProposals } from "@/lib/data";
import { brl, shortDateTime } from "@/lib/domain";
import { isUuid } from "@/lib/uuid";
import { ServiceOrderForm } from "@/components/ServiceOrderForm";

export const dynamic = "force-dynamic";

export default async function OsDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [os, clients, proposals] = await Promise.all([
    getServiceOrder(id),
    listClients(),
    listProposals(),
  ]);
  if (!os) notFound();

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line/50 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
            <Link href="/os" className="hover:underline">
              ordens de serviço
            </Link>
            <span className="text-steel">/</span>
            <span>{os.number}</span>
          </div>
          <h1 className="mt-2 truncate font-display text-[clamp(1.4rem,2.4vw,1.9rem)] font-semibold leading-tight text-white">
            {os.clientName}
          </h1>
          <p className="mt-1 text-[12.5px] text-steel">
            {os.kind} · {os.status.replace("_", " ")} ·{" "}
            {os.scheduledAt ? `agendada ${shortDateTime(os.scheduledAt)}` : "sem agendamento"}
            {os.location ? ` · ${os.location}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DeleteOsButton id={os.id} />
        </div>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="card p-3">
          <div className="label-mono">Peças e materiais</div>
          <div className="mt-1 font-display text-[18px] font-semibold text-white">
            {brl(os.partsValue)}
          </div>
          <div className="text-[10.5px] text-steel">{os.items.length} itens</div>
        </div>
        <div className="card p-3">
          <div className="label-mono">Mão de obra</div>
          <div className="mt-1 font-display text-[18px] font-semibold text-white">
            {brl(os.laborValue)}
          </div>
          <div className="text-[10.5px] text-steel">{os.technician ?? "técnico não definido"}</div>
        </div>
        <div className="card p-3">
          <div className="label-mono">Carteira da OS</div>
          <div className="mt-1 font-display text-[18px] font-semibold text-signal">
            {brl(Number(os.partsValue) + Number(os.laborValue))}
          </div>
          <div className="text-[10.5px] text-steel">peças + mão de obra</div>
        </div>
        <div className="card p-3">
          <div className="label-mono">Orçamento vinculado</div>
          <div className="mt-1 font-display text-[18px] font-semibold text-white">
            {os.budgetProposalId ? "sim" : "—"}
          </div>
          <div className="text-[10.5px] text-steel">
            {os.proposalId ? "nasce de proposta" : "OS avulsa"}
          </div>
        </div>
      </section>

      <div className="mt-4">
        <OsActions id={os.id} status={os.status} budgetProposalId={os.budgetProposalId} />
      </div>

      <div className="mt-4">
        <ServiceOrderForm
          os={{
            id: os.id,
            number: os.number,
            proposalId: os.proposalId,
            clientId: os.clientId,
            clientName: os.clientName,
            contactName: os.contactName,
            phone: os.phone,
            email: os.email,
            location: os.location,
            technician: os.technician,
            kind: os.kind,
            priority: os.priority,
            status: os.status,
            scheduledAt: os.scheduledAt ? os.scheduledAt.toISOString() : null,
            request: os.request,
            diagnosis: os.diagnosis,
            solution: os.solution,
            laborValue: Number(os.laborValue),
            items: os.items,
            notes: os.notes,
          }}
          clients={clients.map((c) => ({
            id: c.id,
            name: c.name,
            contactName: c.contactName,
            phone: c.phone,
            email: c.email,
            city: c.city,
            state: c.state,
          }))}
          proposals={proposals.map((p) => ({
            id: p.id,
            number: p.number,
            clientName: p.clientName,
            clientId: p.clientId,
            location: p.location,
          }))}
        />
      </div>
    </>
  );
}
