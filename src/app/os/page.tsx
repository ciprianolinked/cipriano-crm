"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Wrench, X, ArrowUpRight } from "lucide-react";
import {
  formatBRL,
  formatDateBR,
  getOsStatusMeta,
  getOsKindLabel,
  getOsPriorityMeta,
  OS_KINDS,
  OS_PRIORITIES,
} from "@/lib/format";

interface ServiceOrderRow {
  id: string;
  number: string;
  kind: string;
  status: string;
  priority: string;
  clientName: string;
  contact: string;
  site: string;
  description: string;
  technician: string;
  scheduledAt: string | null;
  laborCents: number;
  items: Array<{ qty: number; priceCents: number }>;
  originProposalNumber: string | null;
  budgetProposalId: string | null;
  budgetProposalNumber: string | null;
  budgetTotalCents: number;
}

interface ClientOpt {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
}

export default function OrdensServicoPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<ServiceOrderRow[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [statusTab, setStatusTab] = useState("todas");
  const [kindFilter, setKindFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  // New OS Form
  const [clientId, setClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [contact, setContact] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [site, setSite] = useState("");
  const [kind, setKind] = useState("corretiva");
  const [priority, setPriority] = useState("normal");
  const [technician, setTechnician] = useState("Gabriel Cipriano");
  const [description, setDescription] = useState("");
  const [laborReais, setLaborReais] = useState(300);
  const [creating, setCreating] = useState(false);

  async function loadAll() {
    const [osRes, cRes] = await Promise.all([
      fetch("/api/service-orders").then((r) => r.json()),
      fetch("/api/clients").then((r) => r.json()),
    ]);
    setOrders(osRes.serviceOrders ?? []);
    setClients(cRes.clients ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const openOrders = orders.filter(
    (o) => o.status !== "concluida" && o.status !== "cancelada"
  );
  const inFieldCount = orders.filter((o) => o.status === "execucao").length;
  const awaitingBudgetCount = orders.filter(
    (o) => o.status === "aguardando_orcamento"
  ).length;
  const openValueCents = openOrders.reduce(
    (sum, o) =>
      sum +
      o.laborCents +
      (o.items ?? []).reduce((s, i) => s + i.qty * i.priceCents, 0),
    0
  );
  const withBudget = orders.filter((o) => Boolean(o.budgetProposalId));
  const budgetTotal = withBudget.reduce((sum, o) => sum + (o.budgetTotalCents ?? 0), 0);

  const filtered = orders.filter((o) => {
    if (statusTab === "abertas" && (o.status === "concluida" || o.status === "cancelada"))
      return false;
    if (statusTab === "campo" && o.status !== "execucao") return false;
    if (statusTab === "orcamento" && !o.budgetProposalId && o.status !== "aguardando_orcamento")
      return false;
    if (statusTab === "concluidas" && o.status !== "concluida") return false;
    if (kindFilter !== "all" && o.kind !== kindFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        o.number.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleClientPick(id: string) {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) {
      setClientName(c.name);
      setContact(c.contactName ?? "");
      setPhone(c.phone ?? "");
      setEmail(c.email ?? "");
      setSite(
        [c.address, c.city && c.state ? `${c.city}/${c.state}` : ""]
          .filter(Boolean)
          .join(" — ")
      );
    }
  }

  async function handleCreateOs(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: clientId || null,
          clientName,
          contact,
          phone,
          email,
          site,
          kind,
          priority,
          technician,
          description,
          laborCents: Math.round(laborReais * 100),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setModalOpen(false);
        router.push(`/os/${d.serviceOrder.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel">
            <Link href="/" className="hover:text-signal">
              Painel
            </Link>{" "}
            / Ordens de serviço
          </div>
          <p className="label-mono mt-2 text-signal">Operação em campo</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Ordens de serviço</h1>
          <p className="mt-1 max-w-3xl text-sm text-steel">
            Controle a execução técnica do começo ao fim. Quando a OS exigir peças ou mão de obra
            extra, o orçamento é gerado automaticamente como proposta e fica vinculado à OS para
            correção.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Nova OS
        </button>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="label-mono">OS em aberto</div>
          <div className="mt-2 font-display text-2xl font-bold text-white">{openOrders.length}</div>
          <div className="mt-1 text-xs text-steel">{inFieldCount} em campo</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Aguardando orçamento</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber">
            {awaitingBudgetCount}
          </div>
          <div className="mt-1 text-xs text-steel">precisam de proposta</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Carteira em aberto</div>
          <div className="mt-2 font-display text-2xl font-bold text-signal">
            {formatBRL(openValueCents)}
          </div>
          <div className="mt-1 text-xs text-steel">peças + mão de obra</div>
        </div>
        <div className="card p-4">
          <div className="label-mono">Orçamentos vinculados</div>
          <div className="mt-2 font-display text-2xl font-bold text-armed">{withBudget.length}</div>
          <div className="mt-1 text-xs text-steel">{formatBRL(budgetTotal)} emitidos</div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
          {[
            { k: "abertas", l: "Abertas" },
            { k: "campo", l: "Em campo" },
            { k: "orcamento", l: "Com orçamento" },
            { k: "concluidas", l: "Concluídas" },
            { k: "todas", l: "Todas" },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setStatusTab(t.k)}
              className={`btn py-1.5 text-xs ${
                statusTab === t.k ? "border-signal/60 bg-signal/15 text-white" : ""
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="field w-40 text-xs"
          >
            <option value="all">Todos os tipos</option>
            {OS_KINDS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar OS ou cliente..."
              className="field pl-8 text-xs"
            />
          </div>
        </div>
      </div>

      {/* OS List */}
      <section className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card flex flex-col items-center justify-center p-10 text-center">
            <Wrench className="h-8 w-8 text-steel/60" />
            <h3 className="mt-3 font-display text-base font-semibold text-white">
              Nenhuma OS neste filtro.
            </h3>
            <p className="mt-1 text-xs text-steel">
              Abra uma nova ordem de serviço ou ajuste os filtros acima.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn btn-primary mt-4 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova OS
            </button>
          </div>
        ) : (
          filtered.map((o) => {
            const st = getOsStatusMeta(o.status);
            const pr = getOsPriorityMeta(o.priority);
            const partsCents = (o.items ?? []).reduce((s, i) => s + i.qty * i.priceCents, 0);
            const totalCents = o.laborCents + partsCents;
            return (
              <Link
                key={o.id}
                href={`/os/${o.id}`}
                className="card flex flex-col justify-between gap-4 p-4 transition hover:border-signal/50 md:flex-row md:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-signal">{o.number}</span>
                    <span className="chip">{getOsKindLabel(o.kind)}</span>
                    <span className={`chip border ${st.badge}`}>{st.label}</span>
                    <span className={`chip border ${pr.badge}`}>{pr.label}</span>
                    {o.originProposalNumber && (
                      <span className="chip border-line text-steel">
                        Origem {o.originProposalNumber}
                      </span>
                    )}
                    {o.budgetProposalNumber && (
                      <span className="chip border-armed/40 bg-armed/10 text-armed">
                        Orçamento {o.budgetProposalNumber}
                      </span>
                    )}
                  </div>
                  <div className="font-display text-base font-semibold text-white">
                    {o.clientName}
                  </div>
                  <p className="line-clamp-1 text-xs text-silver/80">{o.description}</p>
                </div>

                <div className="flex shrink-0 items-center gap-5">
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-white">
                      {formatBRL(totalCents)}
                    </div>
                    <div className="font-mono text-[10.5px] text-steel">
                      {o.technician} · {formatDateBR(o.scheduledAt)}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-steel" />
                </div>
              </Link>
            );
          })
        )}
      </section>

      {/* New OS Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateOs}
            className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="label-mono text-signal">Operação em campo</p>
                <h2 className="font-display text-lg font-bold text-white">
                  Abrir nova ordem de serviço
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label-mono mb-1 block">Cliente cadastrado</label>
                <select
                  value={clientId}
                  onChange={(e) => handleClientPick(e.target.value)}
                  className="field"
                >
                  <option value="">— Selecionar ou preencher manualmente —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-mono mb-1 block">Nome do cliente *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Contato local</label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Tipo</label>
                <select value={kind} onChange={(e) => setKind(e.target.value)} className="field">
                  {OS_KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-mono mb-1 block">Prioridade</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="field"
                >
                  {OS_PRIORITIES.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-mono mb-1 block">Técnico responsável</label>
                <input
                  type="text"
                  value={technician}
                  onChange={(e) => setTechnician(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Mão de obra estimada (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={laborReais}
                  onChange={(e) => setLaborReais(Number(e.target.value))}
                  className="field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-mono mb-1 block">Endereço / local do atendimento</label>
                <input
                  type="text"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  className="field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-mono mb-1 block">Descrição da ocorrência / solicitação</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="field"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setModalOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={creating} className="btn btn-primary">
                {creating ? "Abrindo OS..." : "Criar ordem de serviço"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
