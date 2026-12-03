"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  ArrowLeft,
  Download,
  Printer,
  Trash2,
  Plus,
  Check,
  Copy,
  RefreshCw,
  FileSignature,
  ClipboardCheck,
  Archive,
  Wrench,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Package,
  X,
  Search,
} from "lucide-react";
import { LetterheadDoc, type LetterheadSettings } from "@/components/LetterheadDoc";
import { CatalogPickerRow } from "@/components/CatalogPickerRow";
import { SortableProposalRow } from "@/components/SortableProposalRow";
import {
  formatBRL,
  formatReais,
  formatDateBR,
  formatShortDateTimeBR,
  PROPOSAL_STAGES,
  getStageMeta,
  addDays,
  calcSalePriceFromCost,
} from "@/lib/format";
import { READY_BLOCK_LIBRARY, DEFAULT_MATRIX_ROWS } from "@/lib/clauses";
import { matchesQuery, findCatalogMatch } from "@/lib/search";
import {
  buildScopeGroups,
  defaultScopeOf,
  duplicateProposalItem,
  insertProposalItem,
  moveProposalItem,
  replaceProposalItem,
  PROPOSAL_SEGMENTS,
} from "@/lib/proposal-items";
import type { ProposalItem, ProposalSection, ProposalImage } from "@/db/schema";

function newProposalItemId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `item-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface ProposalDetail {
  id: string;
  number: string;
  type: string;
  status: string;
  archived: boolean;
  revision: number;
  clientId: string | null;
  clientName: string;
  contact: string;
  clientEmail: string;
  site: string;
  issuedAt: string;
  validityDays: number;
  discountPct: number;
  markupPct: number;
  bdiPct: number;
  items: ProposalItem[];
  sections: ProposalSection[];
  paymentTerms: string;
  entryPct: number;
  installments: number;
  deliveryTime: string;
  warranty: string;
  artIncluded: boolean;
  images: ProposalImage[];
  subtotalCents: number;
  totalCents: number;
  briefing: string | null;
  nextActionAt: string | null;
  nextActionNote: string | null;
  lossReason: string | null;
}

interface RevisionRow {
  id: string;
  number: string;
  revision: number;
  status: string;
  totalCents: number;
  issuedAt: string;
}

interface LinkedContract {
  id: string;
  title: string;
  status: string;
  documentRevision: number;
}

interface CatalogOption {
  id: string;
  code: string;
  kind: string;
  category: string;
  segment: string;
  brand: string | null;
  model: string | null;
  description: string;
  spec: string;
  unit: string;
  supplierPriceCents: number;
  priceCents: number;
  warranty: string | null;
  leadTime: string | null;
  imageUrl: string | null;
}

function renderFormattedBody(body: string) {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (line.startsWith("• ") || line.startsWith("- ")) {
          return (
            <div key={i} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-700">
              <span className="mt-0.5 font-mono text-[10px] text-[#005e70]">▸</span>
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        return (
          <p key={i} className="text-[11.5px] leading-relaxed text-slate-700">
            {line}
          </p>
        );
      })}
    </div>
  );
}

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [proposal, setProposal] = useState<ProposalDetail | null>(null);
  const [revisions, setRevisions] = useState<RevisionRow[]>([]);
  const [linkedContracts, setLinkedContracts] = useState<LinkedContract[]>([]);
  const [settings, setSettings] = useState<LetterheadSettings | null>(null);
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<"documento" | "itens" | "imagens" | "crm">("documento");
  const [toast, setToast] = useState("");
  const [rewritingId, setRewritingId] = useState<string | null>(null);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [refreshingCatalog, setRefreshingCatalog] = useState(false);

  // Seletor do catálogo: inclusão independente ou substituição de uma linha existente.
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [replacementItemId, setReplacementItemId] = useState<string | null>(null);
  const [catalogScope, setCatalogScope] = useState("__product__");
  const [customCatalogScope, setCustomCatalogScope] = useState("");
  const [catalogStatus, setCatalogStatus] = useState("");
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Image input
  const [newImgUrl, setNewImgUrl] = useState("");
  const [newImgCaption, setNewImgCaption] = useState("");

  // Add custom product (not in catalog) directly into a segment on the proposal
  const [customOpen, setCustomOpen] = useState(false);
  const [customScope, setCustomScope] = useState("CFTV IP");
  const [customScopeOther, setCustomScopeOther] = useState("");
  const [customKind, setCustomKind] = useState<"equipamento" | "servico" | "material">("equipamento");
  const [customDesc, setCustomDesc] = useState("");
  const [customSpec, setCustomSpec] = useState("");
  const [customUnit, setCustomUnit] = useState("un");
  const [customQty, setCustomQty] = useState(1);
  const [customCost, setCustomCost] = useState(0);
  const [customSaveToCatalog, setCustomSaveToCatalog] = useState(false);
  const [addingCustom, setAddingCustom] = useState(false);

  // Quantidade a adicionar por produto no seletor do catálogo
  const [catalogQty, setCatalogQty] = useState<Record<string, number>>({});
  const [openCatalogDetail, setOpenCatalogDetail] = useState<string | null>(null);

  // Geração de proposta de manutenção mensal a partir desta proposta
  const [maintOpen, setMaintOpen] = useState(false);
  const [maintMonthly, setMaintMonthly] = useState(2500);
  const [maintPreventives, setMaintPreventives] = useState(1);
  const [maintCorrectives, setMaintCorrectives] = useState(1);
  const [maintSla, setMaintSla] = useState(72);
  const [maintInventory, setMaintInventory] = useState("");
  const [generatingMaint, setGeneratingMaint] = useState(false);

  // Aviso de sincronização em tempo real com o catálogo
  const [catalogSyncNotice, setCatalogSyncNotice] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/proposals/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/catalog").then((r) => r.json()),
    ]).then(([pData, sData, cData]) => {
      if (pData?.proposal) {
        setProposal({
          ...pData.proposal,
          markupPct: pData.proposal.markupPct ?? 30,
          bdiPct: pData.proposal.bdiPct ?? 0,
          entryPct: pData.proposal.entryPct ?? 40,
          installments: pData.proposal.installments ?? 3,
          images: Array.isArray(pData.proposal.images) ? pData.proposal.images : [],
        });
        setRevisions(pData.revisions ?? []);
        setLinkedContracts(pData.linkedContracts ?? []);
      }
      if (sData?.settings) setSettings(sData.settings);
      if (cData?.items) setCatalog(cData.items);
    });
  }, [id]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  function updateField<K extends keyof ProposalDetail>(key: K, val: ProposalDetail[K]) {
    setProposal((prev) => (prev ? { ...prev, [key]: val } : prev));
    setDirty(true);
  }

  function openCatalogForAdd(scope?: string) {
    setReplacementItemId(null);
    setCatalogScope(scope ?? "__product__");
    setCustomCatalogScope("");
    setCatalogStatus("");
    setCatalogQuery("");
    setCatalogQty({});
    setOpenCatalogDetail(null);
    setCatalogOpen(true);
  }

  function openCatalogForReplacement(item: ProposalItem) {
    setReplacementItemId(item.id);
    setCatalogStatus("");
    setCatalogQuery("");
    setCatalogQty({});
    setOpenCatalogDetail(null);
    setCatalogOpen(true);
  }

  function closeCatalog() {
    setCatalogOpen(false);
    setReplacementItemId(null);
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveDragId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragId(null);
    if (!proposal || !event.over || event.active.id === event.over.id) return;

    const activeRect = event.active.rect.current.translated;
    const targetRect = event.over.rect;
    const placement = activeRect
      ? activeRect.top + activeRect.height / 2 >= targetRect.top + targetRect.height / 2
        ? "after"
        : "before"
      : event.delta.y >= 0 ? "after" : "before";
    const reordered = moveProposalItem(
      proposal.items,
      String(event.active.id),
      String(event.over.id),
      placement
    );
    if (reordered !== proposal.items) {
      updateField("items", reordered);
      notify("Produto movido. Salve a proposta para manter a nova ordem.");
    }
  }

  function updateSection(idx: number, patch: Partial<ProposalSection>) {
    if (!proposal) return;
    const next = [...proposal.sections];
    next[idx] = { ...next[idx], ...patch };
    updateField("sections", next);
  }

  function moveSection(idx: number, dir: -1 | 1) {
    if (!proposal) return;
    const target = idx + dir;
    if (target < 0 || target >= proposal.sections.length) return;
    const next = [...proposal.sections];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateField("sections", next);
  }

  async function handleSave(override?: Partial<ProposalDetail>) {
    if (!proposal) return;
    setSaving(true);
    try {
      const payload = { ...proposal, ...override };
      const res = await fetch(`/api/proposals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const d = await res.json();
        setProposal({
          ...d.proposal,
          markupPct: d.proposal.markupPct ?? 30,
          bdiPct: d.proposal.bdiPct ?? 0,
          entryPct: d.proposal.entryPct ?? 40,
          installments: d.proposal.installments ?? 3,
          images: Array.isArray(d.proposal.images) ? d.proposal.images : [],
        });
        setDirty(false);
        notify("Alterações salvas com sucesso.");
      } else {
        notify("Não foi possível salvar. As alterações continuam no editor; tente novamente.");
      }
    } catch {
      notify("Falha de conexão ao salvar. As alterações continuam no editor; tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClone(action: "duplicate" | "revision") {
    const res = await fetch(`/api/proposals/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/propostas/${d.proposal.id}`);
    }
  }

  async function handleGenerateContract() {
    if (!proposal) return;
    const isMaint = proposal.items.some((i) => i.desc.toLowerCase().includes("manutenção"));
    const monthlyCents = isMaint ? Math.round((proposal.items[0]?.price ?? 0) * 100) : 0;
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        proposalId: proposal.id,
        proposalNumber: proposal.number,
        proposalRevision: proposal.revision,
        contractKind: isMaint ? "manutencao" : "fornecimento",
        monthlyCents,
        contractValueCents: proposal.totalCents,
        description: proposal.briefing || `Contrato vinculado à proposta ${proposal.number}`,
      }),
    });
    if (res.ok) {
      notify("Minuta de contrato gerada! Abrindo Contratos...");
      router.push("/contratos");
    }
  }

  async function handleGenerateHandover() {
    if (!proposal) return;
    const res = await fetch("/api/handover-terms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposalId: proposal.id,
        proposalNumber: proposal.number,
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        contact: proposal.contact,
        site: proposal.site,
      }),
    });
    if (res.ok) {
      notify("Termo de entrega gerado! Redirecionando...");
      router.push("/termos");
    }
  }

  async function handleGenerateOs() {
    if (!proposal) return;
    const serviceTotalCents = Math.round(
      proposal.items
        .filter((i) => i.kind === "servico")
        .reduce((s, i) => s + i.qty * i.price, 0) * 100
    );
    const res = await fetch("/api/service-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: proposal.clientId,
        clientName: proposal.clientName,
        contact: proposal.contact,
        email: proposal.clientEmail,
        site: proposal.site,
        kind: "instalacao",
        priority: "normal",
        description: proposal.briefing || `Execução técnica referente à proposta ${proposal.number}`,
        laborCents: serviceTotalCents || proposal.totalCents,
        originProposalId: proposal.id,
        originProposalNumber: proposal.number,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/os/${d.serviceOrder.id}`);
    }
  }

  async function handleRewriteSection(idx: number) {
    if (!proposal) return;
    const sec = proposal.sections[idx];
    setRewritingId(sec.id);
    try {
      const res = await fetch("/api/ai/rewrite-section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          section: sec,
          clientName: proposal.clientName,
          site: proposal.site,
          items: proposal.items,
          totalReais: totalReais,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        updateSection(idx, { body: d.body });
        notify(`Bloco "${sec.title}" reescrito (${d.model}).`);
      }
    } finally {
      setRewritingId(null);
    }
  }

  async function handleReanalyzeProposal() {
    if (!proposal) return;
    setReanalyzing(true);
    try {
      const res = await fetch("/api/ai/rewrite-section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "reanalyze",
          sections: proposal.sections,
          clientName: proposal.clientName,
          site: proposal.site,
          items: proposal.items,
          totalReais: totalReais,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        updateField("sections", d.sections);
        notify(`Proposta reanalisada com os itens atuais (${d.model}). Preços mantidos.`);
      }
    } finally {
      setReanalyzing(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Excluir permanentemente esta proposta?")) return;
    const res = await fetch(`/api/proposals/${id}`, { method: "DELETE" });
    if (res.ok) router.push("/propostas");
  }

  function updateGlobalPricing(nextMarkup: number, nextBdi: number, overrideAll = false) {
    if (!proposal) return;
    const updatedItems = proposal.items.map((item) => {
      const baseCost =
        item.cost !== undefined
          ? item.cost
          : Number(
              (
                item.price /
                ((1 + (proposal.markupPct || 0) / 100) * (1 + (proposal.bdiPct || 0) / 100) || 1)
              ).toFixed(2)
            );
      const effectiveMarkup = overrideAll ? nextMarkup : (item.markupPct ?? nextMarkup);
      const effectiveBdi = overrideAll ? nextBdi : (item.bdiPct ?? nextBdi);
      return {
        ...item,
        cost: baseCost,
        markupPct: overrideAll ? null : item.markupPct,
        bdiPct: overrideAll ? null : item.bdiPct,
        price: calcSalePriceFromCost(baseCost, effectiveMarkup, effectiveBdi),
      };
    });
    setProposal((prev) =>
      prev
        ? { ...prev, markupPct: nextMarkup, bdiPct: nextBdi, items: updatedItems }
        : prev
    );
    setDirty(true);
    if (overrideAll) {
      notify(
        `Markup (${nextMarkup}%) e BDI (${nextBdi}%) aplicados em massa a todos os ${updatedItems.length} itens.`
      );
    }
  }

  /** Aplica os valores/imagens atuais do catálogo aos itens correspondentes da proposta. */
  function applyCatalogSnapshot(
    prev: ProposalDetail | null,
    catalogItems: CatalogOption[]
  ): { next: ProposalDetail | null; changed: number; addedMatches: number } {
    if (!prev || catalogItems.length === 0) return { next: prev, changed: 0, addedMatches: 0 };

    let changed = 0;
    let addedMatches = 0;
    const nextItems = prev.items.map((item) => {
      const cat = findCatalogMatch(item, catalogItems);
      if (!cat) return item;

      const baseCost = Number(
        ((cat.supplierPriceCents || cat.priceCents) / 100).toFixed(2)
      );
      const m = item.markupPct ?? prev.markupPct ?? 30;
      const b = item.bdiPct ?? prev.bdiPct ?? 0;
      const newPrice = calcSalePriceFromCost(baseCost, m, b);
      const newDesc = cat.description || item.desc;
      const newSpec = cat.spec || item.spec;
      const newUnit = cat.unit || item.unit;
      const newImg = cat.imageUrl || item.imageUrl || null;
      const newCatalogId = item.catalogId ?? cat.id;

      const differs =
        baseCost !== (item.cost ?? -1) ||
        newPrice !== item.price ||
        newDesc !== item.desc ||
        newSpec !== item.spec ||
        newUnit !== item.unit ||
        newImg !== item.imageUrl ||
        newCatalogId !== item.catalogId;

      if (!differs) return item;
      changed += 1;
      if (!item.catalogId) addedMatches += 1;

      return {
        ...item,
        catalogId: newCatalogId,
        desc: newDesc,
        spec: newSpec,
        unit: newUnit,
        imageUrl: newImg,
        cost: baseCost,
        price: newPrice,
      };
    });

    return {
      next: changed > 0 ? { ...prev, items: nextItems } : prev,
      changed,
      addedMatches,
    };
  }

  /** Sincroniza custo, descrição e imagem dos itens com o Catálogo ERP (botão manual). */
  async function handleRefreshFromCatalog() {
    if (!proposal) return;
    setRefreshingCatalog(true);
    try {
      const res = await fetch("/api/catalog");
      const data = await res.json();
      const catalogItems: CatalogOption[] = data.items ?? [];
      if (catalogItems.length > 0) setCatalog(catalogItems);

      const { next, changed, addedMatches } = applyCatalogSnapshot(proposal, catalogItems);

      if (changed > 0) {
        setProposal(next);
        setDirty(true);
        setCatalogSyncNotice(
          `${changed} item(ns) atualizado(s) a partir do catálogo` +
            (addedMatches > 0 ? ` (${addedMatches} vinculado(s) automaticamente)` : "") +
            "."
        );
        notify(
          `${changed} item(ns) sincronizado(s) com o catálogo — custo, descrição, unidade e imagem atualizados.`
        );
      } else {
        notify(
          "Valores já estão atualizados — nenhuma diferença encontrada em relação ao catálogo ERP."
        );
      }
    } finally {
      setRefreshingCatalog(false);
    }
  }

  /** Sincronização em tempo real: o catálogo alterado reflite na proposta automaticamente. */
  useEffect(() => {
    let cancelled = false;

    async function syncCatalog(silent: boolean) {
      try {
        const res = await fetch("/api/catalog");
        const data = await res.json();
        const fresh: CatalogOption[] = data.items ?? [];
        if (cancelled || fresh.length === 0) return;

        setCatalog(fresh);
        setProposal((prev) => {
          if (!prev) return prev;
          const { next, changed, addedMatches } = applyCatalogSnapshot(prev, fresh);
          if (changed > 0) {
            setDirty(true);
            if (!silent) {
              setCatalogSyncNotice(
                `Catálogo atualizado: ${changed} item(ns) recalculado(s)` +
                  (addedMatches > 0 ? ` · ${addedMatches} item(ns) vinculado(s)` : "") +
                  " em tempo real."
              );
            }
          }
          return next;
        });
      } catch {
        // ignora falhas de rede momentâneas
      }
    }

    syncCatalog(true);
    const timer = window.setInterval(() => syncCatalog(false), 20000);
    const onFocus = () => syncCatalog(false);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /** Alternativa pelas setas: move apenas dentro do mesmo segmento. */
  function moveItem(item: ProposalItem, dir: -1 | 1) {
    if (!proposal) return;
    const group = buildScopeGroups(proposal.items).find((candidate) => candidate.scope === defaultScopeOf(item));
    const index = group?.items.findIndex((row) => row.item.id === item.id) ?? -1;
    const neighbor = group?.items[index + dir]?.item;
    if (!neighbor) return;
    updateField(
      "items",
      moveProposalItem(proposal.items, item.id, neighbor.id, dir === -1 ? "before" : "after")
    );
  }

  function duplicateItem(item: ProposalItem) {
    if (!proposal) return;
    const next = duplicateProposalItem(proposal.items, item.id, newProposalItemId());
    updateField("items", next);
    notify("Item duplicado em uma nova linha. Salve a proposta para manter a alteração.");
  }

  /** Reordena um segmento inteiro (bloco de produtos) na proposta. */
  function moveSegment(scope: string, dir: -1 | 1) {
    if (!proposal) return;
    const groups = buildScopeGroups(proposal.items).map((g) => g.items.map((x) => x.item));
    const names = buildScopeGroups(proposal.items).map((g) => g.scope);
    const i = names.indexOf(scope);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= names.length) return;
    [groups[i], groups[j]] = [groups[j], groups[i]];
    updateField("items", groups.flat());
    notify(`Segmento "${scope}" movido para cima.`);
  }

  /** Gera uma proposta de manutenção mensal a partir dos equipamentos desta proposta. */
  async function handleGenerateMaintenance() {
    if (!proposal) return;
    setGeneratingMaint(true);
    try {
      const equipList = proposal.items
        .filter((it) => it.kind !== "servico")
        .map((it) => `${it.qty} ${it.unit} ${it.desc}`)
        .join(", ");

      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "completa",
          isMaintenance: true,
          clientId: proposal.clientId,
          clientName: proposal.clientName,
          contact: proposal.contact,
          clientEmail: proposal.clientEmail,
          site: proposal.site,
          validityDays: proposal.validityDays,
          entryPct: 0,
          installments: 1,
          items: [
            {
              id: `maintenance-${Date.now().toString(36)}`,
              kind: "servico",
              scope: "Manutenção Mensal",
              auto: "maintenance",
              desc: "Manutenção mensal preventiva e corretiva",
              spec: `${maintPreventives} preventiva(s)/mês · ${maintCorrectives} corretiva(s)/mês · resposta em ${maintSla} h úteis`,
              unit: "mês",
              qty: 12,
              price: maintMonthly,
            },
          ],
          paymentTerms: "Mensalidade via boleto bancário ou PIX corporativo",
          deliveryTime: "Início imediato após assinatura do contrato de manutenção",
          warranty: "Garantia técnica de execução durante toda a vigência contratual",
          preventivesPerMonth: maintPreventives,
          correctivesPerMonth: maintCorrectives,
          slaHours: maintSla,
          inventory:
            maintInventory.trim() ||
            equipList ||
            "Sistemas de CFTV IP, controle de acesso, rede e energia existentes no local.",
          briefing: `Plano de manutenção mensal derivado da proposta ${proposal.number}.`,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Erro ao gerar proposta de manutenção.");
        return;
      }
      const d = await res.json();
      notify(`Proposta de manutenção ${d.proposal.number} gerada com o cabeçalho oficial!`);
      router.push(`/propostas/${d.proposal.id}`);
    } finally {
      setGeneratingMaint(false);
    }
  }

  function updateItemPricing(
    idx: number,
    patch: { cost?: number; markupPct?: number | null; bdiPct?: number | null }
  ) {
    if (!proposal) return;
    const next = [...proposal.items];
    const current = next[idx];
    const nextCost =
      patch.cost !== undefined
        ? Math.max(0, patch.cost)
        : current.cost !== undefined
          ? current.cost
          : current.price;
    const nextMarkup = patch.markupPct !== undefined ? patch.markupPct : current.markupPct;
    const nextBdi = patch.bdiPct !== undefined ? patch.bdiPct : current.bdiPct;
    const effMarkup = nextMarkup ?? proposal.markupPct ?? 30;
    const effBdi = nextBdi ?? proposal.bdiPct ?? 0;

    next[idx] = {
      ...current,
      cost: nextCost,
      markupPct: nextMarkup,
      bdiPct: nextBdi,
      price: calcSalePriceFromCost(nextCost, effMarkup, effBdi),
    };
    updateField("items", next);
  }

  async function handleAddCustomProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!proposal || !customDesc.trim()) return;
    setAddingCustom(true);
    try {
      const resolvedScope =
        customScope === "__other__"
          ? customScopeOther.trim() || "Geral"
          : customScope;
      const salePrice = calcSalePriceFromCost(
        customCost,
        proposal.markupPct ?? 30,
        proposal.bdiPct ?? 0
      );

      let createdCatalogId: string | null = null;
      if (customSaveToCatalog) {
        const res = await fetch("/api/catalog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: customKind,
            category: resolvedScope.split(" ")[0] || "CFTV",
            segment: resolvedScope,
            description: customDesc.trim(),
            spec: customSpec.trim(),
            unit: customUnit.trim() || "un",
            supplierPriceCents: Math.round(customCost * 100),
          }),
        });
        if (res.ok) {
          const d = await res.json();
          createdCatalogId = d.item?.id ?? null;
          if (d.item) setCatalog((prev) => [...prev, d.item]);
        }
      }

      const newItem: ProposalItem = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        catalogId: createdCatalogId,
        kind: customKind,
        scope: resolvedScope,
        desc: customDesc.trim(),
        spec: customSpec.trim(),
        unit: customUnit.trim() || "un",
        qty: Math.max(1, customQty),
        cost: customCost,
        markupPct: null,
        bdiPct: null,
        price: salePrice,
      };

      updateField("items", [...proposal.items, newItem]);
      setCustomDesc("");
      setCustomSpec("");
      setCustomQty(1);
      setCustomCost(0);
      setCustomSaveToCatalog(false);
      setCustomOpen(false);
      notify(
        `Produto "${newItem.desc}" adicionado ao segmento "${resolvedScope}"${
          createdCatalogId ? " e salvo no Catálogo ERP" : ""
        }.`
      );
    } finally {
      setAddingCustom(false);
    }
  }

  function handlePasteImage(e: React.ClipboardEvent) {
    const file = Array.from(e.clipboardData.items)
      .find((i) => i.type.startsWith("image/"))
      ?.getAsFile();
    if (!file || !proposal) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateField("images", [
          ...proposal.images,
          { id: `img-${Date.now()}`, url: reader.result, caption: "Imagem colada da área de transferência" },
        ]);
        notify("Imagem colada no documento!");
      }
    };
    reader.readAsDataURL(file);
  }

  if (!proposal || !settings) {
    return <div className="card p-8 text-sm text-steel">Carregando proposta...</div>;
  }

  const subtotalReais = proposal.items.reduce((s, i) => s + i.qty * i.price, 0);
  const totalCostReais = proposal.items.reduce((s, i) => {
    const unitCost =
      i.cost !== undefined
        ? i.cost
        : i.price /
          ((1 + (proposal.markupPct || 0) / 100) * (1 + (proposal.bdiPct || 0) / 100) || 1);
    return s + i.qty * unitCost;
  }, 0);
  const discountReais = subtotalReais * ((proposal.discountPct || 0) / 100);
  const totalReais = subtotalReais - discountReais;
  const grossProfitReais = totalReais - totalCostReais;
  const effectiveMarginPct =
    totalReais > 0 ? (grossProfitReais / totalReais) * 100 : 0;
  const entryPct = proposal.entryPct ?? 40;
  const balancePct = Math.max(0, 100 - entryPct);
  const installments = Math.max(1, proposal.installments ?? 3);
  const entryReais = (totalReais * entryPct) / 100;
  const balanceReais = (totalReais * balancePct) / 100;
  const installmentReais = totalReais / installments;
  const stageMeta = getStageMeta(proposal.status);

  // A ordem dos segmentos vem da primeira ocorrência de cada grupo na lista salva.
  const scopeGroups = buildScopeGroups(proposal.items);
  const replacementItem = replacementItemId
    ? proposal.items.find((item) => item.id === replacementItemId) ?? null
    : null;
  const availableCatalogScopes = Array.from(
    new Set([...scopeGroups.map((group) => group.scope), ...PROPOSAL_SEGMENTS])
  );

  const isMaintenanceDoc =
    proposal.sections.some((s) => s.id === "inventario" || s.id === "reajuste") ||
    proposal.items.some((i) => /manuten[cç][aã]o/i.test(i.desc));

  const enabledSections = proposal.sections
    .map((sec, originalIndex) => ({ sec, originalIndex }))
    .filter(({ sec }) => sec.enabled);

  const hasItemsSection = enabledSections.some(({ sec }) => sec.kind === "items");
  const hasTotalsSection = enabledSections.some(({ sec }) => sec.kind === "totals");

  return (
    <div className="space-y-5 pb-16" onPaste={handlePasteImage}>
      {/* Top Action Bar */}
      <div className="no-print card flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/propostas" className="btn px-2.5 py-2">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-signal">{proposal.number}</span>
                <span className="chip">{proposal.type}</span>
                <span className="text-xs text-armed">
                  {dirty ? "• Alterações não salvas" : "Tudo salvo"}
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-lg font-bold text-white">
                {proposal.clientName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleGenerateContract} className="btn py-1.5 text-xs">
              <FileSignature className="h-3.5 w-3.5 text-signal" />
              Gerar contrato (opcional)
            </button>
            <button type="button" onClick={handleGenerateHandover} className="btn py-1.5 text-xs">
              <ClipboardCheck className="h-3.5 w-3.5 text-armed" />
              Termo de entrega
            </button>
            <button type="button" onClick={handleGenerateOs} className="btn py-1.5 text-xs">
              <Wrench className="h-3.5 w-3.5 text-amber" />
              Gerar OS
            </button>
            <button
              type="button"
              onClick={() => {
                const equipList = proposal.items
                  .filter((it) => it.kind !== "servico")
                  .map((it) => `${it.qty} ${it.unit} — ${it.desc}`)
                  .join("\n");
                setMaintInventory(equipList);
                setMaintMonthly(
                  Math.max(
                    350,
                    Math.round(
                      (proposal.items
                        .filter((it) => it.kind !== "servico")
                        .reduce((s, it) => s + it.qty * it.price, 0) /
                        12) *
                        0.12
                    )
                  )
                );
                setMaintOpen(true);
              }}
              className="btn border-armed/40 py-1.5 text-xs text-armed"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Manutenção mensal
            </button>
            <button
              type="button"
              onClick={() => handleClone("duplicate")}
              className="btn py-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </button>
            <button
              type="button"
              onClick={() => handleClone("revision")}
              className="btn py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reformular em nova revisão
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="btn border-alarm/40 py-1.5 text-xs text-alarm hover:border-alarm/70"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir proposta
            </button>
            <button
              type="button"
              onClick={() => handleSave({ archived: !proposal.archived })}
              className="btn py-1.5 text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              {proposal.archived ? "Desarquivar" : "Arquivar"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="btn border-signal/50 py-1.5 text-xs text-white"
            >
              <Check className="h-3.5 w-3.5 text-armed" />
              {saving ? "Salvando..." : "Salvar"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-primary py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar PDF
            </button>
            <button type="button" onClick={() => window.print()} className="btn py-1.5 text-xs">
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </button>
          </div>
        </div>

        {/* Funnel Stage Bar */}
        <div className="flex flex-col justify-between gap-3 border-t border-line/60 pt-3.5 lg:flex-row lg:items-center">
          <div>
            <div className="label-mono mb-2">Etapa do funil</div>
            <div className="flex flex-wrap gap-1.5">
              {PROPOSAL_STAGES.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => handleSave({ status: st.key })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    proposal.status === st.key
                      ? st.badge
                      : "border-line/70 bg-abyss2/60 text-steel hover:text-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11.5px] text-steel">{stageMeta.hint}</p>
          </div>

          <div className="text-left lg:text-right">
            <div className="label-mono">Total</div>
            <div className="font-display text-2xl font-bold text-signal">
              {formatReais(totalReais)}
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-lg border border-armed/40 bg-armed/10 px-3 py-2 text-xs text-armed">
            {toast}
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace: LEFT A4 Document + RIGHT Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* LEFT: Inline-Editable Official A4 Letterhead */}
        <LetterheadDoc
          settings={settings}
          docLabel={
            isMaintenanceDoc
              ? "Plano de manutenção mensal · preventiva e corretiva"
              : proposal.type === "completa"
                ? "Proposta comercial completa"
                : proposal.type === "simples"
                  ? "Proposta comercial simples"
                  : "Orçamento de produtos e serviços"
          }
          docNumber={proposal.number}
          metaLines={[
            `Emissão · ${formatDateBR(proposal.issuedAt)}`,
            `Validade · ${proposal.validityDays} dias`,
            settings.crea,
          ]}
        >
          {/* Client Strip */}
          <div className="cip-strip grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Cliente
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-900">{proposal.clientName}</div>
              {proposal.clientEmail && (
                <div className="text-[11px] text-slate-600">{proposal.clientEmail}</div>
              )}
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Contato
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                {proposal.contact || "—"}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#005e70]">
                Local de instalação
              </div>
              <div className="mt-0.5 text-[11px] text-slate-700">{proposal.site || "—"}</div>
            </div>
          </div>

          {/* All Enabled Sections in Numbered Sequence (01..20) */}
          <div className="mt-6 space-y-6">
            {enabledSections.map(({ sec, originalIndex }, displayIdx) => {
              const numLabel = String(displayIdx + 1).padStart(2, "0");

              return (
                <section key={sec.id} className="cip-sec">
                  <div className="flex items-baseline gap-2.5 border-b border-slate-200 pb-1.5">
                    <span className="font-mono text-xs font-bold text-[#005e70]">{numLabel}</span>
                    <h3 className="font-display text-sm font-bold tracking-tight text-[#04121F]">
                      {sec.title}
                    </h3>
                  </div>

                  {/* Body Text: Editable on Screen, Formatted Bullets on Print */}
                  {sec.kind !== "terms" && (
                    <div className="mt-2.5">
                      <textarea
                        rows={Math.max(2, Math.min(12, sec.body.split("\n").length + 1))}
                        value={sec.body}
                        onChange={(e) => updateSection(originalIndex, { body: e.target.value })}
                        className="no-print w-full resize-y rounded-md border border-transparent bg-transparent p-1.5 text-[11.5px] leading-relaxed text-slate-700 transition hover:border-slate-200 hover:bg-slate-50/70 focus:border-[#005e70] focus:bg-white focus:outline-none"
                      />
                      <div className="hidden print:block">{renderFormattedBody(sec.body)}</div>
                    </div>
                  )}

                  {/* KIND: ITEMS — Scope-grouped Equipment & Services Tables */}
                  {sec.kind === "items" && (
                    <div className="mt-3 space-y-4">
                      {/* Toolbar de sincronização com o Catálogo ERP */}
                      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        {catalogSyncNotice && (
                          <div className="no-print flex w-full items-center justify-between gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] text-emerald-800">
                            <span>{catalogSyncNotice}</span>
                            <button
                              type="button"
                              onClick={() => setCatalogSyncNotice("")}
                              className="font-bold text-emerald-700 hover:text-emerald-900"
                            >
                              ×
                            </button>
                          </div>
                        )}
                        <span className="text-[11px] text-slate-600">
                          Itens vinculados ao Catálogo ERP · sincronize quando atualizar custos no
                          catálogo.
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCatalogForAdd()}
                            className="rounded-lg bg-[#0A192F] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#123054]"
                          >
                            + Catálogo ERP
                          </button>
                          <button
                            type="button"
                            disabled={refreshingCatalog}
                            onClick={handleRefreshFromCatalog}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#005e70] px-3 py-1.5 text-[11px] font-semibold text-[#005e70] transition hover:bg-[#005e70]/10 disabled:opacity-50"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${refreshingCatalog ? "animate-spin" : ""}`} />
                            {refreshingCatalog
                              ? "Atualizando..."
                              : "Atualizar valores do catálogo"}
                          </button>
                        </div>
                      </div>

                      {scopeGroups.length === 0 && (
                        <div className="no-print rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                          <p className="text-xs font-medium text-slate-700">
                            Nenhum equipamento ou serviço adicionado nesta proposta ainda.
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            Escolha itens do catálogo ERP ou acrescente um produto fora do catálogo
                            direto no seu segmento.
                          </p>
                          <div className="mt-3 flex flex-wrap justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openCatalogForAdd()}
                              className="rounded-lg bg-[#0A192F] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#123054]"
                            >
                              + Abrir catálogo
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab("itens");
                                setCustomOpen(true);
                              }}
                              className="rounded-lg border border-[#005e70] px-3 py-1.5 text-[11px] font-semibold text-[#005e70] hover:bg-[#005e70]/10"
                            >
                              + Produto fora do catálogo
                            </button>
                          </div>
                        </div>
                      )}
                      {scopeGroups.length > 0 && (
                        <p className="no-print text-[11px] text-slate-500">
                          Arraste pelo ícone de pontos para colocar o produto em qualquer posição ou outro segmento.
                          Você também pode duplicar ou substituir cada linha. Salve para manter as alterações.
                        </p>
                      )}
                      <DndContext
                        sensors={dragSensors}
                        collisionDetection={closestCorners}
                        onDragStart={handleDragStart}
                        onDragCancel={() => setActiveDragId(null)}
                        onDragEnd={handleDragEnd}
                        accessibility={{
                          screenReaderInstructions: {
                            draggable: "Pressione espaço para selecionar o produto, use as setas para movê-lo e pressione espaço para soltar. Escape cancela.",
                          },
                          announcements: {
                            onDragStart: ({ active }) => `Produto ${proposal.items.find((item) => item.id === active.id)?.desc ?? "selecionado"} pronto para mover.`,
                            onDragOver: ({ over }) => over ? `Sobre ${proposal.items.find((item) => item.id === over.id)?.desc ?? "outro produto"}.` : "Fora de uma posição válida.",
                            onDragEnd: ({ over }) => over ? "Produto solto. Salve a proposta para manter a ordem." : "Produto mantido na posição original.",
                            onDragCancel: () => "Movimentação cancelada.",
                          },
                        }}
                      >
                        <SortableContext
                          items={scopeGroups.flatMap((group) => group.items.map(({ item }) => item.id))}
                          strategy={verticalListSortingStrategy}
                        >
                      {scopeGroups.map((grp) => {
                        const groupSubtotal = grp.items.reduce(
                          (s, { item }) => s + item.qty * item.price,
                          0
                        );
                        return (
                            <div key={grp.scope} className="overflow-x-auto rounded-lg border border-slate-200">
                            <div className="flex items-center justify-between gap-2 bg-[#0A192F] px-3 py-1.5">
                              <span className="font-display text-[11px] font-semibold text-white">
                                {grp.scope}
                              </span>
                              <div className="no-print flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openCatalogForAdd(grp.scope)}
                                  className="mr-1 rounded px-2 py-1 text-[10px] text-cyan-200 transition hover:bg-white/15 hover:text-white"
                                  aria-label={`Adicionar produto ao segmento ${grp.scope}`}
                                >
                                  + produto
                                </button>
                                <button
                                  type="button"
                                  title="Mover segmento para cima"
                                  onClick={() => moveSegment(grp.scope, -1)}
                                  className="rounded px-1.5 py-0.5 text-white/60 transition hover:bg-white/15 hover:text-white"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Mover segmento para baixo"
                                  onClick={() => moveSegment(grp.scope, 1)}
                                  className="rounded px-1.5 py-0.5 text-white/60 transition hover:bg-white/15 hover:text-white"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <table className="cip-table w-full min-w-[680px] border-collapse text-[11px] print:min-w-0">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-100 text-left font-mono text-[9px] uppercase tracking-wider text-slate-600">
                                  <th className="px-2.5 py-2">Descrição / especificação</th>
                                  <th className="px-2 py-2 text-center">Un.</th>
                                  <th className="px-2 py-2 text-center">Qtd.</th>
                                  <th className="px-2.5 py-2 text-right">Unitário</th>
                                  <th className="px-2.5 py-2 text-right">Total</th>
                                  <th className="no-print w-28 px-1 py-2" />
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {grp.items.map(({ item, index }, groupIndex) => (
                                  <SortableProposalRow
                                    key={item.id}
                                    item={item}
                                    canMoveUp={groupIndex > 0}
                                    canMoveDown={groupIndex < grp.items.length - 1}
                                    onQuantityChange={(quantity) => {
                                      const next = [...proposal.items];
                                      next[index] = { ...next[index], qty: quantity };
                                      updateField("items", next);
                                    }}
                                    onPriceChange={(price) => {
                                      const next = [...proposal.items];
                                      next[index] = { ...next[index], price };
                                      updateField("items", next);
                                    }}
                                    onMoveUp={() => moveItem(item, -1)}
                                    onMoveDown={() => moveItem(item, 1)}
                                    onDuplicate={() => duplicateItem(item)}
                                    onReplace={() => openCatalogForReplacement(item)}
                                    onToggleImage={() => {
                                      const next = [...proposal.items];
                                      next[index] = { ...next[index], showImage: item.showImage === false };
                                      updateField("items", next);
                                    }}
                                    onRemove={() =>
                                      updateField("items", proposal.items.filter((row) => row.id !== item.id))
                                    }
                                  />
                                ))}
                              </tbody>
                              <tfoot>
                                <tr className="border-t border-slate-200 bg-slate-50 font-mono text-[10.5px]">
                                  <td colSpan={4} className="px-2.5 py-1.5 text-right text-slate-600">
                                    Subtotal · {grp.scope}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right font-bold text-slate-900">
                                    {formatReais(groupSubtotal)}
                                  </td>
                                  <td className="no-print" />
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        );
                      })}
                        </SortableContext>
                        <DragOverlay className="no-print">
                          {activeDragId ? (
                            <div className="rounded-lg border border-[#00bfd2] bg-white px-4 py-3 text-xs font-semibold text-[#04121F] shadow-xl">
                              {proposal.items.find((item) => item.id === activeDragId)?.desc ?? "Produto"}
                            </div>
                          ) : null}
                        </DragOverlay>
                      </DndContext>
                    </div>
                  )}

                  {/* KIND: TABLE — Editable Responsibility Matrix */}
                  {sec.kind === "table" && (
                    <div className="mt-3">
                      <table className="cip-table w-full border-collapse rounded-lg border border-slate-200 text-[11px]">
                        <thead>
                          <tr className="bg-[#0A192F] text-left font-mono text-[9px] uppercase tracking-wider text-white">
                            <th className="px-2.5 py-2">Frente de trabalho</th>
                            <th className="px-2.5 py-2">Cipriano Tech &amp; Security</th>
                            <th className="px-2.5 py-2">Cliente</th>
                            <th className="no-print w-16 px-2 py-2" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(sec.rows ?? DEFAULT_MATRIX_ROWS).map((row, rIdx) => (
                            <tr key={rIdx}>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={row.label}
                                  onChange={(e) => {
                                    const nextRows = [...(sec.rows ?? DEFAULT_MATRIX_ROWS)];
                                    nextRows[rIdx] = { ...nextRows[rIdx], label: e.target.value };
                                    updateSection(originalIndex, { rows: nextRows });
                                  }}
                                  className="no-print w-full bg-transparent text-[11px] font-medium text-slate-900 focus:outline-none"
                                />
                                <span className="hidden font-medium text-slate-900 print:inline">
                                  {row.label}
                                </span>
                              </td>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={row.cipriano}
                                  onChange={(e) => {
                                    const nextRows = [...(sec.rows ?? DEFAULT_MATRIX_ROWS)];
                                    nextRows[rIdx] = {
                                      ...nextRows[rIdx],
                                      cipriano: e.target.value,
                                    };
                                    updateSection(originalIndex, { rows: nextRows });
                                  }}
                                  className="no-print w-full bg-transparent text-[11px] text-[#005e70] focus:outline-none"
                                />
                                <span className="hidden text-[#005e70] print:inline">
                                  {row.cipriano}
                                </span>
                              </td>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={row.client}
                                  onChange={(e) => {
                                    const nextRows = [...(sec.rows ?? DEFAULT_MATRIX_ROWS)];
                                    nextRows[rIdx] = { ...nextRows[rIdx], client: e.target.value };
                                    updateSection(originalIndex, { rows: nextRows });
                                  }}
                                  className="no-print w-full bg-transparent text-[11px] text-slate-700 focus:outline-none"
                                />
                                <span className="hidden text-slate-700 print:inline">
                                  {row.client}
                                </span>
                              </td>
                              <td className="no-print px-2 py-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextRows = (sec.rows ?? DEFAULT_MATRIX_ROWS).filter(
                                      (_, i) => i !== rIdx
                                    );
                                    updateSection(originalIndex, { rows: nextRows });
                                  }}
                                  className="text-[10px] text-slate-400 hover:text-red-600"
                                >
                                  remover
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button
                        type="button"
                        onClick={() => {
                          const nextRows = [
                            ...(sec.rows ?? DEFAULT_MATRIX_ROWS),
                            { label: "Nova frente de trabalho", cipriano: "Responsável", client: "—" },
                          ];
                          updateSection(originalIndex, { rows: nextRows });
                        }}
                        className="no-print mt-2 text-[11px] font-medium text-[#005e70] hover:underline"
                      >
                        + adicionar linha à matriz
                      </button>
                    </div>
                  )}

                  {/* KIND: TOTALS — Visual Investment & Payment Conditions Card */}
                  {sec.kind === "totals" && (
                    <div className="cip-totals mt-3 overflow-hidden rounded-xl border border-slate-200">
                      <div className="grid grid-cols-1 gap-4 bg-[#04121F] p-5 text-white sm:grid-cols-2">
                        <div>
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#00E5FF]">
                            Investimento total
                          </div>
                          <div className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
                            {formatReais(totalReais)}
                          </div>
                          <div className="mt-1 text-[11px] text-[#9fb2c7]">
                            {proposal.items.length}{" "}
                            {proposal.items.length === 1 ? "item" : "itens"}
                            {proposal.discountPct > 0
                              ? ` · desconto comercial de ${proposal.discountPct}% já aplicado`
                              : ""}
                          </div>
                        </div>

                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between text-[#9fb2c7]">
                            <span>Subtotal</span>
                            <span className="font-mono text-white">
                              {formatReais(subtotalReais)}
                            </span>
                          </div>
                          {proposal.discountPct > 0 && (
                            <div className="flex justify-between text-[#35e39a]">
                              <span>Desconto ({proposal.discountPct}%)</span>
                              <span className="font-mono">−{formatReais(discountReais)}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-white/15 pt-1 font-semibold text-white">
                            <span>Total à vista / 1x</span>
                            <span className="font-mono">{formatReais(totalReais)}</span>
                          </div>
                          <div className="flex justify-between text-[#00E5FF]">
                            <span>{installments}× no cartão</span>
                            <span className="font-mono font-semibold">
                              {formatReais(installmentReais)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                            Entrada · {entryPct}%
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                            {formatReais(entryReais)}
                          </div>
                          <div className="text-[10.5px] text-slate-500">na assinatura</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
                            Saldo · {balancePct}%
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                            {formatReais(balanceReais)}
                          </div>
                          <div className="text-[10.5px] text-slate-500">na entrega técnica</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 bg-white p-4 text-[11px] sm:grid-cols-4">
                        <div>
                          <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-500">
                            Pagamento
                          </div>
                          <div className="mt-0.5 text-slate-800">{proposal.paymentTerms}</div>
                        </div>
                        <div>
                          <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-500">
                            Prazo
                          </div>
                          <div className="mt-0.5 text-slate-800">{proposal.deliveryTime}</div>
                        </div>
                        <div>
                          <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-500">
                            Garantia
                          </div>
                          <div className="mt-0.5 text-slate-800">{proposal.warranty}</div>
                        </div>
                        <div>
                          <div className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-500">
                            Validade
                          </div>
                          <div className="mt-0.5 font-mono font-semibold text-slate-900">
                            {proposal.validityDays} dias
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* KIND: TERMS — Editable Commercial Conditions List */}
                  {sec.kind === "terms" && (
                    <div className="cip-terms mt-2.5 space-y-1.5">
                      {sec.body
                        .split("\n")
                        .map((line) => line.replace(/^•\s*/, "").trim())
                        .filter(Boolean)
                        .map((line, lIdx, arr) => {
                          const colonIdx = line.indexOf(":");
                          const label = colonIdx > 0 ? line.slice(0, colonIdx) : "";
                          const val = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line;
                          return (
                            <div
                              key={lIdx}
                              className="flex items-start justify-between gap-2 rounded border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 text-[11.5px]"
                            >
                              <div className="flex-1">
                                {label && (
                                  <span className="font-semibold text-slate-900">{label}: </span>
                                )}
                                <input
                                  type="text"
                                  value={val}
                                  onChange={(e) => {
                                    const nextLines = [...arr];
                                    nextLines[lIdx] = label
                                      ? `${label}: ${e.target.value}`
                                      : e.target.value;
                                    updateSection(originalIndex, {
                                      body: nextLines.map((l) => `• ${l}`).join("\n"),
                                    });
                                  }}
                                  className="no-print w-[75%] bg-transparent text-slate-700 focus:outline-none"
                                />
                                <span className="hidden text-slate-700 print:inline">{val}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextLines = arr.filter((_, i) => i !== lIdx);
                                  updateSection(originalIndex, {
                                    body: nextLines.map((l) => `• ${l}`).join("\n"),
                                  });
                                }}
                                className="no-print text-slate-400 hover:text-red-600"
                                title="Remover condição"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      <button
                        type="button"
                        onClick={() => {
                          updateSection(originalIndex, {
                            body: `${sec.body.trim()}\n• Nova condição: descreva aqui.`,
                          });
                        }}
                        className="no-print mt-1 text-[11px] font-medium text-[#005e70] hover:underline"
                      >
                        + adicionar condição
                      </button>
                    </div>
                  )}
                </section>
              );
            })}

            {/* Propostas antigas sem bloco de itens também recebem as ações diretamente na tabela. */}
            {!hasItemsSection && proposal.items.length > 0 && (
              <section className="cip-sec">
                <h3 className="border-b border-slate-200 pb-1 font-display text-sm font-bold text-[#04121F]">
                  Planilha Comercial e Investimento
                </h3>
                <p className="no-print mt-2 text-[11px] text-slate-500">
                  Arraste pelo ícone de pontos para reordenar ou mover o produto a outro segmento. Salve para manter as alterações.
                </p>
                <DndContext
                  sensors={dragSensors}
                  collisionDetection={closestCorners}
                  onDragStart={handleDragStart}
                  onDragCancel={() => setActiveDragId(null)}
                  onDragEnd={handleDragEnd}
                  accessibility={{
                    screenReaderInstructions: {
                      draggable: "Pressione espaço para selecionar, use as setas para mover e espaço para soltar. Escape cancela.",
                    },
                  }}
                >
                  <SortableContext
                    items={scopeGroups.flatMap((group) => group.items.map(({ item }) => item.id))}
                    strategy={verticalListSortingStrategy}
                  >
                    {scopeGroups.map((group) => (
                      <div key={group.scope} className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                        <div className="flex items-center justify-between bg-[#0A192F] px-3 py-1.5 text-[11px] font-semibold text-white">
                          <span>{group.scope}</span>
                          <button
                            type="button"
                            onClick={() => openCatalogForAdd(group.scope)}
                            aria-label={`Adicionar produto ao segmento ${group.scope}`}
                            className="no-print rounded px-2 py-1 text-cyan-200 hover:bg-white/15"
                          >
                            + produto
                          </button>
                        </div>
                        <table className="cip-table w-full min-w-[680px] border-collapse text-[11px] print:min-w-0">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-100 text-left font-mono text-[9px] uppercase text-slate-600">
                              <th className="px-2.5 py-2">Descrição / especificação</th>
                              <th className="px-2 py-2 text-center">Un.</th>
                              <th className="px-2 py-2 text-center">Qtd.</th>
                              <th className="px-2.5 py-2 text-right">Unitário</th>
                              <th className="px-2.5 py-2 text-right">Total</th>
                              <th className="no-print px-1 py-2" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {group.items.map(({ item, index }, groupIndex) => (
                              <SortableProposalRow
                                key={item.id}
                                item={item}
                                canMoveUp={groupIndex > 0}
                                canMoveDown={groupIndex < group.items.length - 1}
                                onQuantityChange={(quantity) => {
                                  const next = [...proposal.items];
                                  next[index] = { ...next[index], qty: quantity };
                                  updateField("items", next);
                                }}
                                onPriceChange={(price) => {
                                  const next = [...proposal.items];
                                  next[index] = { ...next[index], price };
                                  updateField("items", next);
                                }}
                                onMoveUp={() => moveItem(item, -1)}
                                onMoveDown={() => moveItem(item, 1)}
                                onDuplicate={() => duplicateItem(item)}
                                onReplace={() => openCatalogForReplacement(item)}
                                onToggleImage={() => {
                                  const next = [...proposal.items];
                                  next[index] = { ...next[index], showImage: item.showImage === false };
                                  updateField("items", next);
                                }}
                                onRemove={() => updateField("items", proposal.items.filter((row) => row.id !== item.id))}
                              />
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </SortableContext>
                  <DragOverlay className="no-print">
                    {activeDragId ? (
                      <div className="rounded-lg border border-[#00bfd2] bg-white px-4 py-3 text-xs font-semibold text-[#04121F] shadow-xl">
                        {proposal.items.find((item) => item.id === activeDragId)?.desc ?? "Produto"}
                      </div>
                    ) : null}
                  </DragOverlay>
                </DndContext>
              </section>
            )}

            {!hasTotalsSection && (
              <div className="cip-totals flex justify-end">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-3 text-right">
                  <div className="font-mono text-[9px] uppercase text-slate-500">Total Geral</div>
                  <div className="font-display text-xl font-bold text-[#04121F]">
                    {formatReais(totalReais)}
                  </div>
                </div>
              </div>
            )}

            {/* Attached Images Annex */}
            {proposal.images.length > 0 && (
              <section className="cip-sec">
                <div className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-[#04121F]">
                  Anexo Fotográfico / Técnico
                </div>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {proposal.images.map((img) => (
                    <figure
                      key={img.id}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.caption || "Anexo técnico"}
                        className="max-h-52 w-full rounded object-contain"
                      />
                      {img.caption && (
                        <figcaption className="mt-1.5 text-center text-[10.5px] text-slate-600">
                          {img.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Signature Block */}
          <div className="cip-sign mt-10 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6">
            <div>
              <div className="h-8 border-b border-slate-400" />
              <div className="mt-1.5 text-xs font-bold text-slate-900">
                {settings.legalName} · {settings.director}
              </div>
              <div className="text-[10.5px] text-slate-600">
                {settings.role} · {settings.crea}
              </div>
            </div>
            <div>
              <div className="h-8 border-b border-slate-400" />
              <div className="mt-1.5 text-xs font-bold text-slate-900">
                {proposal.clientName} · responsável pelo aceite
              </div>
              <div className="text-[10.5px] text-slate-600">Data: ____/____/______</div>
            </div>
          </div>

          {/* Discipline Strip */}
          <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-slate-200 pt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-[#005e70]">
            <span>CFTV IP</span>
            <span>·</span>
            <span>Controle de acesso</span>
            <span>·</span>
            <span>Cerca elétrica</span>
            <span>·</span>
            <span>Redes estruturadas</span>
            <span>·</span>
            <span>LGPD</span>
          </div>
        </LetterheadDoc>

        {/* RIGHT: Sticky Live Inspector Sidebar */}
        <aside className="no-print space-y-4 xl:sticky xl:top-5 xl:self-start">
          {/* Resumo ao vivo + Precificação Markup & BDI */}
          <div className="card space-y-3 p-4">
            <div>
              <div className="label-mono text-signal">Resumo ao vivo · Markup &amp; BDI</div>
              <div className="text-[11px] text-steel">clique nos textos do documento para editar</div>
            </div>

            {/* Markup & BDI em massa direto na proposta */}
            <div className="rounded-xl border border-signal/30 bg-abyss2/80 p-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-mono block text-[8.5px] text-signal">Markup (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={proposal.markupPct}
                    onChange={(e) =>
                      updateGlobalPricing(Number(e.target.value), proposal.bdiPct ?? 0, false)
                    }
                    className="field mt-1 py-1 font-mono text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="label-mono block text-[8.5px] text-signal">BDI (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={proposal.bdiPct}
                    onChange={(e) =>
                      updateGlobalPricing(proposal.markupPct ?? 30, Number(e.target.value), false)
                    }
                    className="field mt-1 py-1 font-mono text-xs font-semibold"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateGlobalPricing(proposal.markupPct ?? 30, proposal.bdiPct ?? 0, true)
                }
                className="btn w-full py-1 text-[11px] text-signal"
              >
                Aplicar Markup &amp; BDI em massa a todos
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-steel">Itens</span>
                <span className="font-mono text-white">
                  {proposal.items.length} {proposal.items.length === 1 ? "item" : "itens"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-steel">Custo base total (interno)</span>
                <span className="font-mono text-steel">{formatReais(totalCostReais)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-steel">Subtotal venda</span>
                <span className="font-mono text-silver">{formatReais(subtotalReais)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-steel">Desconto</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={proposal.discountPct}
                    onChange={(e) => updateField("discountPct", Number(e.target.value))}
                    className="field w-16 py-0.5 text-right font-mono text-xs"
                  />
                  <span className="font-mono text-steel">%</span>
                </div>
              </div>
              <div className="flex justify-between border-t border-line/60 pt-2 text-sm font-bold">
                <span className="text-white">Valor de venda</span>
                <span className="font-mono text-signal">{formatReais(totalReais)}</span>
              </div>
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-steel">Lucro / margem líquida</span>
                <span className={grossProfitReais >= 0 ? "text-armed" : "text-alarm"}>
                  {formatReais(grossProfitReais)} ({effectiveMarginPct.toFixed(1)}%)
                </span>
              </div>
              <div className="flex justify-between font-mono text-[11px] text-steel">
                <span>{installments}× no cartão</span>
                <span className="text-silver">{formatReais(installmentReais)}</span>
              </div>
              <div className="flex justify-between font-mono text-[11px] text-steel">
                <span>Entrada · {entryPct}%</span>
                <span className="text-armed">{formatReais(entryReais)}</span>
              </div>
            </div>
          </div>

          {/* Contratos da proposta */}
          <div className="card space-y-2 p-4">
            <div className="label-mono">Contratos da proposta</div>
            <div className="text-[10.5px] text-steel">
              Formalização opcional · não ativa serviços automaticamente
            </div>
            {linkedContracts.length === 0 ? (
              <p className="text-xs text-silver/80">
                Sem contrato vinculado. Se o cliente optar, use “Gerar contrato” após salvar esta
                revisão.
              </p>
            ) : (
              <div className="space-y-1.5">
                {linkedContracts.map((c) => (
                  <Link
                    key={c.id}
                    href="/contratos"
                    className="flex items-center justify-between rounded-lg border border-signal/35 bg-signal/10 px-3 py-2 text-xs text-white hover:border-signal"
                  >
                    <span className="truncate font-medium">{c.title}</span>
                    <span className="chip">{c.status}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Próxima ação */}
          <div className="card flex items-center justify-between gap-2 p-4">
            <div className="min-w-0">
              <div className="label-mono text-amber">Próxima ação</div>
              <p className="mt-1 truncate text-xs text-white">
                {proposal.nextActionNote || "Sem ação agendada"}
              </p>
              {proposal.nextActionAt && (
                <div className="mt-0.5 font-mono text-[10.5px] text-steel">
                  {formatShortDateTimeBR(proposal.nextActionAt)}
                </div>
              )}
            </div>
            <Link href="/crm" className="btn shrink-0 px-2.5 py-1 text-[11px]">
              CRM
            </Link>
          </div>

          {/* 4 Inspector Tabs */}
          <div className="card p-4">
            <div className="grid grid-cols-4 gap-1 border-b border-line/60 pb-3">
              {[
                { key: "documento", label: "Documento" },
                { key: "itens", label: "Itens" },
                { key: "imagens", label: "Imagens" },
                { key: "crm", label: "CRM" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setActiveTab(t.key as "documento" | "itens" | "imagens" | "crm")
                  }
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                    activeTab === t.key
                      ? "bg-signal/15 text-signal"
                      : "text-steel hover:bg-navy2/60 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB 1: DOCUMENTO */}
            {activeTab === "documento" && (
              <div className="mt-4 space-y-5">
                {/* Cliente e escopo */}
                <div className="space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-white">Cliente e escopo</div>
                    <div className="text-[10.5px] text-steel">Alimenta o cabeçalho do timbrado</div>
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Cliente</label>
                    <input
                      type="text"
                      value={proposal.clientName}
                      onChange={(e) => updateField("clientName", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-mono mb-1 block">Contato</label>
                      <input
                        type="text"
                        value={proposal.contact}
                        onChange={(e) => updateField("contact", e.target.value)}
                        className="field py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-mono mb-1 block">Validade (dias)</label>
                      <input
                        type="number"
                        value={proposal.validityDays}
                        onChange={(e) => updateField("validityDays", Number(e.target.value))}
                        className="field py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">E-mail</label>
                    <input
                      type="email"
                      value={proposal.clientEmail}
                      onChange={(e) => updateField("clientEmail", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Local da instalação</label>
                    <input
                      type="text"
                      value={proposal.site}
                      onChange={(e) => updateField("site", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* Condições comerciais */}
                <div className="space-y-2.5 border-t border-line/60 pt-4">
                  <div>
                    <div className="text-xs font-semibold text-white">Condições comerciais</div>
                    <div className="text-[10.5px] text-steel">
                      Usadas no bloco de condições e no resumo de valor
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-mono mb-1 block">Entrada (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={proposal.entryPct}
                        onChange={(e) => updateField("entryPct", Number(e.target.value))}
                        className="field py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="label-mono mb-1 block">Parcelas (1–60×)</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={proposal.installments}
                        onChange={(e) => updateField("installments", Number(e.target.value))}
                        className="field py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Pagamento</label>
                    <textarea
                      rows={2}
                      value={proposal.paymentTerms}
                      onChange={(e) => updateField("paymentTerms", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Prazo de entrega</label>
                    <input
                      type="text"
                      value={proposal.deliveryTime}
                      onChange={(e) => updateField("deliveryTime", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-mono mb-1 block">Garantia</label>
                    <input
                      type="text"
                      value={proposal.warranty}
                      onChange={(e) => updateField("warranty", e.target.value)}
                      className="field py-1.5 text-xs"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-silver">
                    <input
                      type="checkbox"
                      checked={proposal.artIncluded}
                      onChange={(e) => updateField("artIncluded", e.target.checked)}
                      className="accent-signal"
                    />
                    Incluir ART, projeto executivo e as-built
                  </label>
                </div>

                {/* Blocos do documento */}
                <div className="space-y-2.5 border-t border-line/60 pt-4">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Blocos do documento ({proposal.sections.length})
                    </div>
                    <div className="text-[10.5px] text-steel">
                      Ative, reordene e edite cada bloco
                    </div>
                  </div>

                  <div className="max-h-[420px] space-y-2 overflow-y-auto scroll-thin pr-1">
                    {proposal.sections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="space-y-2 rounded-xl border border-line/70 bg-abyss2/70 p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={sec.enabled}
                            onChange={(e) => updateSection(idx, { enabled: e.target.checked })}
                            className="accent-signal"
                          />
                          <span className="font-mono text-[10px] text-signal">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) => updateSection(idx, { title: e.target.value })}
                            className="field py-0.5 text-[11.5px] font-semibold"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            className="btn px-2 py-0.5 text-[10px]"
                          >
                            <ArrowUp className="h-3 w-3" />
                            Subir
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            className="btn px-2 py-0.5 text-[10px]"
                          >
                            <ArrowDown className="h-3 w-3" />
                            Descer
                          </button>
                          <button
                            type="button"
                            disabled={rewritingId === sec.id}
                            onClick={() => handleRewriteSection(idx)}
                            className="btn px-2 py-0.5 text-[10px] text-signal"
                          >
                            <Sparkles className="h-3 w-3" />
                            {rewritingId === sec.id ? "Reescrevendo..." : "Reescrever com IA"}
                          </button>
                          {!sec.locked && (
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  "sections",
                                  proposal.sections.filter((_, i) => i !== idx)
                                )
                              }
                              className="btn border-alarm/30 px-2 py-0.5 text-[10px] text-alarm"
                            >
                              Remover
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Biblioteca de blocos prontos */}
                <div className="space-y-2 border-t border-line/60 pt-4">
                  <div className="text-xs font-semibold text-white">Biblioteca de blocos prontos</div>
                  <div className="flex flex-wrap gap-1.5">
                    {READY_BLOCK_LIBRARY.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          updateField("sections", [
                            ...proposal.sections,
                            {
                              id: `${tpl.id}-${Date.now()}`,
                              title: tpl.title,
                              kind: "text",
                              body: tpl.body,
                              enabled: true,
                            },
                          ]);
                          notify(`Bloco "${tpl.title}" inserido.`);
                        }}
                        className="btn px-2.5 py-1 text-[11px]"
                      >
                        <span className="text-signal">+</span> {tpl.title}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateField("sections", [
                          ...proposal.sections,
                          {
                            id: `custom-${Date.now()}`,
                            title: "Novo bloco técnico",
                            kind: "text",
                            body: "• Descreva aqui as condições ou especificações adicionais.",
                            enabled: true,
                          },
                        ])
                      }
                      className="btn border-signal/40 px-2.5 py-1 text-[11px] text-signal"
                    >
                      + Adicionar bloco em branco
                    </button>
                  </div>
                </div>

                {/* Reanálise com IA (Gemini + IA embutida sem chave) */}
                <div className="rounded-xl border border-signal/35 bg-signal/[0.05] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">Reanálise com IA</span>
                    <span className="chip border-signal/30 text-signal">Gemini / Embutida</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-steel">
                    Lê todos os equipamentos e quantidades atuais da proposta e refaz Objeto,
                    Objetivo, Escopo, Layout e Lista Técnica. Funciona com Gemini ou com o motor
                    embutido sem chave. Preços não são alterados.
                  </p>
                  <button
                    type="button"
                    disabled={reanalyzing}
                    onClick={handleReanalyzeProposal}
                    className="btn btn-primary w-full py-1.5 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {reanalyzing ? "Reanalisando equipamentos..." : "Reanalisar com equipamentos atuais"}
                  </button>
                </div>

                {/* Histórico de revisões */}
                <div className="space-y-2 border-t border-line/60 pt-4">
                  <div>
                    <div className="text-xs font-semibold text-white">Histórico de revisões</div>
                    <div className="text-[10.5px] text-steel">Todas as versões desta proposta</div>
                  </div>
                  <div className="space-y-1.5">
                    {(revisions.length > 0
                      ? revisions
                      : [
                          {
                            id: proposal.id,
                            number: proposal.number,
                            revision: proposal.revision,
                            status: proposal.status,
                            totalCents: proposal.totalCents,
                            issuedAt: proposal.issuedAt,
                          },
                        ]
                    ).map((rev) => (
                      <Link
                        key={rev.id}
                        href={`/propostas/${rev.id}`}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-[11px] ${
                          rev.id === proposal.id
                            ? "border-signal/50 bg-signal/10 text-white"
                            : "border-line/60 bg-abyss2/60 text-silver hover:border-signal/40"
                        }`}
                      >
                        <div>
                          <div className="font-mono font-semibold text-signal">
                            {rev.number} · Revisão {rev.revision}
                          </div>
                          <div className="text-[10px] text-steel">
                            {rev.status} · {formatDateBR(rev.issuedAt)}
                          </div>
                        </div>
                        <div className="font-mono font-semibold text-white">
                          {formatBRL(rev.totalCents)}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ITENS & VALORES */}
            {activeTab === "itens" && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openCatalogForAdd()}
                    className="btn btn-primary py-1.5 text-xs"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Abrir catálogo
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomOpen((v) => !v)}
                    className={`btn py-1.5 text-xs ${
                      customOpen ? "border-signal/60 bg-signal/15 text-white" : ""
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 text-signal" />
                    Fora do catálogo
                  </button>
                </div>

                <button
                  type="button"
                  disabled={refreshingCatalog}
                  onClick={handleRefreshFromCatalog}
                  className="btn w-full border-signal/40 py-1.5 text-xs text-signal"
                  title="Atualiza custo, descrição e imagem dos itens vinculados ao Catálogo ERP"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingCatalog ? "animate-spin" : ""}`} />
                  {refreshingCatalog
                    ? "Atualizando valores..."
                    : "Atualizar valores do catálogo"}
                </button>

                {/* Formulário para acrescentar produto no seu segmento direto na proposta */}
                {customOpen && (
                  <form
                    onSubmit={handleAddCustomProduct}
                    className="space-y-2.5 rounded-xl border border-signal/40 bg-signal/[0.05] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="label-mono text-signal">
                        Acrescentar produto no segmento
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomOpen(false)}
                        className="text-steel hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="label-mono block text-[8px]">Segmento / Escopo *</label>
                        <select
                          value={customScope}
                          onChange={(e) => setCustomScope(e.target.value)}
                          className="field mt-1 py-1 text-xs"
                        >
                          {PROPOSAL_SEGMENTS.map((seg) => (
                            <option key={seg} value={seg}>
                              {seg}
                            </option>
                          ))}
                          <option value="__other__">+ Outro segmento...</option>
                        </select>
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Tipo</label>
                        <select
                          value={customKind}
                          onChange={(e) =>
                            setCustomKind(
                              e.target.value as "equipamento" | "servico" | "material"
                            )
                          }
                          className="field mt-1 py-1 text-xs"
                        >
                          <option value="equipamento">Equipamento</option>
                          <option value="servico">Serviço</option>
                          <option value="material">Material</option>
                        </select>
                      </div>
                    </div>

                    {customScope === "__other__" && (
                      <input
                        type="text"
                        required
                        value={customScopeOther}
                        onChange={(e) => setCustomScopeOther(e.target.value)}
                        placeholder="Digite o nome do segmento (ex: Automação, Fibra Óptica)"
                        className="field py-1 text-xs"
                      />
                    )}

                    <input
                      type="text"
                      required
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Nome do produto ou serviço *"
                      className="field py-1 text-xs"
                    />
                    <input
                      type="text"
                      value={customSpec}
                      onChange={(e) => setCustomSpec(e.target.value)}
                      placeholder="Especificação técnica (opcional)"
                      className="field py-1 text-[11px]"
                    />

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="label-mono block text-[8px]">Qtd</label>
                        <input
                          type="number"
                          min={1}
                          value={customQty}
                          onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value)))}
                          className="field mt-1 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Un.</label>
                        <input
                          type="text"
                          value={customUnit}
                          onChange={(e) => setCustomUnit(e.target.value)}
                          className="field mt-1 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="label-mono block text-[8px]">Custo base (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={customCost}
                          onChange={(e) => setCustomCost(Math.max(0, Number(e.target.value)))}
                          className="field mt-1 py-1 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-steel">Venda (Markup {proposal.markupPct}% · BDI {proposal.bdiPct}%):</span>
                      <span className="font-mono font-bold text-signal">
                        {formatReais(
                          calcSalePriceFromCost(
                            customCost,
                            proposal.markupPct ?? 30,
                            proposal.bdiPct ?? 0
                          )
                        )}
                      </span>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-[11px] text-silver">
                      <input
                        type="checkbox"
                        checked={customSaveToCatalog}
                        onChange={(e) => setCustomSaveToCatalog(e.target.checked)}
                        className="accent-signal"
                      />
                      Salvar também no Catálogo ERP
                    </label>

                    <button
                      type="submit"
                      disabled={addingCustom}
                      className="btn btn-primary w-full py-1.5 text-xs"
                    >
                      {addingCustom ? "Adicionando..." : "Adicionar ao segmento"}
                    </button>
                  </form>
                )}

                <div className="max-h-[540px] space-y-2.5 overflow-y-auto scroll-thin pr-1">
                  {proposal.items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line/70 p-4 text-center text-xs text-steel">
                      Nenhum item ainda. Use “Abrir catálogo” ou “Fora do catálogo”.
                    </div>
                  ) : (
                    proposal.items.map((item, idx) => {
                      const effCost =
                        item.cost !== undefined
                          ? item.cost
                          : Number(
                              (
                                item.price /
                                ((1 + (proposal.markupPct || 0) / 100) *
                                  (1 + (proposal.bdiPct || 0) / 100) || 1)
                              ).toFixed(2)
                            );
                      const hasCustomPricing =
                        (item.markupPct !== null && item.markupPct !== undefined) ||
                        (item.bdiPct !== null && item.bdiPct !== undefined);

                      return (
                        <div
                          key={item.id}
                          className="space-y-2 rounded-xl border border-line/70 bg-abyss2/70 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={item.scope ?? ""}
                              onChange={(e) => {
                                const next = [...proposal.items];
                                next[idx] = { ...next[idx], scope: e.target.value };
                                updateField("items", next);
                              }}
                              placeholder="Segmento (ex: CFTV IP, Rede...)"
                              className="field py-1 font-mono text-[10.5px] text-signal"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  "items",
                                  proposal.items.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-steel hover:text-alarm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={item.desc}
                            onChange={(e) => {
                              const next = [...proposal.items];
                              next[idx] = { ...next[idx], desc: e.target.value };
                              updateField("items", next);
                            }}
                            className="field py-1 text-xs font-medium"
                          />
                          <textarea
                            rows={2}
                            value={item.spec}
                            onChange={(e) => {
                              const next = [...proposal.items];
                              next[idx] = { ...next[idx], spec: e.target.value };
                              updateField("items", next);
                            }}
                            placeholder="Especificação"
                            className="field py-1 text-[11px]"
                          />

                          {/* Qtd / Un / Custo base */}
                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <label className="label-mono block text-[8px]">Qtd</label>
                              <input
                                type="number"
                                min={1}
                                value={item.qty}
                                onChange={(e) => {
                                  const next = [...proposal.items];
                                  next[idx] = {
                                    ...next[idx],
                                    qty: Math.max(1, Number(e.target.value)),
                                  };
                                  updateField("items", next);
                                }}
                                className="field py-1 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="label-mono block text-[8px]">Un.</label>
                              <input
                                type="text"
                                value={item.unit}
                                onChange={(e) => {
                                  const next = [...proposal.items];
                                  next[idx] = { ...next[idx], unit: e.target.value };
                                  updateField("items", next);
                                }}
                                className="field py-1 text-xs"
                              />
                            </div>
                            <div>
                              <label className="label-mono block text-[8px]">Custo (R$)</label>
                              <input
                                type="number"
                                step="0.01"
                                value={effCost}
                                onChange={(e) =>
                                  updateItemPricing(idx, { cost: Number(e.target.value) })
                                }
                                className="field py-1 font-mono text-xs text-steel"
                              />
                            </div>
                          </div>

                          {/* Markup % individual / BDI % individual / Preço Venda */}
                          <div className="grid grid-cols-3 gap-1.5 border-t border-line/40 pt-2">
                            <div>
                              <label className="label-mono block text-[8px] text-signal">
                                Markup %
                              </label>
                              <input
                                type="number"
                                step="0.5"
                                value={item.markupPct ?? proposal.markupPct}
                                onChange={(e) =>
                                  updateItemPricing(idx, { markupPct: Number(e.target.value) })
                                }
                                className="field py-1 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="label-mono block text-[8px] text-signal">
                                BDI %
                              </label>
                              <input
                                type="number"
                                step="0.5"
                                value={item.bdiPct ?? proposal.bdiPct}
                                onChange={(e) =>
                                  updateItemPricing(idx, { bdiPct: Number(e.target.value) })
                                }
                                className="field py-1 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="label-mono block text-[8px] text-armed">
                                Venda un.
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={item.price}
                                onChange={(e) => {
                                  const next = [...proposal.items];
                                  next[idx] = { ...next[idx], price: Number(e.target.value) };
                                  updateField("items", next);
                                }}
                                className="field py-1 font-mono text-xs font-bold text-white"
                              />
                            </div>
                          </div>

                          {/* Imagem do produto + controle de exibição no documento */}
                          <div className="flex items-center gap-2 rounded-lg border border-line/50 bg-abyss2/50 p-2">
                            {item.showImage !== false && item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded border border-line/70 bg-white object-contain p-0.5"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-dashed border-line/70 text-steel/60">
                                <ImageIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={item.imageUrl ?? ""}
                                onChange={(e) => {
                                  const next = [...proposal.items];
                                  next[idx] = {
                                    ...next[idx],
                                    imageUrl: e.target.value || null,
                                    showImage: e.target.value ? next[idx].showImage !== false : false,
                                  };
                                  updateField("items", next);
                                }}
                                placeholder="URL da imagem do produto (ou sincronize do catálogo)"
                                className="field py-1 text-[10.5px]"
                              />
                              <label className="mt-1 flex cursor-pointer items-center gap-1.5 text-[10.5px] text-silver">
                                <input
                                  type="checkbox"
                                  checked={item.showImage !== false && Boolean(item.imageUrl)}
                                  disabled={!item.imageUrl}
                                  onChange={(e) => {
                                    const next = [...proposal.items];
                                    next[idx] = { ...next[idx], showImage: e.target.checked };
                                    updateField("items", next);
                                  }}
                                  className="accent-signal"
                                />
                                Mostrar imagem no documento
                              </label>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10.5px]">
                            {hasCustomPricing ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateItemPricing(idx, { markupPct: null, bdiPct: null })
                                }
                                className="text-amber hover:underline"
                              >
                                personalizado · voltar ao padrão da proposta
                              </button>
                            ) : (
                              <span className="text-steel">usando Markup/BDI da proposta</span>
                            )}
                            <span className="font-mono font-bold text-signal">
                              {formatReais(item.qty * item.price)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: IMAGENS */}
            {activeTab === "imagens" && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-steel">
                  Adicione plantas, fotos do local ou imagens de equipamentos (por URL, arquivo ou{" "}
                  <strong className="text-white">Ctrl+V</strong>). Elas aparecem no Anexo Fotográfico
                  do PDF A4.
                </p>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={newImgUrl}
                    onChange={(e) => setNewImgUrl(e.target.value)}
                    placeholder="URL da imagem (https://...)"
                    className="field text-xs"
                  />
                  <input
                    type="text"
                    value={newImgCaption}
                    onChange={(e) => setNewImgCaption(e.target.value)}
                    placeholder="Legenda da imagem"
                    className="field text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newImgUrl.trim()) return;
                        updateField("images", [
                          ...proposal.images,
                          {
                            id: `img-${Date.now()}`,
                            url: newImgUrl.trim(),
                            caption: newImgCaption.trim() || "Anexo técnico",
                          },
                        ]);
                        setNewImgUrl("");
                        setNewImgCaption("");
                      }}
                      className="btn btn-primary flex-1 py-1.5 text-xs"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Adicionar URL
                    </button>
                    <label className="btn cursor-pointer py-1.5 text-xs">
                      Arquivo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              updateField("images", [
                                ...proposal.images,
                                {
                                  id: `img-${Date.now()}`,
                                  url: reader.result,
                                  caption: newImgCaption.trim() || file.name,
                                },
                              ]);
                            }
                          };
                          reader.readAsDataURL(file);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {proposal.images.length > 0 && (
                  <div className="space-y-2">
                    {proposal.images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line/60 bg-abyss2/70 p-2"
                      >
                        <span className="truncate text-xs text-silver">{img.caption}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              "images",
                              proposal.images.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-steel hover:text-alarm"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: CRM */}
            {activeTab === "crm" && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="label-mono mb-1 block">Próxima ação / follow-up</label>
                  <input
                    type="text"
                    value={proposal.nextActionNote ?? ""}
                    onChange={(e) => updateField("nextActionNote", e.target.value)}
                    placeholder="Ex: Confirmar recebimento com o síndico"
                    className="field text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Agendar D+2", days: 2, note: "Follow-up D+2: confirmar recebimento e identificar o decisor." },
                    { label: "Agendar D+5", days: 5, note: "Follow-up D+5: enviar cronograma técnico / ART." },
                    { label: "Agendar D+10", days: 10, note: "Follow-up D+10: propor reunião de ajuste de escopo." },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => {
                        updateField("nextActionAt", addDays(new Date(), q.days).toISOString());
                        updateField("nextActionNote", q.note);
                        notify(`${q.label} definido. Clique em Salvar.`);
                      }}
                      className="btn px-2.5 py-1 text-[11px]"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                {proposal.status === "perdido" && (
                  <div>
                    <label className="label-mono mb-1 block">Motivo da perda</label>
                    <input
                      type="text"
                      value={proposal.lossReason ?? ""}
                      onChange={(e) => updateField("lossReason", e.target.value)}
                      placeholder="Preço, prazo, concorrência, obra adiada..."
                      className="field text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Sticky Print & Save Bar */}
      <div className="no-print card flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <p className="text-xs text-silver/85">
          Edite qualquer bloco · personalize condições · baixe em PDF A4 com o papel timbrado
          Cipriano.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="btn btn-primary text-xs">
            <Download className="h-3.5 w-3.5" />
            Baixar PDF
          </button>
          <button type="button" onClick={() => window.print()} className="btn text-xs">
            <Printer className="h-3.5 w-3.5" />
            Imprimir
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="btn border-signal/50 text-xs text-white"
          >
            {saving ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </div>

      {/* Modal de geração de proposta de manutenção mensal (a partir desta proposta) */}
      {maintOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleGenerateMaintenance();
            }}
            className="card max-h-[88vh] w-full max-w-xl space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="label-mono text-armed">Receita recorrente</p>
                <h3 className="font-display text-lg font-bold text-white">
                  Gerar proposta de manutenção mensal
                </h3>
                <p className="mt-1 text-xs text-steel">
                  Usa o cliente, o local e os equipamentos desta proposta{" "}
                  <span className="font-mono text-signal">{proposal.number}</span>, gerando um
                  documento novo com o cabeçalho oficial de manutenção preventiva e corretiva.
                </p>
              </div>
              <button type="button" onClick={() => setMaintOpen(false)} className="btn p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-mono mb-1 block">Mensalidade (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min={1}
                  required
                  value={maintMonthly}
                  onChange={(e) => setMaintMonthly(Number(e.target.value))}
                  className="field font-mono"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">SLA de resposta (h úteis)</label>
                <input
                  type="number"
                  min={1}
                  value={maintSla}
                  onChange={(e) => setMaintSla(Number(e.target.value))}
                  className="field font-mono"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Preventivas / mês</label>
                <input
                  type="number"
                  min={0}
                  value={maintPreventives}
                  onChange={(e) => setMaintPreventives(Number(e.target.value))}
                  className="field font-mono"
                />
              </div>
              <div>
                <label className="label-mono mb-1 block">Corretivas / mês</label>
                <input
                  type="number"
                  min={0}
                  value={maintCorrectives}
                  onChange={(e) => setMaintCorrectives(Number(e.target.value))}
                  className="field font-mono"
                />
              </div>
            </div>

            <div>
              <label className="label-mono mb-1 block">
                Sistemas e equipamentos cobertos (editável)
              </label>
              <textarea
                rows={5}
                value={maintInventory}
                onChange={(e) => setMaintInventory(e.target.value)}
                className="field text-xs"
              />
              <p className="mt-1 text-[10.5px] text-steel">
                Pré-preenchido com os equipamentos desta proposta. Este texto alimenta o bloco
                “Sistemas e equipamentos cobertos” no cabeçalho técnico do documento de manutenção.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
              <button type="button" onClick={() => setMaintOpen(false)} className="btn">
                Cancelar
              </button>
              <button type="submit" disabled={generatingMaint} className="btn btn-primary">
                {generatingMaint ? "Gerando..." : "Gerar proposta de manutenção"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Seletor do catálogo: inclusão ou substituição sem alterar a ordem */}
      {catalogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-picker-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeCatalog();
          }}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="card flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/60 px-5 py-3.5">
              <div>
                <h3 id="catalog-picker-title" className="font-display text-base font-bold text-white">
                  {replacementItemId ? "Substituir produto pelo catálogo" : "Incluir produtos do catálogo"}
                </h3>
                <p className="mt-0.5 text-[11px] text-steel">{catalog.length} itens disponíveis</p>
              </div>
              <button type="button" onClick={closeCatalog} aria-label="Fechar catálogo" className="btn p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            {replacementItemId ? (
              <div className="border-b border-line/60 bg-signal/[0.05] px-5 py-3 text-xs text-silver">
                <div>
                  Substituindo <strong className="text-white">{replacementItem?.desc ?? "item não encontrado"}</strong>
                  {replacementItem && <> no segmento <strong className="text-signal">{defaultScopeOf(replacementItem)}</strong></>}.
                </div>
                <p className="mt-1 text-[11px] text-steel">
                  A posição, o segmento, a quantidade e o markup/BDI individuais são mantidos; a quantidade pode ser ajustada abaixo.
                </p>
              </div>
            ) : (
              <div className="space-y-2 border-b border-line/60 px-5 py-3">
                <label htmlFor="catalog-destination" className="label-mono text-signal">Segmento de destino</label>
                <select
                  id="catalog-destination"
                  value={catalogScope}
                  onChange={(event) => setCatalogScope(event.target.value)}
                  className="field text-xs"
                >
                  <option value="__product__">Usar o segmento do produto</option>
                  {availableCatalogScopes.map((scope) => <option key={scope} value={scope}>{scope}</option>)}
                  <option value="__new__">Outro segmento…</option>
                </select>
                {catalogScope === "__new__" && (
                  <input
                    aria-label="Nome do novo segmento"
                    type="text"
                    value={customCatalogScope}
                    onChange={(event) => setCustomCatalogScope(event.target.value)}
                    placeholder="Nome do novo segmento"
                    className="field text-xs"
                  />
                )}
                <p className="text-[11px] text-steel">
                  Cada inclusão cria uma nova linha, inclusive para produtos já presentes em outros segmentos.
                </p>
              </div>
            )}
            <div className="border-b border-line/60 px-5 py-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-steel" />
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  aria-label="Buscar produto no catálogo"
                  placeholder="Buscar por nome, marca, modelo ou código (sem acentos, tolerante a erros)..."
                  className="field pl-8 text-xs"
                />
              </div>
              <p aria-live="polite" className="mt-2 min-h-4 text-[11px] text-signal">{catalogStatus}</p>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto scroll-thin p-4">
              {catalog
                .filter((c) =>
                  matchesQuery(
                    `${c.description} ${c.brand ?? ""} ${c.model ?? ""} ${c.code} ${c.category} ${c.segment} ${c.spec ?? ""}`,
                    catalogQuery
                  )
                )
                .map((c) => (
                  <CatalogPickerRow
                    key={c.id}
                    c={c}
                    qty={catalogQty[c.id] ?? replacementItem?.qty ?? 1}
                    expanded={openCatalogDetail === c.id}
                    markupPct={replacementItem?.markupPct ?? proposal.markupPct ?? 30}
                    bdiPct={replacementItem?.bdiPct ?? proposal.bdiPct ?? 0}
                    actionLabel={replacementItemId ? "Substituir" : "Incluir"}
                    onQty={(v) => setCatalogQty((prev) => ({ ...prev, [c.id]: v }))}
                    onToggleDetail={() =>
                      setOpenCatalogDetail((prev) => (prev === c.id ? null : c.id))
                    }
                    onAdd={() => {
                      const quantity = Math.max(1, catalogQty[c.id] ?? replacementItem?.qty ?? 1);
                      if (replacementItemId) {
                        if (!replacementItem) {
                          setCatalogStatus("O item original não está mais disponível na proposta.");
                          return;
                        }
                        setProposal((prev) => prev ? {
                          ...prev,
                          items: replaceProposalItem(prev.items, replacementItemId, c, prev.markupPct ?? 30, prev.bdiPct ?? 0, quantity),
                        } : prev);
                        setDirty(true);
                        closeCatalog();
                        notify(`Item substituído por ${c.description}, na mesma posição. Salve para manter a alteração.`);
                        return;
                      }

                      const destination = catalogScope === "__product__"
                        ? c.segment || c.category || "CFTV IP"
                        : catalogScope === "__new__" ? customCatalogScope.trim() : catalogScope;
                      if (!destination) {
                        setCatalogStatus("Informe o nome do novo segmento antes de incluir o produto.");
                        return;
                      }
                      const baseCost = Number(((c.supplierPriceCents || c.priceCents) / 100).toFixed(2));
                      const item: ProposalItem = {
                        id: newProposalItemId(),
                        catalogId: c.id,
                        kind: c.kind === "servico" ? "servico" : c.kind === "material" ? "material" : "equipamento",
                        scope: destination,
                        desc: c.description,
                        spec: c.spec || "",
                        unit: c.unit || "un",
                        qty: quantity,
                        cost: baseCost,
                        markupPct: null,
                        bdiPct: null,
                        price: calcSalePriceFromCost(baseCost, proposal.markupPct ?? 30, proposal.bdiPct ?? 0),
                        imageUrl: c.imageUrl || null,
                        showImage: true,
                      };
                      setProposal((prev) => prev ? {
                        ...prev,
                        items: insertProposalItem(prev.items, item, destination),
                      } : prev);
                      setDirty(true);
                      setCatalogStatus(`${quantity} ${item.unit} de ${c.description} incluído em ${destination} como nova linha. Salve a proposta.`);
                    }}
                  />
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
