import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BlocksEditor,
  DuplicateButton,
  FollowUpPanel,
  ItemsEditor,
  MetaForm,
  PrintButton,
} from "@/components/ProposalPanels";
import { ProposalDocument } from "@/components/ProposalDocument";
import { StageActions } from "@/components/StageActions";
import { getProposal, getSettings, listCatalog, listFollowUps } from "@/lib/data";
import { brl, shortDate, typeLabel } from "@/lib/domain";
import { isUuid } from "@/lib/uuid";

export const dynamic = "force-dynamic";

export default async function PropostaDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [proposal, cfg, allFollowUps, catalog] = await Promise.all([
    getProposal(id),
    getSettings(),
    listFollowUps(),
    listCatalog({ includeInactive: true }),
  ]);

  if (!proposal) notFound();

  const followUps = allFollowUps
    .filter((f) => f.proposalId === proposal.id)
    .map((f) => ({
      id: f.id,
      title: f.title,
      dueAt: f.dueAt.toISOString(),
      doneAt: f.doneAt ? f.doneAt.toISOString() : null,
    }));

  const blocks = proposal.blocks.length
    ? proposal.blocks
    : [{ id: "objeto", title: "Objeto", body: "" }];

  return (
    <>
      <header className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-line/50 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
            <Link href="/propostas" className="hover:underline">
              propostas
            </Link>
            <span className="text-steel">/</span>
            <span>
              {proposal.number} · {proposal.revision}
            </span>
          </div>
          <h1 className="mt-2 truncate font-display text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-tight text-white">
            {proposal.clientName}
          </h1>
          <p className="mt-1 text-[12.5px] text-steel">
            {typeLabel(proposal.type)} · {brl(proposal.value)} · emitida em{" "}
            {shortDate(proposal.issueDate)} · válida até {shortDate(proposal.validUntil)}
            {proposal.location ? ` · ${proposal.location}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PrintButton />
          <DuplicateButton proposalId={proposal.id} />
        </div>
      </header>

      <div className="no-print mt-4 flex flex-wrap items-center gap-3">
        <span className="label-mono">Etapa do funil</span>
        <StageActions proposalId={proposal.id} stage={proposal.stage} />
        {proposal.stage === "perdido" && proposal.lostReason && (
          <span className="chip" style={{ borderColor: "#FF3B5C66", color: "#FF3B5C" }}>
            motivo: {proposal.lostReason}
          </span>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="print-root min-w-0 space-y-4">
          <ProposalDocument proposal={proposal} settings={cfg} blocks={blocks} />
        </div>

        <aside className="no-print space-y-3">
          <FollowUpPanel proposalId={proposal.id} followUps={followUps} />

          <MetaForm
            proposalId={proposal.id}
            nextAction={proposal.nextAction}
            nextActionDue={proposal.nextActionDue ? proposal.nextActionDue.toISOString() : null}
            priority={proposal.priority}
            location={proposal.location}
            tags={proposal.tags}
            briefing={proposal.briefing}
          />

          <ItemsEditor
            proposalId={proposal.id}
            items={proposal.items.map((i) => ({
              id: i.id,
              description: i.description,
              unit: i.unit,
              quantity: Number(i.quantity),
              unitPrice: Number(i.unitPrice),
              total: Number(i.total),
              group: i.group,
            }))}
            catalog={catalog.map((c) => ({
              id: c.id,
              code: c.code,
              description: c.description,
              unit: c.unit,
              salePrice: Number(c.salePrice),
            }))}
          />

          <BlocksEditor proposalId={proposal.id} blocks={blocks} />

          <section className="card p-4">
            <div className="label-mono">Condições calculadas</div>
            <h2 className="font-display text-[15px] font-semibold text-white">
              Custos indiretos & engenharia
            </h2>
            <dl className="mt-2 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <dt className="text-steel">Equipamentos</dt>
                <dd className="font-mono text-silver">{brl(proposal.equipmentTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Miscelâneas ({proposal.miscPercent}%)</dt>
                <dd className="font-mono text-silver">
                  {brl((Number(proposal.equipmentTotal) * Number(proposal.miscPercent)) / 100)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Infraestrutura ({proposal.infraPercent}%)</dt>
                <dd className="font-mono text-silver">
                  {brl((Number(proposal.equipmentTotal) * Number(proposal.infraPercent)) / 100)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Margem ({proposal.marginPercent}%)</dt>
                <dd className="font-mono text-silver">
                  {brl((Number(proposal.equipmentTotal) * Number(proposal.marginPercent)) / 100)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Mão de obra</dt>
                <dd className="font-mono text-silver">{brl(proposal.laborValue)}</dd>
              </div>
              <div className="flex justify-between border-t border-line/60 pt-1.5">
                <dt className="font-medium text-white">Total</dt>
                <dd className="font-display font-semibold text-signal">{brl(proposal.value)}</dd>
              </div>
            </dl>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
              <div>
                <div className="text-silver">Entrada</div>
                {proposal.paymentEntryPercent}%
              </div>
              <div>
                <div className="text-silver">Parcelas</div>
                {proposal.installments}×
              </div>
              <div>
                <div className="text-silver">Validade</div>
                {proposal.validityDays} dias
              </div>
            </div>
            {proposal.includeArt && (
              <div className="mt-3 chip" style={{ borderColor: "#35E39A66", color: "#35E39A" }}>
                ART / projeto executivo
              </div>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
