"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveServiceOrder } from "@/lib/actions";
import { brl } from "@/lib/domain";

export const OS_KINDS = [
  { id: "instalacao", label: "Instalação" },
  { id: "manutencao", label: "Manutenção" },
  { id: "corretiva", label: "Corretiva" },
  { id: "preventiva", label: "Preventiva" },
  { id: "diagnostico", label: "Diagnóstico" },
  { id: "configuracao", label: "Configuração" },
];

export const OS_STATUS: { id: string; label: string }[] = [
  { id: "aberta", label: "Aberta" },
  { id: "em_campo", label: "Em campo" },
  { id: "aguardando_orcamento", label: "Aguardando orçamento" },
  { id: "aguardando_aprovacao", label: "Aguardando aprovação" },
  { id: "concluida", label: "Concluída" },
  { id: "cancelada", label: "Cancelada" },
];

type Part = {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
};

export function ServiceOrderForm({
  os,
  clients,
  proposals,
}: {
  os?: {
    id: string;
    number: string;
    proposalId: string | null;
    clientId: string | null;
    clientName: string;
    contactName: string | null;
    phone: string | null;
    email: string | null;
    location: string | null;
    technician: string | null;
    kind: string;
    priority: string;
    status: string;
    scheduledAt: string | null;
    request: string | null;
    diagnosis: string | null;
    solution: string | null;
    laborValue: number;
    items: { id: string; description: string; quantity: number; unit: string; unitPrice: number; total: number }[];
    notes: string | null;
  };
  clients: {
    id: string;
    name: string;
    contactName: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    state: string | null;
  }[];
  proposals: { id: string; number: string; clientName: string; clientId: string; location: string | null }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [parts, setParts] = useState<Part[]>(
    os?.items.map((i) => ({ ...i })) ?? [],
  );
  const [selectedProposal, setSelectedProposal] = useState(os?.proposalId ?? "");
  const [selectedClient, setSelectedClient] = useState(os?.clientId ?? "");

  const partsTotal = parts.reduce((acc, p) => acc + Number(p.total || 0), 0);

  const addPart = () =>
    setParts((prev) => [
      ...prev,
      {
        id: `part-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        description: "",
        quantity: 1,
        unit: "UN",
        unitPrice: 0,
        total: 0,
      },
    ]);

  const updatePart = (id: string, patch: Partial<Part>) =>
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        next.total = Number(next.quantity || 0) * Number(next.unitPrice || 0);
        return next;
      }),
    );

  const client = clients.find((c) => c.id === selectedClient);

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        if (os?.id) fd.set("id", os.id);
        fd.set("parts", JSON.stringify(parts));
        start(async () => {
          await saveServiceOrder(fd);
          router.push("/os");
          router.refresh();
        });
      }}
    >
      <input type="hidden" name="clientName" value={client?.name ?? os?.clientName ?? ""} />

      {/* 1 · Origem */}
      <section className="card p-4">
        <div className="label-mono text-signal">1 · Origem</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          A OS nasce de uma proposta?
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
          Opcional. Ao vincular, cliente, local e itens da proposta vêm preenchidos como checklist
          de execução (sem cobrança duplicada — o orçamento da OS cobre apenas o que for novo).
        </p>
        <div className="mt-3">
          <label className="mb-1 block text-[10.5px] text-steel">Proposta de origem</label>
          <select
            name="proposalId"
            className="field"
            value={selectedProposal}
            onChange={(e) => {
              setSelectedProposal(e.target.value);
              const match = proposals.find((p) => p.id === e.target.value);
              if (match) {
                setSelectedClient(match.clientId);
              }
            }}
          >
            <option value="">Nenhuma — OS avulsa</option>
            {proposals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.number} — {p.clientName}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[10.5px] text-steel">
            O vínculo é gravado na OS. Na proposta você também vê “Orçamento de OS” quando ela for
            a origem do serviço.
          </p>
        </div>
      </section>

      {/* 2 · Cliente e local */}
      <section className="card p-4">
        <div className="label-mono text-signal">2 · Cliente e local</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Para quem é o atendimento?
        </h2>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Cliente cadastrado</label>
            <select
              name="clientId"
              className="field"
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
            >
              <option value="">Selecione…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Cliente *</label>
            <input
              name="clientNameFallback"
              className="field"
              required={!client}
              defaultValue={client?.name ?? os?.clientName ?? ""}
              placeholder="Nome do cliente"
              onChange={(e) => {
                const match = clients.find((c) => c.name === e.target.value);
                if (match) setSelectedClient(match.id);
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Contato</label>
            <input
              name="contactName"
              className="field"
              defaultValue={client?.contactName ?? os?.contactName ?? ""}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Telefone</label>
            <input name="phone" className="field" defaultValue={client?.phone ?? os?.phone ?? ""} />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">E-mail</label>
            <input name="email" type="email" className="field" defaultValue={client?.email ?? os?.email ?? ""} />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Local do atendimento</label>
            <input
              name="location"
              className="field"
              defaultValue={
                os?.location ??
                (client?.city ? `${client.city} / ${client.state ?? ""}` : "")
              }
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[10.5px] text-steel">Técnico responsável</label>
            <input
              name="technician"
              className="field"
              defaultValue={os?.technician ?? ""}
              placeholder="Nome do técnico que vai a campo"
            />
          </div>
        </div>
      </section>

      {/* 3 · Classificação */}
      <section className="card p-4">
        <div className="label-mono text-signal">3 · Classificação e agenda</div>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Tipo</label>
            <select name="kind" className="field" defaultValue={os?.kind ?? "instalacao"}>
              {OS_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Prioridade</label>
            <select name="priority" className="field" defaultValue={os?.priority ?? "normal"}>
              <option value="baixa">Baixa</option>
              <option value="normal">Normal</option>
              <option value="alta">Alta</option>
              <option value="critica">Crítica</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Status inicial</label>
            <select name="status" className="field" defaultValue={os?.status ?? "aberta"}>
              {OS_STATUS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Agendada para</label>
            <input
              name="scheduledAt"
              type="datetime-local"
              className="field"
              defaultValue={
                os?.scheduledAt
                  ? new Date(
                      new Date(os.scheduledAt).getTime() - new Date().getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
            />
          </div>
        </div>
      </section>

      {/* 4 · Serviço */}
      <section className="card p-4">
        <div className="label-mono text-signal">4 · Serviço</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          O que precisa ser feito?
        </h2>

        <div className="mt-3 space-y-3">
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Solicitação / defeito relatado *</label>
            <textarea
              name="request"
              rows={2}
              className="field"
              required
              defaultValue={os?.request ?? ""}
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Diagnóstico técnico</label>
              <textarea name="diagnosis" rows={2} className="field" defaultValue={os?.diagnosis ?? ""} />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Solução proposta</label>
              <textarea name="solution" rows={2} className="field" defaultValue={os?.solution ?? ""} />
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-line/60 bg-navy/20 p-3">
          <div className="flex items-center justify-between">
            <div className="label-mono">Peças e materiais</div>
            <span className="font-mono text-[11px] text-signal">{brl(partsTotal)}</span>
          </div>
          {parts.length === 0 && (
            <p className="mt-2 text-[11px] text-steel">
              Nenhuma peça. A OS pode ser só de mão de obra ou de diagnóstico.
            </p>
          )}
          <div className="mt-2 space-y-1.5">
            {parts.map((p) => (
              <div
                key={p.id}
                className="grid grid-cols-[minmax(0,1fr)_64px_96px_96px_28px] items-center gap-1.5 rounded-lg border border-line/50 bg-abyss/40 p-1.5"
              >
                <input
                  className="field py-1 text-[11px]"
                  placeholder="Descrição da peça"
                  value={p.description}
                  onChange={(e) => updatePart(p.id, { description: e.target.value })}
                />
                <input
                  type="number"
                  min={0}
                  className="field py-1 text-[11px]"
                  value={p.quantity}
                  onChange={(e) => updatePart(p.id, { quantity: Number(e.target.value) })}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="field py-1 text-[11px]"
                  value={p.unitPrice}
                  onChange={(e) => updatePart(p.id, { unitPrice: Number(e.target.value) })}
                />
                <span className="text-right font-mono text-[10.5px] text-silver">
                  {brl(p.total)}
                </span>
                <button
                  type="button"
                  onClick={() => setParts((prev) => prev.filter((x) => x.id !== p.id))}
                  className="text-[13px] text-steel transition hover:text-alarm"
                  aria-label="Remover peça"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn mt-2 py-1 text-[10.5px]" onClick={addPart}>
            ＋ adicionar peça
          </button>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Mão de obra (R$)</label>
            <input
              name="laborValue"
              type="number"
              min={0}
              step="0.01"
              className="field"
              defaultValue={os?.laborValue ?? 0}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Observações</label>
            <input name="notes" className="field" defaultValue={os?.notes ?? ""} />
          </div>
        </div>
      </section>

      <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/60 bg-abyss2/95 p-3 backdrop-blur">
        <div className="text-[11px] text-steel">
          Carteira da OS:{" "}
          <span className="font-display text-[14px] font-semibold text-signal">
            {brl(partsTotal + Number(os?.laborValue ?? 0))}
          </span>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={() => router.push("/os")}>
            cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Salvando…" : os?.id ? "Salvar alterações" : "Abrir OS"}
          </button>
        </div>
      </div>
    </form>
  );
}
