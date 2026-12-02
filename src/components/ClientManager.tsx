"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveClient } from "@/lib/actions";

const EMPTY = {
  id: "",
  name: "",
  legalName: "",
  cnpj: "",
  contactName: "",
  phone: "",
  email: "",
  city: "",
  state: "",
  address: "",
  notes: "",
};

export function ClientManager({ clients }: { clients: Record<string, string>[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Record<string, string> | null>(null);

  const submit = (formData: FormData) => {
    start(async () => {
      await saveClient(formData);
      setEditing(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {clients.map((c) => (
          <article key={c.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-[13.5px] font-semibold leading-snug text-white">
                {c.name}
              </h3>
              <span className="chip shrink-0">{c.propCount} prop.</span>
            </div>

            {c.legalName && c.legalName !== c.name && (
              <p className="mt-1 text-[10.5px] leading-snug text-steel">{c.legalName}</p>
            )}

            <dl className="mt-2.5 space-y-1 text-[11px]">
              {c.cnpj && (
                <div className="flex gap-2">
                  <dt className="w-14 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                    CNPJ
                  </dt>
                  <dd className="font-mono text-silver">{c.cnpj}</dd>
                </div>
              )}
              {c.contactName && (
                <div className="flex gap-2">
                  <dt className="w-14 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                    Contato
                  </dt>
                  <dd className="text-silver">{c.contactName}</dd>
                </div>
              )}
              {c.phone && (
                <div className="flex gap-2">
                  <dt className="w-14 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                    Fone
                  </dt>
                  <dd className="font-mono text-silver">{c.phone}</dd>
                </div>
              )}
              {c.email && (
                <div className="flex gap-2">
                  <dt className="w-14 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                    E-mail
                  </dt>
                  <dd className="truncate text-silver">{c.email}</dd>
                </div>
              )}
              {c.city && (
                <div className="flex gap-2">
                  <dt className="w-14 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                    Cidade
                  </dt>
                  <dd className="text-silver">
                    {c.city}
                    {c.state ? ` / ${c.state}` : ""}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-3 flex items-center justify-between border-t border-line/50 pt-2.5">
              <span
                className="chip"
                style={{
                  borderColor: c.stage === "ganho" ? "#35E39A66" : "#FFB02066",
                  color: c.stage === "ganho" ? "#35E39A" : "#FFB020",
                }}
              >
                {c.stageLabel}
              </span>
              <span className="font-display text-[13px] font-semibold text-white">
                {c.totalValue}
              </span>
            </div>

            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn flex-1 py-1 text-[10.5px]"
                onClick={() => setEditing({ ...EMPTY, ...c })}
              >
                Editar
              </button>
            </div>
          </article>
        ))}

        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY })}
          className="card flex min-h-[180px] flex-col items-center justify-center gap-2 border-dashed p-4 text-center transition hover:border-signal/50"
        >
          <span className="font-display text-[26px] leading-none text-signal">＋</span>
          <span className="text-[12px] text-silver">Cadastrar cliente</span>
          <span className="text-[10.5px] text-steel">Razão social, CNPJ e contato do decisor</span>
        </button>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
          <form
            action={submit}
            className="card w-full max-w-2xl space-y-3 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="label-mono text-signal">Base comercial</div>
                <h2 className="font-display text-[15px] font-semibold text-white">
                  {editing.id ? "Editar cliente" : "Novo cliente"}
                </h2>
              </div>
              <button
                type="button"
                className="btn py-1 text-[11px]"
                onClick={() => setEditing(null)}
              >
                fechar
              </button>
            </div>

            {editing.id && <input type="hidden" name="id" value={editing.id} />}

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Nome / razão social *" name="name" value={editing.name} required />
              <Field label="Nome fantasia" name="legalName" value={editing.legalName} />
              <Field label="CNPJ" name="cnpj" value={editing.cnpj} placeholder="00.000.000/0001-00" />
              <Field label="Contato / cargo" name="contactName" value={editing.contactName} />
              <Field label="Telefone / WhatsApp" name="phone" value={editing.phone} />
              <Field label="E-mail" name="email" value={editing.email} type="email" />
              <Field label="Cidade" name="city" value={editing.city} />
              <Field label="UF" name="state" value={editing.state} />
              <div className="md:col-span-2">
                <Field label="Endereço" name="address" value={editing.address} />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[10.5px] text-steel">Observações</label>
                <textarea name="notes" rows={3} className="field" defaultValue={editing.notes} />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line/50 pt-3">
              <button type="button" className="btn" onClick={() => setEditing(null)}>
                cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Salvando…" : "Salvar cliente"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  name,
  value,
  type = "text",
  required,
  placeholder,
}: {
  label: string;
  name: string;
  value?: string | null;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10.5px] text-steel">{label}</label>
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="field"
        defaultValue={value ?? ""}
      />
    </div>
  );
}
