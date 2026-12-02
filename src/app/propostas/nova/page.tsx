"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Plus, Trash2, Wrench, ShieldCheck, ArrowRight, Upload, FileText, X } from "lucide-react";
import { formatBRL, formatReais } from "@/lib/format";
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
  description: string;
  spec: string;
  unit: string;
  priceCents: number;
}

export default function NovaPropostaPage() {
  const router = useRouter();
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);
  const [saving, setSaving] = useState(false);

  // Step 1
  const [objective, setObjective] = useState<"projeto" | "manutencao">("projeto");
  const [docType, setDocType] = useState<"simples" | "completa" | "produtos_servicos">("completa");
  const [briefing, setBriefing] = useState("");
  const [parseFeedback, setParseFeedback] = useState("");

  // Competitor Analyzer (up to 6 files)
  const [competitorFiles, setCompetitorFiles] = useState<Array<{ name: string; content: string }>>([]);
  const [competitorText, setCompetitorText] = useState("");
  const [includeMisc5, setIncludeMisc5] = useState(true);
  const [includeInfra10, setIncludeInfra10] = useState(true);
  const [includeLabor, setIncludeLabor] = useState(true);
  const [analyzingCompetitor, setAnalyzingCompetitor] = useState(false);
  const [competitorAnalysis, setCompetitorAnalysis] = useState<CompetitorAnalysisResult | null>(null);

  // Step 2
  const [selectedClientId, setSelectedClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [contact, setContact] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [site, setSite] = useState("");
  const [items, setItems] = useState<ProposalItem[]>([]);
  const [catalogSearch, setCatalogSearch] = useState("");

  // Step 3
  const [validityDays, setValidityDays] = useState(15);
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState(
    "50% de entrada na assinatura · 50% na entrega técnica (ou 03× no cartão corporativo)"
  );
  const [deliveryTime, setDeliveryTime] = useState("15 dias úteis após aceite e liberação da obra");
  const [warranty, setWarranty] = useState("12 meses equipamentos · 03 meses mão de obra");
  const [artIncluded, setArtIncluded] = useState(true);

  // Maintenance helpers
  const [monthlyPrice, setMonthlyPrice] = useState(2500);
  const [preventivesPerMonth, setPreventivesPerMonth] = useState(1);
  const [correctivesPerMonth, setCorrectivesPerMonth] = useState(1);
  const [slaHours, setSlaHours] = useState(72);

  useEffect(() => {
    Promise.all([
      fetch("/api/clients").then((r) => r.json()),
      fetch("/api/catalog").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([cData, catData, sData]) => {
      setClients(cData.clients ?? []);
      setCatalog(catData.items ?? []);
      if (sData.settings) {
        setValidityDays(sData.settings.defaultValidityDays ?? 15);
        setPaymentTerms(sData.settings.defaultPaymentTerms ?? paymentTerms);
        setDeliveryTime(sData.settings.defaultDeliveryTime ?? deliveryTime);
        setWarranty(sData.settings.defaultWarranty ?? warranty);
      }
    });
  }, []);

  function handleSelectClient(id: string) {
    setSelectedClientId(id);
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClientName(found.name);
      setContact(found.contactName ?? "");
      setClientEmail(found.email ?? "");
      const fullSite = [found.address, found.city && found.state ? `${found.city}/${found.state}` : ""]
        .filter(Boolean)
        .join(" — ");
      setSite(fullSite);
    }
  }

  function addCatalogItem(cat: CatalogOption) {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        catalogId: cat.id,
        kind: cat.kind === "servico" ? "servico" : "equipamento",
        desc: cat.description,
        spec: cat.spec || "",
        unit: cat.unit || "un",
        qty: 1,
        price: Number((cat.priceCents / 100).toFixed(2)),
      },
    ]);
  }

  function addBlankItem(kind: "equipamento" | "servico" = "servico") {
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        kind,
        desc:
          kind === "servico"
            ? "Mão de obra técnica de instalação e comissionamento"
            : "Equipamento / material avulso",
        spec:
          kind === "servico"
            ? "Fixação física, passagem de cabos, conectorização, configuração, testes e entrega técnica"
            : "",
        unit: kind === "servico" ? "vb" : "un",
        qty: 1,
        price: kind === "servico" ? 1500 : 250,
      },
    ]);
  }

  function applyQuickPreset(preset: "cftv8" | "acesso" | "manutencao" | "visita") {
    if (preset === "manutencao") {
      setObjective("manutencao");
      setDocType("completa");
      setBriefing("Manutenção mensal preventiva e corretiva de CFTV IP, NVR e controle de acesso.");
      return;
    }
    setObjective("projeto");
    if (preset === "visita") {
      setDocType("simples");
      setBriefing("Atendimento técnico avulso para revisão de rede IP, câmeras e NVR.");
      setItems([
        {
          id: "preset-visita",
          kind: "servico",
          desc: "Serviço de Mão de Obra Técnica Especializada",
          spec: "Diagnóstico, configuração de rede IP, câmeras e acesso remoto",
          unit: "un",
          qty: 1,
          price: 350,
        },
      ]);
      return;
    }
    if (preset === "cftv8") {
      setDocType("completa");
      setBriefing("Fornecimento e instalação de sistema CFTV IP com 8 câmeras PoE, NVR e HD 8TB.");
      const cam = catalog.find((c) => c.code === "CAM-0004");
      const nvr = catalog.find((c) => c.code === "CAM-0002");
      const hd = catalog.find((c) => c.code === "CAM-0006");
      const sw = catalog.find((c) => c.code === "RED-0008");
      setItems([
        {
          id: "p-cam",
          kind: "equipamento",
          desc: cam?.description ?? "Câmera IP 2 MP VIP 1230 B FC+",
          spec: cam?.spec ?? "Câmera IP Bullet PoE · H.265+ · IP67",
          unit: "un",
          qty: 8,
          price: cam ? cam.priceCents / 100 : 448.41,
        },
        {
          id: "p-nvr",
          kind: "equipamento",
          desc: nvr?.description ?? "GRAVADOR DIG.DE VIDEO NVD 3032",
          spec: nvr?.spec ?? "NVR IP H.265+ ONVIF",
          unit: "un",
          qty: 1,
          price: nvr ? nvr.priceCents / 100 : 1605.5,
        },
        {
          id: "p-hd",
          kind: "equipamento",
          desc: hd?.description ?? "DISCO RIGIDO 8TB WD84PURZ",
          spec: hd?.spec ?? "HD 24x7 para CFTV",
          unit: "un",
          qty: 1,
          price: hd ? hd.priceCents / 100 : 995.11,
        },
        {
          id: "p-sw",
          kind: "equipamento",
          desc: sw?.description ?? "SWITCH 10 PORTAS 8P POE+ S1110G-PA",
          spec: sw?.spec ?? "Switch PoE+ Gigabit",
          unit: "un",
          qty: 1,
          price: sw ? sw.priceCents / 100 : 830.77,
        },
        {
          id: "p-mo",
          kind: "servico",
          desc: "Mão de obra técnica de instalação e comissionamento",
          spec: "Instalação, cabeamento estruturado, configuração e entrega técnica",
          unit: "vb",
          qty: 1,
          price: 2800,
        },
      ]);
      return;
    }
    if (preset === "acesso") {
      setDocType("completa");
      setBriefing("Controle de acesso facial IP para portaria com leitor Hikvision e fonte nobreak.");
      const facial = catalog.find((c) => c.code === "ACS-0001");
      const fonte = catalog.find((c) => c.code === "ENE-0003");
      const bat = catalog.find((c) => c.code === "ENE-0002");
      setItems([
        {
          id: "p-fac",
          kind: "equipamento",
          desc: facial?.description ?? "Leitor Facial Hikivision Ds-K1t673dx",
          spec: facial?.spec ?? "Controlador de acesso facial IP",
          unit: "un",
          qty: 1,
          price: facial ? facial.priceCents / 100 : 2087.03,
        },
        {
          id: "p-ft",
          kind: "equipamento",
          desc: fonte?.description ?? "Fonte Estabilizada Fa1220s",
          spec: fonte?.spec ?? "Fonte carregadora estabilizada",
          unit: "un",
          qty: 1,
          price: fonte ? fonte.priceCents / 100 : 256.49,
        },
        {
          id: "p-bt",
          kind: "equipamento",
          desc: bat?.description ?? "BATERIA ESTACIONÁRIA SELADA VRLA 12V 7A",
          spec: bat?.spec ?? "Bateria selada para autonomia de acesso",
          unit: "un",
          qty: 1,
          price: bat ? bat.priceCents / 100 : 98.67,
        },
        {
          id: "p-mo2",
          kind: "servico",
          desc: "Instalação, integração de fechadura e treinamento",
          spec: "Fixação, rede TCP/IP, cadastro inicial e entrega técnica",
          unit: "vb",
          qty: 1,
          price: 1200,
        },
      ]);
    }
  }

  function analyzeBriefing() {
    if (!briefing.trim()) return;
    const text = briefing.toLowerCase();
    const matched: ProposalItem[] = [];

    if (text.includes("manuten")) {
      setObjective("manutencao");
      setDocType("completa");
      setParseFeedback("Detectado escopo de manutenção mensal. Plano recorrente configurado.");
      return;
    }

    const camMatch = text.match(/(\d+)\s*(c[aâ]meras?|bullet|dome)/i);
    if (camMatch) {
      const qty = Math.max(1, parseInt(camMatch[1], 10));
      const cam = catalog.find((c) => c.code === "CAM-0004");
      matched.push({
        id: `ai-cam-${Date.now()}`,
        kind: "equipamento",
        desc: cam?.description ?? "Câmera IP 2 MP VIP 1230 B FC+",
        spec: cam?.spec ?? "Câmera IP PoE H.265+",
        unit: "un",
        qty,
        price: cam ? cam.priceCents / 100 : 448.41,
      });
    }
    if (text.includes("nvr") || text.includes("gravador")) {
      const nvr = catalog.find((c) => c.code === "CAM-0002");
      matched.push({
        id: `ai-nvr-${Date.now()}`,
        kind: "equipamento",
        desc: nvr?.description ?? "GRAVADOR DIG.DE VIDEO NVD 3032",
        spec: nvr?.spec ?? "Gravador IP H.265+",
        unit: "un",
        qty: 1,
        price: nvr ? nvr.priceCents / 100 : 1605.5,
      });
    }
    if (text.includes("facial") || text.includes("acesso")) {
      const fac = catalog.find((c) => c.code === "ACS-0001");
      matched.push({
        id: `ai-fac-${Date.now()}`,
        kind: "equipamento",
        desc: fac?.description ?? "Leitor Facial Hikivision Ds-K1t673dx",
        spec: fac?.spec ?? "Controlador facial IP",
        unit: "un",
        qty: 1,
        price: fac ? fac.priceCents / 100 : 2087.03,
      });
    }
    if (text.includes("switch") || text.includes("poe")) {
      const sw = catalog.find((c) => c.code === "RED-0008");
      matched.push({
        id: `ai-sw-${Date.now()}`,
        kind: "equipamento",
        desc: sw?.description ?? "SWITCH 10 PORTAS 8P POE+ S1110G-PA",
        spec: sw?.spec ?? "Switch Gigabit PoE+",
        unit: "un",
        qty: 1,
        price: sw ? sw.priceCents / 100 : 830.77,
      });
    }

    if (matched.length > 0) {
      matched.push({
        id: `ai-mo-${Date.now()}`,
        kind: "servico",
        desc: "Mão de obra técnica de instalação e comissionamento",
        spec: "Instalação, configuração IP, testes funcionais e entrega técnica",
        unit: "vb",
        qty: 1,
        price: 1800,
      });
      setItems((prev) => [...prev, ...matched]);
      setParseFeedback(`${matched.length} itens extraídos automaticamente do briefing e vinculados ao catálogo.`);
    } else {
      setParseFeedback("Briefing salvo no memorial. Adicione os itens do catálogo na Etapa 2.");
    }
  }

  async function handleCompetitorFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []).slice(0, 6 - competitorFiles.length);
    const loaded: Array<{ name: string; content: string }> = [];
    for (const file of selected) {
      const content = await file.text().catch(() => `[Arquivo anexado: ${file.name}]`);
      loaded.push({ name: file.name, content: content.slice(0, 12000) });
    }
    setCompetitorFiles((prev) => [...prev, ...loaded].slice(0, 6));
    e.target.value = "";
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
          includeMisc5,
          includeInfra10,
          includeLabor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Erro ao analisar proposta do concorrente.");
        return;
      }
      setCompetitorAnalysis(data.analysis);
    } finally {
      setAnalyzingCompetitor(false);
    }
  }

  function applyCompetitorAnalysis() {
    if (!competitorAnalysis) return;
    const generated = analysisToProposalItems(competitorAnalysis);
    setObjective("projeto");
    setDocType("completa");
    setItems(generated);
    setBriefing(
      `Análise competitiva aplicada (${competitorAnalysis.scopes.join(", ")}). ${competitorAnalysis.summary}`
    );
    setParseFeedback(
      `${generated.length} itens importados da análise competitiva (incluindo indiretos selecionados).`
    );
  }

  const effectiveItems: ProposalItem[] =
    objective === "manutencao"
      ? [
          {
            id: "maintenance-plan",
            kind: "servico",
            desc: "Manutenção mensal preventiva e corretiva",
            spec: `${preventivesPerMonth} preventiva(s)/mês · ${correctivesPerMonth} corretiva(s)/mês · resposta em ${slaHours} h úteis`,
            unit: "mês",
            qty: 12,
            price: monthlyPrice,
          },
          ...items,
        ]
      : items;

  const subtotal = effectiveItems.reduce((sum, i) => sum + i.qty * i.price, 0);
  const total = subtotal * (1 - (Number(discountPct) || 0) / 100);

  const filteredCatalog = catalog.filter((c) => {
    if (!catalogSearch.trim()) return true;
    const q = catalogSearch.toLowerCase();
    return (
      c.description.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    );
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) {
      alert("Informe o nome do cliente.");
      return;
    }
    setSaving(true);
    try {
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
          discountPct,
          items: effectiveItems,
          paymentTerms,
          deliveryTime,
          warranty,
          artIncluded,
          briefing,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Erro ao gerar proposta");
        return;
      }
      const data = await res.json();
      router.push(`/propostas/${data.proposal.id}`);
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

      {/* Quick 60s Shortcuts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-mono mr-1 text-signal">Atalhos 60s:</span>
        <button type="button" onClick={() => applyQuickPreset("cftv8")} className="btn py-1.5 text-xs">
          Kit CFTV IP 8 câmeras
        </button>
        <button type="button" onClick={() => applyQuickPreset("acesso")} className="btn py-1.5 text-xs">
          Controle de Acesso Facial
        </button>
        <button type="button" onClick={() => applyQuickPreset("manutencao")} className="btn py-1.5 text-xs">
          Plano Manutenção Mensal
        </button>
        <button type="button" onClick={() => applyQuickPreset("visita")} className="btn py-1.5 text-xs">
          Visita / Configuração Avulsa
        </button>
      </div>

      {/* Step 1: Objective & Format */}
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
                onClick={() => setDocType(f.id as "simples" | "completa" | "produtos_servicos")}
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

        {/* WhatsApp / Free text briefing analyzer */}
        <div className="rounded-xl border border-signal/25 bg-navy/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="label-mono text-signal">Briefing livre do WhatsApp / Concorrente</div>
              <p className="mt-0.5 text-xs text-steel">
                Cole o pedido do cliente ou escopo técnico para extrair equipamentos automaticamente.
              </p>
            </div>
            <button type="button" onClick={analyzeBriefing} className="btn py-1.5 text-xs">
              <Sparkles className="h-3.5 w-3.5 text-signal" />
              Extrair itens do texto
            </button>
          </div>
          <textarea
            rows={3}
            value={briefing}
            onChange={(e) => setBriefing(e.target.value)}
            placeholder="Ex: Condomínio precisa de 8 câmeras IP PoE, 1 NVR 32 canais, 1 switch PoE e leitor facial na portaria..."
            className="field mt-3 text-xs"
          />
          {parseFeedback && (
            <p className="mt-2 text-xs text-armed">{parseFeedback}</p>
          )}
        </div>

        {/* Inteligência Competitiva · até 6 arquivos */}
        <div className="rounded-xl border border-network/40 bg-abyss2/80 p-4 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="label-mono text-signal">Inteligência competitiva</span>
                <span className="chip border-signal/35 bg-signal/10 text-signal">
                  até 6 arquivos ({competitorFiles.length}/6)
                </span>
              </div>
              <h3 className="mt-1 font-display text-base font-semibold text-white">
                Analisar propostas do concorrente
              </h3>
              <p className="mt-0.5 text-xs text-steel">
                O sistema lê equipamentos, quantidades e valores, separa os escopos (CFTV IP,
                Controle de Acesso, Rede e Infraestrutura, Energia), cruza com seu catálogo ERP e
                calcula custos indiretos.
              </p>
            </div>
            <label className="btn cursor-pointer py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5 text-signal" />
              Anexar arquivos (.txt, .csv, .pdf)
              <input
                type="file"
                multiple
                accept=".txt,.csv,.md,.json,.pdf"
                onChange={handleCompetitorFileUpload}
                className="hidden"
              />
            </label>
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
            rows={4}
            value={competitorText}
            onChange={(e) => setCompetitorText(e.target.value)}
            placeholder={`Cole linhas do orçamento concorrente (uma por linha). Exemplo:\n8 un Câmera IP 2 MP VIP 1230 B FC+ R$ 520,00\n1 un GRAVADOR NVD 3032 R$ 1.890,00\n1 un DISCO RIGIDO 8TB WD84PURZ R$ 1.150,00\n1 un SWITCH 10 PORTAS POE+ S1110G-PA R$ 980,00`}
            className="field font-mono text-[11.5px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-silver">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeMisc5}
                  onChange={(e) => setIncludeMisc5(e.target.checked)}
                  className="accent-signal"
                />
                Miscelâneas (5%)
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeInfra10}
                  onChange={(e) => setIncludeInfra10(e.target.checked)}
                  className="accent-signal"
                />
                Infraestrutura seca (10%)
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeLabor}
                  onChange={(e) => setIncludeLabor(e.target.checked)}
                  className="accent-signal"
                />
                Mão de obra técnica
              </label>
            </div>

            <button
              type="button"
              disabled={analyzingCompetitor}
              onClick={runCompetitorAnalysis}
              className="btn btn-primary py-1.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzingCompetitor ? "Analisando..." : "Analisar e comparar com catálogo"}
            </button>
          </div>

          {competitorAnalysis && (
            <div className="space-y-3 rounded-xl border border-signal/35 bg-navy/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">
                    {competitorAnalysis.summary}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-steel">
                    Motor: {competitorAnalysis.model} · Escopos:{" "}
                    {competitorAnalysis.scopes.join(" · ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyCompetitorAnalysis}
                  className="btn btn-primary py-1.5 text-xs"
                >
                  Aplicar itens na proposta →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-line/60 bg-abyss2/80 p-2.5">
                  <div className="label-mono text-[8.5px]">Referência concorrente</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-silver">
                    {formatReais(competitorAnalysis.competitorTotal)}
                  </div>
                </div>
                <div className="rounded-lg border border-signal/35 bg-signal/[0.06] p-2.5">
                  <div className="label-mono text-[8.5px] text-signal">Projeção Cipriano</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-white">
                    {formatReais(competitorAnalysis.ourProjectedTotal)}
                  </div>
                </div>
                <div className="rounded-lg border border-line/60 bg-abyss2/80 p-2.5">
                  <div className="label-mono text-[8.5px]">Diferença competitiva</div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-bold ${
                      competitorAnalysis.savingsVsCompetitor >= 0 ? "text-armed" : "text-amber"
                    }`}
                  >
                    {competitorAnalysis.savingsVsCompetitor >= 0 ? "-" : "+"}
                    {formatReais(Math.abs(competitorAnalysis.savingsVsCompetitor))}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto scroll-thin">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-line/60 font-mono text-[9.5px] uppercase text-steel">
                      <th className="pb-1.5 pr-2">Escopo</th>
                      <th className="pb-1.5 pr-2">Item</th>
                      <th className="pb-1.5 pr-2 text-center">Qtd</th>
                      <th className="pb-1.5 pr-2 text-right">Concorrente</th>
                      <th className="pb-1.5 text-right">Cipriano</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/30">
                    {competitorAnalysis.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-1.5 pr-2">
                          <span className="chip">{it.scope}</span>
                        </td>
                        <td className="py-1.5 pr-2 text-white">
                          {it.description}{" "}
                          {it.matchedCatalogCode && (
                            <span className="font-mono text-[10px] text-armed">
                              [{it.matchedCatalogCode}]
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 pr-2 text-center font-mono">{it.qty}</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-steel">
                          {formatReais(it.competitorUnitPrice * it.qty)}
                        </td>
                        <td className="py-1.5 text-right font-mono font-semibold text-signal">
                          {formatReais(it.ourUnitPrice * it.qty)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Step 2: Client & Items */}
      <section className="card space-y-5 p-5 sm:p-6">
        <div>
          <p className="label-mono text-signal">Etapa 2 · cliente e itens</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-white">
            Dados do cliente e planilha comercial
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <label className="label-mono mb-1.5 block">Selecionar cliente cadastrado</label>
            <select
              value={selectedClientId}
              onChange={(e) => handleSelectClient(e.target.value)}
              className="field"
            >
              <option value="">— Digitar manualmente ou escolher —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-mono mb-1.5 block">Nome / Razão social *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nome do condomínio ou empresa"
              className="field"
            />
          </div>

          <div>
            <label className="label-mono mb-1.5 block">Contato / Decisor</label>
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Síndico, gestor ou responsável"
              className="field"
            />
          </div>

          <div>
            <label className="label-mono mb-1.5 block">E-mail do cliente</label>
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="contato@cliente.com.br"
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label-mono mb-1.5 block">Local de instalação / endereço</label>
            <input
              type="text"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              placeholder="Endereço completo da obra ou condomínio"
              className="field"
            />
          </div>
        </div>

        {objective === "manutencao" && (
          <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-signal/30 bg-signal/[0.05] p-4 sm:grid-cols-4">
            <div>
              <label className="label-mono mb-1 block">Mensalidade (R$)</label>
              <input
                type="number"
                step="0.01"
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                className="field"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Preventivas / mês</label>
              <input
                type="number"
                value={preventivesPerMonth}
                onChange={(e) => setPreventivesPerMonth(Number(e.target.value))}
                className="field"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">Corretivas / mês</label>
              <input
                type="number"
                value={correctivesPerMonth}
                onChange={(e) => setCorrectivesPerMonth(Number(e.target.value))}
                className="field"
              />
            </div>
            <div>
              <label className="label-mono mb-1 block">SLA resposta (h úteis)</label>
              <input
                type="number"
                value={slaHours}
                onChange={(e) => setSlaHours(Number(e.target.value))}
                className="field"
              />
            </div>
          </div>
        )}

        {/* Catalog Quick Picker */}
        <div className="rounded-xl border border-line/70 bg-abyss2/60 p-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="label-mono">Adicionar do catálogo ERP ({catalog.length} itens)</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filtrar catálogo..."
                className="field w-56 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => addBlankItem("servico")}
                className="btn py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Serviço avulso
              </button>
            </div>
          </div>

          <div className="mt-3 grid max-h-48 grid-cols-1 gap-2 overflow-y-auto scroll-thin md:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.slice(0, 12).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => addCatalogItem(c)}
                className="flex items-center justify-between gap-2 rounded-lg border border-line/60 bg-navy/50 px-3 py-2 text-left transition hover:border-signal/60"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-signal">{c.code}</div>
                  <div className="truncate text-xs font-medium text-white">{c.description}</div>
                </div>
                <div className="shrink-0 font-mono text-xs text-armed">
                  {formatBRL(c.priceCents)}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Items */}
        {effectiveItems.length > 0 && (
          <div className="space-y-2.5">
            <div className="label-mono">Itens incluídos ({effectiveItems.length})</div>
            {effectiveItems.map((item, idx) => {
              const isAutoMaint = objective === "manutencao" && idx === 0;
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-line/70 bg-navy/40 p-3 sm:grid-cols-[minmax(0,1fr)_80px_120px_auto]"
                >
                  <div>
                    <input
                      type="text"
                      disabled={isAutoMaint}
                      value={item.desc}
                      onChange={(e) => {
                        const realIdx = objective === "manutencao" ? idx - 1 : idx;
                        setItems((prev) =>
                          prev.map((x, i) => (i === realIdx ? { ...x, desc: e.target.value } : x))
                        );
                      }}
                      className="field py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      disabled={isAutoMaint}
                      value={item.spec}
                      onChange={(e) => {
                        const realIdx = objective === "manutencao" ? idx - 1 : idx;
                        setItems((prev) =>
                          prev.map((x, i) => (i === realIdx ? { ...x, spec: e.target.value } : x))
                        );
                      }}
                      placeholder="Especificação técnica"
                      className="field mt-1.5 py-1 text-[11px] text-steel"
                    />
                  </div>
                  <div>
                    <label className="label-mono block text-[8px]">Qtd ({item.unit})</label>
                    <input
                      type="number"
                      min={1}
                      disabled={isAutoMaint}
                      value={item.qty}
                      onChange={(e) => {
                        const realIdx = objective === "manutencao" ? idx - 1 : idx;
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === realIdx ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x
                          )
                        );
                      }}
                      className="field mt-1 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono block text-[8px]">Unitário (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={isAutoMaint}
                      value={item.price}
                      onChange={(e) => {
                        const realIdx = objective === "manutencao" ? idx - 1 : idx;
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === realIdx ? { ...x, price: Number(e.target.value) } : x
                          )
                        );
                      }}
                      className="field mt-1 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                    <span className="font-mono text-xs font-semibold text-white">
                      {formatReais(item.qty * item.price)}
                    </span>
                    {!isAutoMaint && (
                      <button
                        type="button"
                        onClick={() => {
                          const realIdx = objective === "manutencao" ? idx - 1 : idx;
                          setItems((prev) => prev.filter((_, i) => i !== realIdx));
                        }}
                        className="text-steel hover:text-alarm"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 3: Commercial Terms & Submit */}
      <section className="card space-y-5 p-5 sm:p-6">
        <div>
          <p className="label-mono text-signal">Etapa 3 · condições e emissão</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-white">
            Condições comerciais e fechamento
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label className="label-mono mb-1.5 block">Validade (dias)</label>
            <input
              type="number"
              value={validityDays}
              onChange={(e) => setValidityDays(Number(e.target.value))}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1.5 block">Desconto comercial (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value))}
              className="field"
            />
          </div>
          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-abyss2/80 px-3.5 py-2.5 text-xs text-silver">
              <input
                type="checkbox"
                checked={artIncluded}
                onChange={(e) => setArtIncluded(e.target.checked)}
                className="accent-signal"
              />
              Incluir ART CREA-SP no escopo
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="label-mono mb-1.5 block">Condições de pagamento</label>
            <input
              type="text"
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className="field"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label-mono mb-1.5 block">Prazo de entrega / execução</label>
            <input
              type="text"
              value={deliveryTime}
              onChange={(e) => setDeliveryTime(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label className="label-mono mb-1.5 block">Garantia</label>
            <input
              type="text"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              className="field"
            />
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-line/60 pt-5 sm:flex-row sm:items-center">
          <div>
            <div className="label-mono">Total estimado da proposta</div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="font-display text-2xl font-bold text-signal">
                {formatReais(total)}
              </span>
              {discountPct > 0 && (
                <span className="font-mono text-xs text-steel line-through">
                  {formatReais(subtotal)}
                </span>
              )}
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn btn-primary px-6 py-3 text-sm">
            {saving ? "Gerando proposta..." : "Gerar proposta com timbrado A4"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </form>
  );
}
