"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, Building2, Edit, Trash2, X, Sparkles } from "lucide-react";
import { formatBRL } from "@/lib/format";

interface ClientItem {
  id: string;
  name: string;
  company: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  document: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  segment: string | null;
  source: string | null;
  notes: string | null;
}

interface ProposalLite {
  id: string;
  clientId: string | null;
  clientName: string;
  status: string;
  totalCents: number;
}

const EMPTY_FORM = {
  name: "",
  company: "",
  contactName: "",
  email: "",
  phone: "",
  document: "",
  address: "",
  city: "",
  state: "SP",
  segment: "",
  source: "",
  notes: "",
};

export default function ClientesPage() {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [proposals, setProposals] = useState<ProposalLite[]>([]);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [cnpjMsg, setCnpjMsg] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    const [cRes, pRes] = await Promise.all([
      fetch("/api/clients").then((r) => r.json()),
      fetch("/api/proposals").then((r) => r.json()),
    ]);
    setClients(cRes.clients ?? []);
    setProposals(pRes.proposals ?? []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openNew() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setCnpjMsg("");
    setModalOpen(true);
  }

  function openEdit(c: ClientItem) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      company: c.company,
      contactName: c.contactName ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      document: c.document ?? "",
      address: c.address ?? "",
      city: c.city ?? "",
      state: c.state ?? "SP",
      segment: c.segment ?? "",
      source: c.source ?? "",
      notes: c.notes ?? "",
    });
    setCnpjMsg("");
    setModalOpen(true);
  }

  async function lookupCnpj() {
    if (!form.document.trim()) return;
    setCnpjLoading(true);
    setCnpjMsg("");
    try {
      const res = await fetch(`/api/cnpj?cnpj=${encodeURIComponent(form.document)}`);
      const d = await res.json();
      if (!res.ok) {
        setCnpjMsg(d.error || "Não foi possível consultar o CNPJ.");
        return;
      }
      setForm((prev) => ({
        ...prev,
        document: d.cnpj || prev.document,
        name: d.name || prev.name,
        company: d.company || prev.company,
        email: d.email || prev.email,
        phone: d.phone || prev.phone,
        address: d.address || prev.address,
        city: d.city || prev.city,
        state: d.state || prev.state,
        segment: d.segment || prev.segment,
      }));
      setCnpjMsg("Dados preenchidos automaticamente pela Receita Federal.");
    } finally {
      setCnpjLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/clients/${editingId}` : "/api/clients";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setModalOpen(false);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir este cliente?")) return;
    const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  const filtered = clients.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.document ?? "").toLowerCase().includes(q) ||
      (c.contactName ?? "").toLowerCase().includes(q) ||
      (c.city ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="label-mono text-signal">Base comercial</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Clientes e oportunidades
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-steel">
            Consulte um CNPJ para preencher os dados públicos da empresa ou cadastre manualmente.
            Contatos, endereço e histórico de propostas ficam organizados para sua próxima venda.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar cliente ou CNPJ..."
              className="field pl-8 text-xs"
            />
          </div>
          <span className="chip">{clients.length} clientes</span>
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Cadastrar cliente
          </button>
        </div>
      </div>

      {/* Client Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((c) => {
          const clientProps = proposals.filter(
            (p) => p.clientId === c.id || p.clientName === c.name
          );
          const pipelineSum = clientProps
            .filter((p) => p.status !== "perdido")
            .reduce((s, p) => s + p.totalCents, 0);

          return (
            <div key={c.id} className="card flex flex-col justify-between gap-4 p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-xl border border-signal/30 bg-signal/10 p-2.5 text-signal">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-white">{c.name}</h2>
                      {c.company && c.company !== c.name && (
                        <div className="text-xs text-steel">{c.company}</div>
                      )}
                    </div>
                  </div>
                  <span className="chip shrink-0 border-signal/35 bg-signal/10 text-signal">
                    {clientProps.length} prop.
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-xs text-silver/85 sm:grid-cols-2">
                  {c.document && <div className="font-mono text-steel">{c.document}</div>}
                  {c.contactName && <div>Contato: {c.contactName}</div>}
                  {c.phone && <div className="font-mono">{c.phone}</div>}
                  {c.email && <div className="truncate">{c.email}</div>}
                  {(c.city || c.state) && (
                    <div className="font-mono text-[11px] text-steel sm:col-span-2">
                      {c.city}
                      {c.state ? ` / ${c.state}` : ""}
                      {c.segment ? ` · ${c.segment}` : ""}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-line/50 pt-3">
                <div>
                  <div className="label-mono text-[8.5px]">Em negociação / carteira</div>
                  <div className="font-mono text-sm font-bold text-white">
                    {formatBRL(pipelineSum)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="btn px-3 py-1.5 text-xs"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="btn border-alarm/40 px-3 py-1.5 text-xs text-alarm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="label-mono text-signal">Base comercial</p>
                <h2 className="font-display text-lg font-bold text-white">
                  {editingId ? "Editar cliente" : "Cadastrar cliente"}
                </h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* CNPJ Auto-fill */}
            <div className="rounded-xl border border-signal/30 bg-signal/[0.05] p-3.5">
              <label className="label-mono mb-1.5 block text-signal">
                Consulta automática de CNPJ (Receita Federal)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.document}
                  onChange={(e) => setForm({ ...form, document: e.target.value })}
                  placeholder="00.000.000/0001-00"
                  className="field font-mono text-xs"
                />
                <button
                  type="button"
                  disabled={cnpjLoading}
                  onClick={lookupCnpj}
                  className="btn shrink-0 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-signal" />
                  {cnpjLoading ? "Consultando..." : "Consultar CNPJ"}
                </button>
              </div>
              {cnpjMsg && <p className="mt-1.5 text-xs text-armed">{cnpjMsg}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-mono mb-1 block">Nome comercial *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Razão social</label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Contato principal</label>
                <input
                  type="text"
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Telefone / WhatsApp</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Segmento</label>
                <input
                  type="text"
                  value={form.segment}
                  onChange={(e) => setForm({ ...form, segment: e.target.value })}
                  className="field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-mono mb-1 block">Endereço</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Cidade</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">UF</label>
                <input
                  type="text"
                  maxLength={2}
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })}
                  className="field"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setModalOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Salvando..." : "Salvar cliente"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
