"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  createFollowUp,
  deleteFollowUp,
  duplicateProposal,
  saveProposalBlocks,
  saveProposalItems,
  saveProposalMeta,
} from "@/lib/actions";
import { brl } from "@/lib/domain";

/* ------------------------------ follow-ups ------------------------------ */

export function FollowUpPanel({
  proposalId,
  followUps,
}: {
  proposalId: string;
  followUps: { id: string; title: string; dueAt: string; doneAt: string | null }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  const open = followUps.filter((f) => !f.doneAt);
  const done = followUps.filter((f) => f.doneAt);

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="label-mono text-signal">Follow-ups</div>
          <h2 className="font-display text-[15px] font-semibold text-white">Agenda desta proposta</h2>
        </div>
        <span className="chip">{open.length} abertos</span>
      </div>

      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          start(async () => {
            await createFollowUp(proposalId, title.trim(), due);
            setTitle("");
            setDue("");
            router.refresh();
          });
        }}
      >
        <input
          className="field"
          placeholder="Próxima ação (ex.: D+2 confirmar recebimento)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex gap-2">
          <input
            type="datetime-local"
            className="field"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <button type="submit" className="btn btn-primary shrink-0" disabled={pending}>
            agendar
          </button>
        </div>
      </form>

      <div className="mt-3 space-y-1.5">
        {open.map((f) => (
          <div
            key={f.id}
            className="rounded-lg border border-line/60 bg-navy/25 p-2"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] leading-snug text-silver">{f.title}</p>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await deleteFollowUp(f.id);
                    router.refresh();
                  })
                }
                className="text-[10px] text-steel transition hover:text-alarm"
              >
                excluir
              </button>
            </div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-steel">
              {new Date(f.dueAt).toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
        ))}
        {open.length === 0 && (
          <p className="text-[11px] text-steel">Nenhum follow-up em aberto.</p>
        )}
      </div>

      {done.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
            {done.length} concluídos
          </summary>
          <ul className="mt-1.5 space-y-1">
            {done.map((f) => (
              <li key={f.id} className="text-[10.5px] text-steel line-through">
                {f.title}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/* --------------------------- metadados / CRM --------------------------- */

export function MetaForm({
  proposalId,
  nextAction,
  nextActionDue,
  priority,
  location,
  tags,
  briefing,
}: {
  proposalId: string;
  nextAction: string | null;
  nextActionDue: string | null;
  priority: string;
  location: string | null;
  tags: string[];
  briefing: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const action = (formData: FormData) => {
    start(async () => {
      await saveProposalMeta(proposalId, formData);
      router.refresh();
    });
  };

  return (
    <form action={action} className="card space-y-3 p-4">
      <div>
        <div className="label-mono">Controle comercial</div>
        <h2 className="font-display text-[15px] font-semibold text-white">Próxima ação</h2>
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] text-steel">Ação</label>
        <textarea
          name="nextAction"
          rows={2}
          className="field"
          defaultValue={nextAction ?? ""}
          placeholder="Ex.: Follow-up D+2: confirmar recebimento e identificar o decisor."
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[10.5px] text-steel">Quando</label>
          <input
            type="datetime-local"
            name="nextActionDue"
            className="field"
            defaultValue={
              nextActionDue
                ? new Date(new Date(nextActionDue).getTime() - new Date().getTimezoneOffset() * 60000)
                    .toISOString()
                    .slice(0, 16)
                : ""
            }
          />
        </div>
        <div>
          <label className="mb-1 block text-[10.5px] text-steel">Prioridade</label>
          <select name="priority" className="field" defaultValue={priority}>
            <option value="baixa">Baixa</option>
            <option value="normal">Normal</option>
            <option value="alta">Alta</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] text-steel">Local</label>
        <input name="location" className="field" defaultValue={location ?? ""} />
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] text-steel">Tags (separadas por vírgula)</label>
        <input name="tags" className="field" defaultValue={tags.join(", ")} />
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] text-steel">Briefing</label>
        <textarea
          name="briefing"
          rows={4}
          className="field"
          defaultValue={briefing ?? ""}
          placeholder="Anotações do cliente, restrições de acesso, decisão…"
        />
      </div>

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        Salvar controle
      </button>
    </form>
  );
}

/* -------------------------------- blocos -------------------------------- */

export function BlocksEditor({
  proposalId,
  blocks,
}: {
  proposalId: string;
  blocks: { id: string; title: string; body: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState(blocks);
  const [open, setOpen] = useState(false);

  const changed = JSON.stringify(draft) !== JSON.stringify(blocks);

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="label-mono">Biblioteca de cláusulas</div>
          <h2 className="font-display text-[15px] font-semibold text-white">
            Editar blocos do documento
          </h2>
        </div>
        <button type="button" className="btn py-1 text-[11px]" onClick={() => setOpen((v) => !v)}>
          {open ? "fechar" : `${blocks.length} blocos`}
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-3">
          {draft.map((block, index) => (
            <div key={block.id} className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] text-signal">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <input
                  className="field py-1 font-display text-[12.5px] font-semibold text-white"
                  value={block.title}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev.map((b) =>
                        b.id === block.id ? { ...b, title: e.target.value } : b,
                      ),
                    )
                  }
                />
              </div>
              <textarea
                rows={4}
                className="field mt-1.5 text-[11.5px] leading-relaxed"
                value={block.body}
                onChange={(e) =>
                  setDraft((prev) =>
                    prev.map((b) =>
                      b.id === block.id ? { ...b, body: e.target.value } : b,
                    ),
                  )
                }
              />
            </div>
          ))}

          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={pending || !changed}
              onClick={() =>
                start(async () => {
                  await saveProposalBlocks(proposalId, draft);
                  router.refresh();
                })
              }
            >
              Salvar blocos
            </button>
            <button type="button" className="btn" onClick={() => setDraft(blocks)}>
              descartar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* --------------------------------- itens -------------------------------- */

type CatalogRow = {
  id: string;
  code: string;
  description: string;
  unit: string;
  salePrice: number;
};

type ItemRow = {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
  group?: string;
};

export function ItemsEditor({
  proposalId,
  items,
  catalog,
}: {
  proposalId: string;
  items: ItemRow[];
  catalog: CatalogRow[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<ItemRow[]>(items);
  const [search, setSearch] = useState("");

  const changed = JSON.stringify(draft) !== JSON.stringify(items);
  const filtered = catalog.filter((c) =>
    `${c.code} ${c.description}`.toLowerCase().includes(search.toLowerCase()),
  );

  const addFromCatalog = (row: CatalogRow) => {
    setDraft((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        description: row.description,
        unit: row.unit,
        quantity: 1,
        unitPrice: row.salePrice,
        total: row.salePrice,
        group: "Equipamentos",
      },
    ]);
  };

  const update = (id: string, patch: Partial<ItemRow>) => {
    setDraft((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ...patch };
        next.total = Number(next.quantity || 0) * Number(next.unitPrice || 0);
        return next;
      }),
    );
  };

  const sum = draft.reduce((acc, i) => acc + Number(i.total || 0), 0);

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="label-mono text-signal">Catálogo</div>
          <h2 className="font-display text-[15px] font-semibold text-white">Itens da proposta</h2>
        </div>
        <span className="font-mono text-[11px] text-steel">{brl(sum)}</span>
      </div>

      <input
        className="field mt-3"
        placeholder="Buscar no catálogo (código ou descrição)…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line/50 p-1.5">
        {filtered.slice(0, 40).map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => addFromCatalog(row)}
            className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] text-silver transition hover:bg-navy/60"
          >
            <span className="truncate">
              <span className="font-mono text-[9.5px] text-steel">{row.code}</span> {row.description}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-signal">
              {brl(row.salePrice)}
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="px-2 py-1 text-[10.5px] text-steel">Nenhum item encontrado.</p>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        {draft.map((item) => (
          <div
            key={item.id}
            className="grid grid-cols-[minmax(0,1fr)_64px_96px_96px_28px] items-center gap-1.5 rounded-lg border border-line/50 bg-navy/20 p-1.5"
          >
            <input
              className="field py-1 text-[11px]"
              value={item.description}
              onChange={(e) => update(item.id, { description: e.target.value })}
            />
            <input
              type="number"
              min={0}
              step="1"
              className="field py-1 text-[11px]"
              value={item.quantity}
              onChange={(e) => update(item.id, { quantity: Number(e.target.value) })}
            />
            <input
              type="number"
              min={0}
              step="0.01"
              className="field py-1 text-[11px]"
              value={item.unitPrice}
              onChange={(e) => update(item.id, { unitPrice: Number(e.target.value) })}
            />
            <span className="text-right font-mono text-[10.5px] text-silver">
              {brl(item.total)}
            </span>
            <button
              type="button"
              onClick={() => setDraft((prev) => prev.filter((i) => i.id !== item.id))}
              className="text-[13px] text-steel transition hover:text-alarm"
              aria-label="Remover item"
            >
              ×
            </button>
          </div>
        ))}
        {draft.length === 0 && (
          <p className="text-[11px] text-steel">Nenhum item incluído ainda.</p>
        )}
      </div>

      <button
        type="button"
        className="btn btn-primary mt-3 w-full"
        disabled={pending || !changed}
        onClick={() =>
          start(async () => {
            await saveProposalItems(
              proposalId,
              draft.map((i) => ({
                ...i,
                catalogId: null,
                spec: undefined,
              })),
            );
            router.refresh();
          })
        }
      >
        Salvar itens e recalcular
      </button>
    </section>
  );
}

/* ------------------------------- duplicar ------------------------------- */

export function DuplicateButton({ proposalId }: { proposalId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await duplicateProposal(proposalId);
          if (res.ok && "id" in res && res.id) router.push(`/propostas/${res.id}`);
        })
      }
    >
      Duplicar + editar
    </button>
  );
}

export function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      PDF A4 / imprimir
    </button>
  );
}
