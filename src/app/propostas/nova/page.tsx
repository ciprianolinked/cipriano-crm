"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Plus,
  Trash2,
  Wrench,
  ShieldCheck,
  Upload,
  FileText,
  X,
  RefreshCw,
  Search,
  Check,
  Package,
} from "lucide-react";
import { formatBRL, formatReais, calcSalePriceFromCost } from "@/lib/format";
import { analysisToProposalItems, type CompetitorAnalysisResult } from "@/lib/competitor-analyzer";
import type { ProposalItem } from "@/db/schema";

interface ClientOption {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
}

interface CatalogOption {
  id: string;
  code: string;
  kind: string;
  category: string;
  segment: string;
  brand: string | null;
  description: string;
  spec: string;
  unit: string;
  supplierPriceCents: number;
  priceCents: number;
  imageUrl: string | null;
}

const SEGMENTS = [
  "Condomínio residencial",
  "Condomínio comercial",
  "Indústria / galpão",
  "Varejo / loja",
  "Escritório / clínica",
  "Escola",
  "Residência de alto padrão",
  "Obra / canteiro",
  "Outro",
];

const PRIORITIES = [
  "Reduzir risco / invasão",
  "Prazo curto",
  "Orçamento apertado",
  "Exigência técnica / norma",
];

export default function NovaPropostaPage() {
  const router = useRouter();
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);
  const [refreshingClients, setRefreshingClients] = useState(false);
  const [saving, setSaving] = useState(false);

  // Etapa 1 · objetivo
  const [objective, setObjective] = useState<"projeto" | "manutencao">("projeto");
  const [docType, setDocType] = useState<"simples" | "completa" | "produtos_servicos">("completa");

  // Inteligência competitiva · até 6 arquivos
  const [competitorFiles, setCompetitorFiles] = useState<Array<{ name: string; size: number; content: string }>>([]);
  const [competitorText, setCompetitorText] = useState("");
  const [analyzingCompetitor, setAnalyzingCompetitor] = useState(false);
  const [competitorAnalysis, setCompetitorAnalysis] = useState<CompetitorAnalysisResult | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Etapa 2 · destinatário
  const [selectedClientId, setSelectedClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [contact, setContact] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [site, setSite] = useState("");
  const [validityDays, setValidityDays] = useState(15);
  const [artIncluded, setArtIncluded] = useState(true);

  // Etapa 3 · escopo e valores
  const [items, setItems] = useState<ProposalItem[]>([]);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCatFilter, setCatalogCatFilter] = useState("all");

  // Condições de pagamento
  const [entryPct, setEntryPct] = useState(40);
  const [installments, setInstallments] = useState(12);
  const [deliveryTime, setDeliveryTime] = useState("15 dias úteis após aceite e liberação da obra");
  const [warranty, setWarranty] = useState("12 meses equipamentos · 03 meses mão de obra");

  // Markup & BDI da proposta (aplicados sobre o custo base dos produtos)
  const [markupPct, setMarkupPct] = useState(30);
  const [bdiPct, setBdiPct] = useState(0);

  // Custos indiretos & engenharia (zerados por padrão para não gerar itens automáticos se você não quiser)
  const [miscPct, setMiscPct] = useState(0);
  const [infraPct, setInfraPct] = useState(0);
  const [safetyMarginPct, setSafetyMarginPct] = useState(0);
  const [laborReais, setLaborReais] = useState(0);

  // Briefing técnico rápido
  const [cameras, setCameras] = useState(0);
  const [doors, setDoors] = useState(0);
  const [perimeterMeters, setPerimeterMeters] = useState(0);
  const [segment, setSegment] = useState("Condomínio residencial");
  const [addons, setAddons] = useState({
    alarm: false,
    intercom: false,
    networkRack: false,
    maintenance: false,
  });
  const [includeComodato, setIncludeComodato] = useState(false);
  const [priority, setPriority] = useState("Reduzir risco / invasão");
  const [notes, setNotes] = useState("");
  const [createContractAfter, setCreateContractAfter] = useState(false);

  // Manutenção mensal fields
  const [monthlyPrice, setMonthlyPrice] = useState(2500);
  const [preventivesPerMonth, setPreventivesPerMonth] = useState(1);
  const [correctivesPerMonth, setCorrectivesPerMonth] = useState(1);
  const [slaHours, setSlaHours] = useState(72);
  const [inventoryText, setInventoryText] = useState("");

  const loadClients = useCallback(async () => {
    setRefreshingClients(true);
    try {
      const r = await fetch("/api/clients");
      const d = await r.json();
      setClients(d.clients ?? []);
    } finally {
      setRefreshingClients(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
    Promise.all([
      fetch("/api/catalog").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([catData, sData]) => {
      setCatalog(catData.items ?? []);
      if (sData.settings) {
        setValidityDays(sData.settings.defaultValidityDays ?? 15);
        setDeliveryTime(sData.settings.defaultDeliveryTime ?? deliveryTime);
        setWarranty(sData.settings.defaultWarranty ?? warranty);
      }
    });

    const onFocus = () => loadClients();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadClients]);

  function handleSelectClient(id: string) {
    setSelectedClientId(id);
    if (!id) return;
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClientName(found.name);
      setContact(found.contactName ?? "");
      setClientEmail(found.email ?? "");
      const fullSite = [
        found.address,
        found.city && found.state ? `${found.city}/${found.state}` : "",
      ]
        .filter(Boolean)
        .join(" — ");
      setSite(fullSite);
    }
  }

  async function ingestFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList).slice(0, 6 - competitorFiles.length);
    const loaded: Array<{ name: string; size: number; content: string }> = [];
    for (const file of incoming) {
      if (file.size > 4 * 1024 * 1024) continue;
      const content = await file.text().catch(() => `[Arquivo: ${file.name}]`);
      loaded.push({ name: file.name, size: file.size, content: content.slice(0, 14000) });
    }
    setCompetitorFiles((prev) => [...prev, ...loaded].slice(0, 6));
  }

  async function runCompetitorAnalysis() {
    if (!competitorText.trim() && competitorFiles.length === 0) return;
    setAnalyzingCompetitor(true);
    try {
      const res = await fetch("/api/ai/analyze-competitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: competitorText,
          files: competitorFiles,
          includeMisc5: false,
          includeInfra10: false,
          includeLabor: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Erro ao analisar arquivos do concorrente.");
        return;
      }
      setCompetitorAnalysis(data.analysis);
      const imported = analysisToProposalItems(data.analysis);
      setItems(imported);
    } finally {
      setAnalyzingCompetitor(false);
    }
  }

  function addCatalogItem(cat: CatalogOption) {
    const baseCost = Number(((cat.supplierPriceCents || cat.priceCents) / 100).toFixed(2));
    const salePrice = calcSalePriceFromCost(baseCost, markupPct, bdiPct);
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.catalogId === cat.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], qty: next[existingIdx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          catalogId: cat.id,
          kind: cat.kind === "servico" ? "servico" : "equipamento",
          scope: cat.segment || cat.category || "CFTV IP",
          desc: cat.description,
          spec: cat.spec || "",
          unit: cat.unit || "un",
          qty: 1,
          cost: baseCost,
          markupPct: null,
          bdiPct: null,
          price: salePrice,
          imageUrl: cat.imageUrl || null,
          showImage: true,
        },
      ];
    });
  }

  function applyGlobalPricingToItems(nextMarkup: number, nextBdi: number) {
    setMarkupPct(nextMarkup);
    setBdiPct(nextBdi);
    setItems((prev) =>
      prev.map((it) => {
        const baseCost = it.cost ?? it.price;
        const m = it.markupPct ?? nextMarkup;
        const b = it.bdiPct ?? nextBdi;
        return {
          ...it,
          cost: baseCost,
          price: calcSalePriceFromCost(baseCost, m, b),
        };
      })
    );
  }

  // Auto-calculated indirect lines over equipment subtotal
  const equipmentSubtotal = items
    .filter((i) => i.kind !== "servico")
    .reduce((s, i) => s + i.qty * i.price, 0);

  const manualServicesSubtotal = items
    .filter((i) => i.kind === "servico")
    .reduce((s, i) => s + i.qty * i.price, 0);

  const miscValue =
    objective === "projeto" && miscPct > 0 && equipmentSubtotal > 0
      ? Number(((equipmentSubtotal * miscPct) / 100).toFixed(2))
      : 0;

  const infraValue =
    objective === "projeto" && infraPct > 0 && equipmentSubtotal > 0
      ? Number(((equipmentSubtotal * infraPct) / 100).toFixed(2))
      : 0;

  const safetyValue =
    objective === "projeto" && safetyMarginPct > 0 && equipmentSubtotal > 0
      ? Number(((equipmentSubtotal * safetyMarginPct) / 100).toFixed(2))
      : 0;

  const laborValue = objective === "projeto" && laborReais > 0 ? Number(laborReais) : 0;

  const buildFinalItems = (): ProposalItem[] => {
    if (objective === "manutencao") {
      return [
        {
          id: `maintenance-${Date.now().toString(36)}`,
          kind: "servico",
          scope: "Manutenção Mensal",
          auto: "maintenance",
          desc: "Manutenção mensal preventiva e corretiva",
          spec: `${preventivesPerMonth} preventiva(s)/mês · ${correctivesPerMonth} corretiva(s)/mês · resposta em ${slaHours} h úteis`,
          unit: "mês",
          qty: 12,
          price: monthlyPrice,
        },
        ...items,
      ];
    }

    const final: ProposalItem[] = [...items];
    if (miscValue > 0) {
      final.push({
        id: "indirect-misc",
        kind: "equipamento",
        scope: "Rede e Infraestrutura",
        auto: "indirect",
        desc: "Miscelâneas de instalação e fixação",
        spec: `Conectores blindados, buchas, parafusos, abraçadeiras, caixas de passagem e vedação (${miscPct}% sobre equipamentos)`,
        unit: "vb",
        qty: 1,
        price: miscValue,
      });
    }
    if (infraValue > 0) {
      final.push({
        id: "indirect-infra",
        kind: "equipamento",
        scope: "Rede e Infraestrutura",
        auto: "indirect",
        desc: "Infraestrutura seca, eletrodutos e canaletas",
        spec: `Eletrodutos rígidos/flexíveis, canaletas de proteção, curvas, conexões e suportes (${infraPct}% sobre equipamentos)`,
        unit: "vb",
        qty: 1,
        price: infraValue,
      });
    }
    if (safetyValue > 0) {
      final.push({
        id: "indirect-margin",
        kind: "servico",
        scope: "Projeto e Serviços Técnicos",
        auto: "indirect",
        desc: "Margem técnica e reserva operacional",
        spec: `Contingência técnica de implantação e garantia de escopo (${safetyMarginPct}% sobre equipamentos)`,
        unit: "vb",
        qty: 1,
        price: safetyValue,
      });
    }
    if (laborValue > 0) {
      final.push({
        id: "indirect-labor",
        kind: "servico",
        scope: "Projeto e Serviços Técnicos",
        auto: "indirect",
        desc: "Mão de obra técnica de instalação e comissionamento",
        spec: "Fixação física, passagem de cabos, conectorização, configuração de software, testes e entrega técnica",
        unit: "vb",
        qty: 1,
        price: laborValue,
      });
    }
    return final;
  };

  const finalItems = buildFinalItems();
  const totalEstimated = finalItems.reduce((sum, i) => sum + i.qty * i.price, 0);
  const balancePct = Math.max(0, 100 - entryPct);
  const entryReais = (totalEstimated * entryPct) / 100;
  const balanceReais = (totalEstimated * balancePct) / 100;
  const installmentReais = installments > 0 ? totalEstimated / installments : totalEstimated;

  const catalogCategories = Array.from(new Set(catalog.map((c) => c.category).filter(Boolean))).sort();
  const filteredCatalog = catalog.filter((c) => {
    if (catalogCatFilter !== "all" && c.category !== catalogCatFilter) return false;
    if (catalogSearch.trim()) {
      const q = catalogSearch.toLowerCase();
      return (
        c.description.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.brand ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) {
      alert("Informe o nome do cliente.");
      return;
    }
    setSaving(true);
    try {
      const paymentText =
        objective === "manutencao"
          ? "Mensalidade via boleto bancário ou PIX corporativo"
          : `${entryPct}% de entrada na assinatura · ${balancePct}% na entrega técnica (ou ${installments}× no cartão corporativo)`;

      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: docType,
          isMaintenance: objective === "manutencao",
          clientId: selectedClientId || null,
          clientName,
          contact,
          clientEmail,
          site,
          validityDays,
          entryPct,
          installments,
          markupPct,
          bdiPct,
          items: finalItems,
          paymentTerms: paymentText,
          deliveryTime,
          warranty,
          artIncluded,
          cameras,
          doors,
          perimeterMeters,
          segment,
          addons,
          includeComodato,
          priority,
          briefing: notes,
          preventivesPerMonth,
          correctivesPerMonth,
          slaHours,
          inventory: inventoryText || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Erro ao elaborar proposta");
        return;
      }
      const data = await res.json();
      const created = data.proposal;

      if (createContractAfter) {
        await fetch("/api/maintenance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: created.clientId,
            clientName: created.clientName,
            proposalId: created.id,
            proposalNumber: created.number,
            proposalRevision: created.revision,
            contractKind: objective === "manutencao" ? "manutencao" : "fornecimento",
            monthlyCents: objective === "manutencao" ? Math.round(monthlyPrice * 100) : 0,
            contractValueCents: created.totalCents,
            status: "rascunho",
          }),
        });
      }

      router.push(`/propostas/${created.id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <p className="label-mono text-signal">Motor de propostas</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Nova proposta em três etapas
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-steel">
          Elabore uma proposta de projeto, produtos ou serviços, ou um plano de manutenção mensal
          preventiva e corretiva. Revise os valores e, se o cliente optar, prepare também um
          contrato vinculado.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Main 3-Step Flow */}
        <div className="space-y-6">
          {/* ETAPA 1 · objetivo */}
          <section className="card space-y-5 p-5 sm:p-6">
            <div>
              <p className="label-mono text-signal">Etapa 1 · objetivo</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-white">
                Qual proposta vamos elaborar?
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setObjective("projeto")}
                className={`rounded-xl border p-4 text-left transition ${
                  objective === "projeto"
                    ? "border-signal/60 bg-signal/10"
                    : "border-line bg-abyss2/60 hover:border-signal/40"
                }`}
              >
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-signal" />
                  Projeto, produtos ou serviços
                </div>
                <p className="mt-1 text-xs text-steel">
                  Fornecimento, instalação ou serviço avulso.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setObjective("manutencao")}
                className={`rounded-xl border p-4 text-left transition ${
                  objective === "manutencao"
                    ? "border-signal/60 bg-signal/10"
                    : "border-line bg-abyss2/60 hover:border-signal/40"
                }`}
              >
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <Wrench className="h-4 w-4 text-signal" />
                  Manutenção mensal
                </div>
                <p className="mt-1 text-xs text-steel">
                  Preventiva e corretiva, com cobrança recorrente.
                </p>
              </button>
            </div>

            <div>
              <div className="label-mono mb-2">Formato do documento</div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  { id: "simples", title: "Simples", sub: "Uma apresentação objetiva" },
                  { id: "completa", title: "Completa", sub: "Escopo e condições detalhados" },
                  {
                    id: "produtos_servicos",
                    title: "Produtos & serviços",
                    sub: "Orçamento com itens e condições",
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setDocType(f.id as "simples" | "completa" | "produtos_servicos")
                    }
                    className={`rounded-xl border p-3.5 text-left transition ${
                      docType === f.id
                        ? "border-signal/60 bg-signal/10"
                        : "border-line bg-abyss2/60 hover:border-signal/40"
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">{f.title}</div>
                    <div className="mt-0.5 text-xs text-steel">{f.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Inteligência competitiva · até 6 arquivos */}
            <div className="rounded-xl border border-network/40 bg-abyss2/75 p-4 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="label-mono text-signal">
                    Inteligência competitiva · até 6 arquivos
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-white">
                    Analisar propostas do concorrente
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-steel">
                    O sistema lê equipamentos, quantidades e valores, separa os escopos (CFTV IP,
                    Controle de Acesso, Rede etc.) e monta uma proposta com{" "}
                    <strong className="text-white">valores igualados</strong> — nunca com preço
                    menor automático. Você ajusta os preços no editor depois de salvar.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="chip">Proposta de concorrente</span>
                  <span className="chip border-signal/35 bg-signal/10 text-signal">
                    {competitorFiles.length} / 6 enviados
                  </span>
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.length) ingestFiles(e.dataTransfer.files);
                }}
                className={`rounded-xl border border-dashed p-4 text-center transition ${
                  dragActive
                    ? "border-signal bg-signal/10"
                    : "border-line/80 bg-navy/30 hover:border-signal/50"
                }`}
              >
                <p className="text-xs text-silver">
                  Arraste os arquivos aqui ou clique em{" "}
                  <label className="cursor-pointer font-semibold text-signal underline">
                    Selecionar arquivos
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                      onChange={(e) => {
                        if (e.target.files?.length) ingestFiles(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </p>
                <p className="mt-1 text-[11px] text-steel">
                  PDF, PNG, JPG, WEBP ou TXT · até 4 MB por arquivo · PDFs com texto são lidos item
                  a item
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <label className="btn cursor-pointer py-1.5 text-xs">
                    <Upload className="h-3.5 w-3.5 text-signal" />
                    Selecionar arquivos ({6 - competitorFiles.length} restantes)
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                      onChange={(e) => {
                        if (e.target.files?.length) ingestFiles(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {competitorFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {competitorFiles.map((f, idx) => (
                    <span
                      key={`${f.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-navy/70 px-2.5 py-1 font-mono text-[11px] text-silver"
                    >
                      <FileText className="h-3 w-3 text-signal" />
                      {f.name}
                      <button
                        type="button"
                        onClick={() =>
                          setCompetitorFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-steel hover:text-alarm"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                rows={3}
                value={competitorText}
                onChange={(e) => setCompetitorText(e.target.value)}
                placeholder="Ou cole aqui o texto / itens da proposta concorrente ou mensagem do WhatsApp..."
                className="field text-xs"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                {competitorAnalysis ? (
                  <span className="text-xs text-armed">{competitorAnalysis.summary}</span>
                ) : (
                  <span className="text-[11px] text-steel">
                    Modo proposta · valores igualados automaticamente
                  </span>
                )}
                <button
                  type="button"
                  disabled={
                    analyzingCompetitor ||
                    (!competitorText.trim() && competitorFiles.length === 0)
                  }
                  onClick={runCompetitorAnalysis}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {analyzingCompetitor
                    ? "Analisando arquivos..."
                    : "Analisar e igualar valores da proposta"}
                </button>
              </div>
            </div>
          </section>

          {/* ETAPA 2 · destinatário */}
          <section className="card space-y-4 p-5 sm:p-6">
            <div>
              <p className="label-mono text-signal">Etapa 2 · destinatário</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-white">
                Cliente e local
              </h2>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="label-mono">Cliente cadastrado</label>
                <button
                  type="button"
                  onClick={loadClients}
                  className="inline-flex items-center gap-1 text-[11px] text-signal hover:underline"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshingClients ? "animate-spin" : ""}`} />
                  Atualizar lista
                </button>
              </div>
              <select
                value={selectedClientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="field"
              >
                <option value="">Digitar cliente manualmente</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-steel">
                Cadastrou um cliente agora há pouco? A lista é atualizada ao voltar para esta aba.
                Ou{" "}
                <Link href="/clientes" className="text-signal hover:underline">
                  cadastre pelo CNPJ em Clientes →
                </Link>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div>
                <label className="label-mono mb-1 block">Nome do cliente *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Condomínio, associação ou empresa"
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Contato / cargo</label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Síndico, gestor, administradora"
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">E-mail</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="contato@cliente.com.br"
                  className="field"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Validade da proposta (dias)</label>
                <input
                  type="number"
                  min={1}
                  value={validityDays}
                  onChange={(e) => setValidityDays(Number(e.target.value))}
                  className="field"
                />
              </div>
              <div className="md:col-span-2">
                <label className="label-mono mb-1 block">Local da prestação de serviços</label>
                <input
                  type="text"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  placeholder="Endereço completo da instalação"
                  className="field"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line/70 bg-abyss2/60 px-3.5 py-2.5 text-xs text-silver">
              <input
                type="checkbox"
                checked={artIncluded}
                onChange={(e) => setArtIncluded(e.target.checked)}
                className="accent-signal"
              />
              Incluir ART / projeto executivo e memorial descritivo
            </label>
          </section>

          {/* ETAPA 3 · escopo e valores */}
          <section className="card space-y-5 p-5 sm:p-6">
            <div>
              <p className="label-mono text-signal">Etapa 3 · escopo e valores</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-white">
                Briefing técnico &amp; produtos
              </h2>
              <p className="mt-1 text-xs text-steel">
                Informe as quantidades, os produtos do catálogo e as condições de pagamento.
                Miscelâneas, infraestrutura e margem são calculadas sobre os equipamentos.
              </p>
            </div>

            {/* Maintenance Mode Controls */}
            {objective === "manutencao" && (
              <div className="space-y-3 rounded-xl border border-signal/35 bg-signal/[0.05] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="label-mono mb-1 block">Mensalidade (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={monthlyPrice}
                      onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Preventivas / mês</label>
                    <input
                      type="number"
                      min={0}
                      value={preventivesPerMonth}
                      onChange={(e) => setPreventivesPerMonth(Number(e.target.value))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Corretivas / mês</label>
                    <input
                      type="number"
                      min={0}
                      value={correctivesPerMonth}
                      onChange={(e) => setCorrectivesPerMonth(Number(e.target.value))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">SLA resposta (h úteis)</label>
                    <input
                      type="number"
                      min={1}
                      value={slaHours}
                      onChange={(e) => setSlaHours(Number(e.target.value))}
                      className="field font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-mono mb-1 block">
                    Sistemas e equipamentos existentes cobertos
                  </label>
                  <textarea
                    rows={2}
                    value={inventoryText}
                    onChange={(e) => setInventoryText(e.target.value)}
                    placeholder="Ex: NVR 32 canais com IA, 15 câmeras viárias, 6 câmeras de acesso, cerca elétrica 900m e racks..."
                    className="field text-xs"
                  />
                </div>
              </div>
            )}

            {/* Produtos e serviços */}
            <div className="rounded-xl border border-line/70 bg-abyss2/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">Produtos e serviços</div>
                  <div className="text-xs text-steel">Inclua itens do catálogo na proposta</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          id: `custom-${Date.now()}`,
                          kind: "servico",
                          scope: "Projeto e Serviços Técnicos",
                          desc: "Serviço técnico avulso",
                          spec: "",
                          unit: "un",
                          qty: 1,
                          price: 300,
                        },
                      ])
                    }
                    className="btn py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Item avulso
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogModalOpen(true)}
                    className="btn btn-primary py-1.5 text-xs"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Abrir catálogo
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line/70 py-5 text-center text-xs text-steel">
                  Nenhum produto ou serviço incluído — se preferir, deixe em branco e adicione
                  diretamente no editor da proposta (com Markup e BDI em massa ou por item).
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-line/60 bg-navy/50 p-3 sm:grid-cols-[minmax(0,1fr)_74px_110px_auto]"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="chip">{item.scope || item.kind}</span>
                          <input
                            type="text"
                            value={item.desc}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, desc: e.target.value } : x
                                )
                              )
                            }
                            className="field py-1 text-xs font-medium"
                          />
                        </div>
                        <input
                          type="text"
                          value={item.spec}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, spec: e.target.value } : x))
                            )
                          }
                          placeholder="Especificação técnica"
                          className="field mt-1.5 py-1 text-[11px] text-steel"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Qtd ({item.unit})</label>
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x
                              )
                            )
                          }
                          className="field mt-1 py-1 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Unitário (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.price}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, price: Number(e.target.value) } : x
                              )
                            )
                          }
                          className="field mt-1 py-1 text-xs font-mono"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                        <span className="font-mono text-xs font-bold text-white">
                          {formatReais(item.qty * item.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-steel hover:text-alarm"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Condições de pagamento */}
            {objective === "projeto" && (
              <div className="rounded-xl border border-line/70 bg-abyss2/60 p-4 space-y-3">
                <div>
                  <div className="text-sm font-semibold text-white">Condições de pagamento</div>
                  <div className="text-xs text-steel">
                    Entrada na assinatura e parcelamento no cartão (1 a 60×)
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-mono mb-1 block">Entrada na assinatura (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={entryPct}
                      onChange={(e) =>
                        setEntryPct(Math.max(0, Math.min(100, Number(e.target.value))))
                      }
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Parcelas no cartão (1 a 60)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={installments}
                      onChange={(e) =>
                        setInstallments(Math.max(1, Math.min(60, Number(e.target.value))))
                      }
                      className="field font-mono"
                    />
                  </div>
                </div>
                <p className="text-[11.5px] text-steel">
                  O restante (<strong className="text-white">{balancePct}%</strong>) é pago na
                  entrega técnica. Ajuste também o texto do bloco de valor direto no documento.
                </p>
              </div>
            )}

            {/* Markup & BDI da proposta */}
            {objective === "projeto" && (
              <div className="rounded-xl border border-signal/35 bg-signal/[0.04] p-4 space-y-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Precificação da proposta · Markup &amp; BDI
                  </div>
                  <div className="text-xs text-steel">
                    Aplicados sobre o custo base do catálogo. Você também pode ajustar em massa ou
                    por produto dentro do editor da proposta.
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-mono mb-1 block text-signal">Markup padrão (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={markupPct}
                      onChange={(e) => applyGlobalPricingToItems(Number(e.target.value), bdiPct)}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block text-signal">BDI padrão (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={bdiPct}
                      onChange={(e) => applyGlobalPricingToItems(markupPct, Number(e.target.value))}
                      className="field font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Custos indiretos & engenharia */}
            {objective === "projeto" && (
              <div className="rounded-xl border border-line/70 bg-abyss2/60 p-4 space-y-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Custos indiretos &amp; engenharia (opcionais)
                  </div>
                  <div className="text-xs text-steel">
                    Deixe em 0 se não quiser adicionar linhas automáticas; quando preenchidos, são
                    calculados sobre equipamentos.
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="label-mono mb-1 block">Miscelâneas (%)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={miscPct}
                      onChange={(e) => setMiscPct(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Infraestrutura (%)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={infraPct}
                      onChange={(e) => setInfraPct(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">
                      Margem de segurança (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={safetyMarginPct}
                      onChange={(e) => setSafetyMarginPct(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Mão de obra (R$)</label>
                    <input
                      type="number"
                      min={0}
                      step="50"
                      value={laborReais}
                      onChange={(e) => setLaborReais(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-steel">
                  Os custos indiretos são linhas discriminadas, recalculadas quando você inclui ou
                  altera equipamentos. Podem ser editados no documento.
                </p>
              </div>
            )}

            {/* Quantidades rápidas & Segmento */}
            {objective === "projeto" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="label-mono mb-1 block">Câmeras IP</label>
                    <input
                      type="number"
                      min={0}
                      value={cameras}
                      onChange={(e) => setCameras(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Portas com acesso</label>
                    <input
                      type="number"
                      min={0}
                      value={doors}
                      onChange={(e) => setDoors(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Perímetro (m)</label>
                    <input
                      type="number"
                      min={0}
                      value={perimeterMeters}
                      onChange={(e) => setPerimeterMeters(Math.max(0, Number(e.target.value)))}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Segmento</label>
                    <select
                      value={segment}
                      onChange={(e) => setSegment(e.target.value)}
                      className="field text-xs"
                    >
                      {SEGMENTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Add-ons */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "alarm", label: "Alarme de intrusão" },
                    { key: "intercom", label: "Interfonia IP" },
                    { key: "networkRack", label: "Rede / rack / nobreak" },
                    { key: "maintenance", label: "Adicionar manutenção" },
                  ].map((opt) => {
                    const active = addons[opt.key as keyof typeof addons];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setAddons((prev) => ({
                            ...prev,
                            [opt.key]: !prev[opt.key as keyof typeof prev],
                          }))
                        }
                        className={`btn py-1.5 text-xs ${
                          active ? "border-signal/60 bg-signal/15 text-white" : ""
                        }`}
                      >
                        <span className="font-mono text-signal">{active ? "✓" : "+"}</span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Comodato */}
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line/70 bg-abyss2/60 p-3.5 text-xs text-silver">
                  <input
                    type="checkbox"
                    checked={includeComodato}
                    onChange={(e) => setIncludeComodato(e.target.checked)}
                    className="mt-0.5 accent-signal"
                  />
                  <span>
                    <strong className="block text-white">Incluir versão comodato</strong>
                    <span className="text-[11px] text-steel">
                      Caso o cliente opte pelo comodato, os equipamentos são cedidos com mensalidade
                      e permanecem de propriedade da Cipriano. O bloco é incluído na proposta e pode
                      ser editado.
                    </span>
                  </span>
                </label>

                {/* Prioridade */}
                <div>
                  <div className="label-mono mb-2">Prioridade</div>
                  <div className="flex flex-wrap gap-2">
                    {PRIORITIES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`btn py-1.5 text-xs ${
                          priority === p ? "border-signal/60 bg-signal/15 text-white" : ""
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Anotações / briefing do cliente */}
            <div>
              <label className="label-mono mb-1.5 block">Anotações / briefing do cliente</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes da visita técnica, exigências do síndico/engenheiro, horários de obra..."
                className="field text-xs"
              />
            </div>

            {/* Elaborar contrato após salvar */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line/70 bg-navy/40 p-3.5 text-xs text-silver">
              <input
                type="checkbox"
                checked={createContractAfter}
                onChange={(e) => setCreateContractAfter(e.target.checked)}
                className="mt-0.5 accent-signal"
              />
              <span>
                <strong className="block text-white">
                  Elaborar contrato após salvar (opcional)
                </strong>
                <span className="text-[11px] text-steel">
                  Marque se o cliente deseja formalizar a proposta em contrato. Você revisará a
                  minuta em uma etapa separada; nada é ativado ou enviado automaticamente.
                </span>
              </span>
            </label>

            {/* Submit Row */}
            <div className="flex flex-wrap items-center gap-3 border-t border-line/60 pt-4">
              <button type="submit" disabled={saving} className="btn btn-primary px-6 py-2.5 text-sm">
                {saving ? "Elaborando proposta..." : "Elaborar proposta"}
              </button>
              <Link href="/propostas" className="btn py-2.5 text-sm">
                Cancelar
              </Link>
            </div>
          </section>
        </div>

        {/* Right Sticky Summary Panel */}
        <aside className="xl:sticky xl:top-5 xl:self-start">
          <div className="card space-y-4 p-5">
            <div>
              <p className="label-mono text-signal">Resumo</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-white">
                Sua proposta comercial
              </h2>
              <p className="mt-1 text-xs text-steel">
                {finalItems.length === 0
                  ? "Preencha o briefing ao lado e clique em “Elaborar proposta”. Você poderá revisar e editar todos os itens e textos no editor."
                  : "Prévia atualizada em tempo real. Todos os blocos podem ser editados no documento final."}
              </p>
            </div>

            <div className="space-y-2 border-t border-line/60 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-steel">Modalidade</span>
                <span className="font-medium text-white">
                  {objective === "manutencao" ? "Manutenção mensal" : "Projeto / produtos"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-steel">Formato</span>
                <span className="font-mono text-signal">{docType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-steel">Cliente</span>
                <span className="max-w-[180px] truncate text-right font-medium text-white">
                  {clientName || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-steel">Itens discriminados</span>
                <span className="font-mono text-white">{finalItems.length}</span>
              </div>
            </div>

            {objective === "projeto" && (equipmentSubtotal > 0 || manualServicesSubtotal > 0 || laborValue > 0) && (
              <div className="space-y-1.5 border-t border-line/60 pt-3 text-xs">
                <div className="flex justify-between text-steel">
                  <span>Equipamentos</span>
                  <span className="font-mono text-silver">{formatReais(equipmentSubtotal)}</span>
                </div>
                {miscValue > 0 && (
                  <div className="flex justify-between text-steel">
                    <span>Miscelâneas ({miscPct}%)</span>
                    <span className="font-mono text-silver">{formatReais(miscValue)}</span>
                  </div>
                )}
                {infraValue > 0 && (
                  <div className="flex justify-between text-steel">
                    <span>Infraestrutura ({infraPct}%)</span>
                    <span className="font-mono text-silver">{formatReais(infraValue)}</span>
                  </div>
                )}
                {safetyValue > 0 && (
                  <div className="flex justify-between text-steel">
                    <span>Margem seg. ({safetyMarginPct}%)</span>
                    <span className="font-mono text-silver">{formatReais(safetyValue)}</span>
                  </div>
                )}
                {(manualServicesSubtotal + laborValue) > 0 && (
                  <div className="flex justify-between text-steel">
                    <span>Serviços / mão de obra</span>
                    <span className="font-mono text-silver">
                      {formatReais(manualServicesSubtotal + laborValue)}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-signal/35 bg-signal/[0.06] p-3.5">
              <div className="label-mono text-signal">Investimento estimado</div>
              <div className="mt-1 font-display text-2xl font-bold text-white">
                {formatReais(totalEstimated)}
              </div>
              {objective === "projeto" && totalEstimated > 0 && (
                <div className="mt-2 space-y-0.5 font-mono text-[11px] text-silver">
                  <div>
                    Entrada ({entryPct}%): {formatReais(entryReais)}
                  </div>
                  <div>
                    Entrega ({balancePct}%): {formatReais(balanceReais)}
                  </div>
                  <div className="text-signal">
                    ou {installments}× de {formatReais(installmentReais)}
                  </div>
                </div>
              )}
              {objective === "manutencao" && (
                <div className="mt-1 font-mono text-[11px] text-signal">
                  12× {formatReais(monthlyPrice)} / mês
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* ERP Catalog Picker Modal */}
      {catalogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="card flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/60 px-5 py-4">
              <div>
                <p className="label-mono text-signal">Catálogo ERP</p>
                <h3 className="font-display text-lg font-bold text-white">
                  Selecionar equipamentos e serviços ({catalog.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="btn p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-line/60 px-5 py-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Buscar código, nome ou marca..."
                  className="field pl-8 text-xs"
                />
              </div>
              <select
                value={catalogCatFilter}
                onChange={(e) => setCatalogCatFilter(e.target.value)}
                className="field w-44 text-xs"
              >
                <option value="all">Todas categorias</option>
                {catalogCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto scroll-thin p-5">
              {filteredCatalog.map((c) => {
                const inList = items.find((i) => i.catalogId === c.id);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line/60 bg-navy/50 p-3 hover:border-signal/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {c.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={c.imageUrl}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded border border-line/70 bg-white object-contain p-0.5"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-line/60 bg-abyss2/70 text-steel/60">
                          <Package className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10.5px] font-bold text-signal">
                          {c.code}
                        </span>
                        <span className="chip">{c.category}</span>
                        {c.brand && <span className="text-[11px] text-steel">{c.brand}</span>}
                      </div>
                      <div className="mt-0.5 truncate text-xs font-semibold text-white">
                        {c.description}
                      </div>
                      {c.spec && (
                        <div className="truncate text-[11px] text-steel">{c.spec}</div>
                      )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <div className="font-mono text-[10px] text-steel">
                          custo {formatBRL(c.supplierPriceCents || c.priceCents)}
                        </div>
                        <div className="font-mono text-xs font-bold text-signal">
                          venda{" "}
                          {formatReais(
                            calcSalePriceFromCost(
                              (c.supplierPriceCents || c.priceCents) / 100,
                              markupPct,
                              bdiPct
                            )
                          )}
                          /{c.unit}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addCatalogItem(c)}
                        className="btn btn-primary px-3 py-1.5 text-xs"
                      >
                        {inList ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            +1 ({inList.qty})
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Incluir
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-line/60 px-5 py-3">
              <span className="text-xs text-steel">{items.length} item(ns) selecionados</span>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="btn btn-primary text-xs"
              >
                Concluir seleção
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
