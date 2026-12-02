"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveContract } from "@/lib/actions";

const CLAUSES = [
  {
    title: "Objeto",
    body: "Prestação de serviços de manutenção preventiva e corretiva dos sistemas eletrônicos de segurança instalados no local do contratante.",
  },
  {
    title: "Mensalidade e reajuste",
    body: "A mensalidade será reajustada anualmente pelo índice pactuado, com aviso prévio de 30 dias ao contratante.",
  },
  {
    title: "SLA e atendimento",
    body: "Atendimento remoto em até 4 horas úteis e presencial em até 24 horas úteis após a abertura do chamado.",
  },
  {
    title: "Exclusões",
    body: "Ficam excluídas substituições de equipamentos danificados por mau uso, intempéries ou falta de energia, orçadas em separado.",
  },
  {
    title: "Vigência",
    body: "Vigência de 12 meses, renovada automaticamente por iguais períodos salvo manifestação contrária com 30 dias de antecedência.",
  },
];

export function ContractForm({
  contract,
  clients,
  proposals,
}: {
  contract?: {
    id: string;
    title: string;
    kind: string;
    clientId: string | null;
    proposalId: string | null;
    object: string | null;
    monthlyValue: number;
    indexCode: string;
    startDate: string | null;
    nextAdjustment: string | null;
    status: string;
    notes: string | null;
  };
  clients: { id: string; name: string }[];
  proposals: { id: string; number: string; clientName: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [clauses, setClauses] = useState(CLAUSES);

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        if (contract?.id) fd.set("id", contract.id);
        start(async () => {
          await saveContract(fd);
          router.push("/manutencao");
          router.refresh();
        });
      }}
    >
      <section className="card p-4">
        <div className="label-mono text-signal">Minuta</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Identificação do contrato
        </h2>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[10.5px] text-steel">Título *</label>
            <input
              name="title"
              className="field"
              required
              defaultValue={
                contract?.title ?? "Manutenção mensal — cliente · CTS-0000 / R01"
              }
            />
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Tipo</label>
            <select name="kind" className="field" defaultValue={contract?.kind ?? "manutencao"}>
              <option value="manutencao">Manutenção</option>
              <option value="fornecimento">Fornecimento</option>
              <option value="servicos">Serviços</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Situação</label>
            <select name="status" className="field" defaultValue={contract?.status ?? "rascunho"}>
              <option value="rascunho">rascunho</option>
              <option value="ativo">ativo</option>
              <option value="encerrado">encerrado</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Cliente</label>
            <select name="clientId" className="field" defaultValue={contract?.clientId ?? ""}>
              <option value="">Selecione…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Proposta de origem</label>
            <select name="proposalId" className="field" defaultValue={contract?.proposalId ?? ""}>
              <option value="">Nenhuma</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} — {p.clientName}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[10.5px] text-steel">Objeto</label>
            <textarea
              name="object"
              rows={2}
              className="field"
              defaultValue={contract?.object ?? ""}
              placeholder="O que o contrato prevê…"
            />
          </div>
        </div>
      </section>

      <section className="card p-4">
        <div className="label-mono">Valores</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Mensalidade e reajuste
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Mensalidade (R$)</label>
            <input
              name="monthlyValue"
              type="number"
              min={0}
              step="0.01"
              className="field"
              defaultValue={contract?.monthlyValue ?? 0}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Índice</label>
            <select name="indexCode" className="field" defaultValue={contract?.indexCode ?? "IPCA"}>
              <option value="IPCA">IPCA</option>
              <option value="IPC">IPC</option>
              <option value="IGP-M">IGP-M</option>
              <option value="IGP-DI">IGP-DI</option>
              <option value="IPCA-15">IPCA-15</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Início</label>
            <input
              name="startDate"
              type="date"
              className="field"
              defaultValue={contract?.startDate ?? ""}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-steel">Próximo reajuste</label>
            <input
              name="nextAdjustment"
              type="date"
              className="field"
              defaultValue={contract?.nextAdjustment ?? ""}
            />
          </div>
        </div>
      </section>

      <section className="card p-4">
        <div className="label-mono text-signal">Biblioteca de cláusulas</div>
        <h2 className="font-display text-[15px] font-semibold text-white">
          Cláusulas da minuta
        </h2>
        <div className="mt-3 space-y-2">
          {clauses.map((c, index) => (
            <div key={c.title} className="rounded-lg border border-line/60 bg-navy/20 p-2.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] text-signal">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <input
                  className="field py-1 font-display text-[12px] font-semibold text-white"
                  value={c.title}
                  onChange={(e) =>
                    setClauses((prev) =>
                      prev.map((x, i) => (i === index ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
              </div>
              <textarea
                rows={3}
                className="field mt-1.5 text-[11.5px] leading-relaxed"
                value={c.body}
                onChange={(e) =>
                  setClauses((prev) =>
                    prev.map((x, i) => (i === index ? { ...x, body: e.target.value } : x)),
                  )
                }
              />
            </div>
          ))}
        </div>
        <input type="hidden" name="document" value={JSON.stringify(clauses)} />
      </section>

      <section className="card p-4">
        <label className="mb-1 block text-[10.5px] text-steel">Observações</label>
        <textarea name="notes" rows={2} className="field" defaultValue={contract?.notes ?? ""} />
      </section>

      <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/60 bg-abyss2/95 p-3 backdrop-blur">
        <p className="text-[11px] text-steel">
          Nada é ativado ou enviado automaticamente — a minuta fica em rascunho até você assinar.
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={() => router.push("/manutencao")}>
            cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Salvando…" : "Salvar contrato"}
          </button>
        </div>
      </div>
    </form>
  );
}
