import type { ProposalItem } from "@/db/schema";

export interface CatalogMatchCandidate {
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
  marginPct: number;
  priceCents: number;
}

export interface AnalyzedCompetitorItem {
  id: string;
  scope: string;
  kind: "equipamento" | "servico" | "material";
  description: string;
  spec: string;
  unit: string;
  qty: number;
  competitorUnitPrice: number;
  ourUnitPrice: number;
  matchedCatalogCode: string | null;
  matchedCatalogId: string | null;
}

export interface CompetitorAnalysisResult {
  provider: string;
  model: string;
  summary: string;
  scopes: string[];
  items: AnalyzedCompetitorItem[];
  competitorTotal: number;
  equipmentSubtotal: number;
  indirectMiscValue: number;
  indirectInfraValue: number;
  recommendedLaborValue: number;
  ourProjectedTotal: number;
  savingsVsCompetitor: number;
}

function classifyScope(text: string): string {
  const t = text.toLowerCase();
  if (/(facial|acesso|fechadura|botoeira|catraca|tag|rfid|leitor|interfone|porteiro)/i.test(t)) {
    return "Controle de Acesso";
  }
  if (/(c[aâ]mera|nvr|dvr|gravador|hd |wd purple|cftv|bullet|dome|vip |vbox|balun|monitor|tv )/i.test(t)) {
    return "CFTV IP";
  }
  if (/(nobreak|bateria|fonte|quadro|disjuntor|dps|aterramento|el[eé]tric)/i.test(t)) {
    return "Energia e Proteção";
  }
  if (/(cerca|alarme|sensor|sirene|central|iva|per[ií]metro)/i.test(t)) {
    return "Alarme e Perímetro";
  }
  if (/(m[aã]o de obra|instala[cç][aã]o|servi[cç]o|configura[cç][aã]o|manuten[cç][aã]o|visita|projeto|art)/i.test(t)) {
    return "Projeto e Serviços Técnicos";
  }
  return "Rede e Infraestrutura";
}

function parseBRLNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return 0;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return parseFloat(cleaned.replace(/\./g, "").replace(",", ".")) || 0;
  }
  if (cleaned.includes(",")) {
    return parseFloat(cleaned.replace(",", ".")) || 0;
  }
  return parseFloat(cleaned) || 0;
}

function findBestCatalogMatch(
  desc: string,
  catalog: CatalogMatchCandidate[]
): CatalogMatchCandidate | null {
  const tokens = desc
    .toLowerCase()
    .replace(/[^a-z0-9à-ú]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 2);

  let best: CatalogMatchCandidate | null = null;
  let bestScore = 0;

  for (const cat of catalog) {
    const hay = `${cat.code} ${cat.description} ${cat.brand ?? ""} ${cat.model ?? ""} ${cat.category}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) {
        score += tok.length >= 4 ? 3 : 1;
      }
    }
    if (cat.model && desc.toLowerCase().includes(cat.model.toLowerCase())) {
      score += 10;
    }
    if (score > bestScore && score >= 4) {
      bestScore = score;
      best = cat;
    }
  }

  return best;
}

export function deterministicAnalyzeCompetitor(
  rawText: string,
  catalog: CatalogMatchCandidate[],
  options?: {
    includeMisc5?: boolean;
    includeInfra10?: boolean;
    includeLabor?: boolean;
    targetDiscountPct?: number;
  }
): CompetitorAnalysisResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4);

  const items: AnalyzedCompetitorItem[] = [];
  const priceRegex = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+\.\d{2})/g;

  for (const line of lines) {
    if (/^(subtotal|total|desconto|validade|observa|condi|pagamento|garantia|cnpj|cpf)/i.test(line)) {
      continue;
    }

    const prices = Array.from(line.matchAll(priceRegex)).map((m) => parseBRLNumber(m[1]));
    const qtyMatch =
      line.match(/^(\d{1,4})\s*(?:x|un|und|p[cç]s?|m|mt|cx|vb|kit)?\s*[-–·]?\s+(.+)/i) ||
      line.match(/(\d{1,4})\s*(?:un|und|p[cç]s?|m|mt|cx|c[aâ]meras?|leitores?|switches?)/i);

    let qty = 1;
    let desc = line;
    if (qtyMatch) {
      qty = Math.max(1, parseInt(qtyMatch[1], 10) || 1);
      if (qtyMatch[2]) desc = qtyMatch[2];
    }

    desc = desc
      .replace(/(?:R\$\s*)?\d{1,3}(?:\.\d{3})*,\d{2}/g, "")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\-\–\•\*\d\.\)\s]+/, "")
      .trim();

    if (desc.length < 3) continue;

    const match = findBestCatalogMatch(desc, catalog);
    const scope = match?.segment && match.segment !== "Geral" ? match.segment : classifyScope(desc);
    const isService = scope === "Projeto e Serviços Técnicos" || match?.kind === "servico";

    let competitorUnitPrice = 0;
    if (prices.length >= 2) {
      competitorUnitPrice = prices[0];
    } else if (prices.length === 1) {
      if (qty > 1 && match) {
        const refUnit = match.priceCents / 100;
        const asUnitDiff = Math.abs(prices[0] - refUnit);
        const asTotalDiff = Math.abs(prices[0] / qty - refUnit);
        competitorUnitPrice =
          asTotalDiff < asUnitDiff ? Number((prices[0] / qty).toFixed(2)) : prices[0];
      } else {
        competitorUnitPrice = prices[0];
      }
    }

    // Regra Cipriano: valores igualados ao concorrente — nunca com preço menor automático
    const ourUnitPrice =
      competitorUnitPrice > 0
        ? competitorUnitPrice
        : match
          ? Number((match.priceCents / 100).toFixed(2))
          : isService
            ? 1200
            : 350;

    if (competitorUnitPrice === 0 && match) {
      competitorUnitPrice = Number(((match.priceCents / 100) * 1.12).toFixed(2));
    }

    items.push({
      id: `comp-${items.length + 1}-${Date.now().toString(36)}`,
      scope,
      kind: isService ? "servico" : "equipamento",
      description: match ? match.description : desc,
      spec: match?.spec || "Especificação validada pelo setor técnico Cipriano Tech & Security",
      unit: match?.unit || (isService ? "vb" : "un"),
      qty,
      competitorUnitPrice,
      ourUnitPrice,
      matchedCatalogCode: match?.code ?? null,
      matchedCatalogId: match?.id ?? null,
    });
  }

  // Fallback keyword detection for unstructured WhatsApp messages
  if (items.length === 0) {
    const lower = rawText.toLowerCase();
    const keywords: Array<{ regex: RegExp; code: string; fallbackDesc: string; fallbackPrice: number }> = [
      { regex: /(\d+)?\s*(c[aâ]meras?|bullet|dome)/i, code: "CAM-0004", fallbackDesc: "Câmera IP 2 MP VIP 1230 B FC+", fallbackPrice: 448.41 },
      { regex: /(\d+)?\s*(nvr|gravador)/i, code: "CAM-0002", fallbackDesc: "GRAVADOR DIG.DE VIDEO NVD 3032", fallbackPrice: 1605.5 },
      { regex: /(\d+)?\s*(hd|disco|8tb|4tb)/i, code: "CAM-0006", fallbackDesc: "DISCO RIGIDO 8TB WD84PURZ", fallbackPrice: 995.11 },
      { regex: /(\d+)?\s*(switch|poe)/i, code: "RED-0008", fallbackDesc: "SWITCH 10 PORTAS 8P POE+ S1110G-PA", fallbackPrice: 830.77 },
      { regex: /(\d+)?\s*(facial|leitor|acesso)/i, code: "ACS-0001", fallbackDesc: "Leitor Facial Hikivision Ds-K1t673dx", fallbackPrice: 2087.03 },
      { regex: /(\d+)?\s*(rack)/i, code: "RED-0003", fallbackDesc: "Rack 8ux19px570mm Intelbras Preto", fallbackPrice: 505.7 },
      { regex: /(\d+)?\s*(nobreak)/i, code: "ENE-0005", fallbackDesc: "Nobreak Attiv 1800 Va - Sts", fallbackPrice: 2208.7 },
    ];

    for (const kw of keywords) {
      const m = lower.match(kw.regex);
      if (m) {
        const qty = Math.max(1, parseInt(m[1] ?? "1", 10) || 1);
        const cat = catalog.find((c) => c.code === kw.code);
        const unitPrice = cat ? Number((cat.priceCents / 100).toFixed(2)) : kw.fallbackPrice;
        items.push({
          id: `kw-${kw.code}-${Date.now()}`,
          scope: cat?.segment || classifyScope(kw.fallbackDesc),
          kind: "equipamento",
          description: cat?.description ?? kw.fallbackDesc,
          spec: cat?.spec ?? "Equipamento padrão Cipriano Tech & Security",
          unit: cat?.unit ?? "un",
          qty,
          competitorUnitPrice: Number((unitPrice * 1.12).toFixed(2)),
          ourUnitPrice: unitPrice,
          matchedCatalogCode: cat?.code ?? null,
          matchedCatalogId: cat?.id ?? null,
        });
      }
    }
  }

  return buildCompetitorSummary(items, "local", "Motor determinístico + Catálogo ERP", options);
}

export function buildCompetitorSummary(
  items: AnalyzedCompetitorItem[],
  provider: string,
  model: string,
  options?: {
    includeMisc5?: boolean;
    includeInfra10?: boolean;
    includeLabor?: boolean;
    targetDiscountPct?: number;
  }
): CompetitorAnalysisResult {
  const includeMisc5 = options?.includeMisc5 ?? true;
  const includeInfra10 = options?.includeInfra10 ?? true;
  const includeLabor = options?.includeLabor ?? true;

  const equipmentSubtotal = items
    .filter((i) => i.kind !== "servico")
    .reduce((sum, i) => sum + i.qty * i.ourUnitPrice, 0);

  const serviceSubtotal = items
    .filter((i) => i.kind === "servico")
    .reduce((sum, i) => sum + i.qty * i.ourUnitPrice, 0);

  const competitorTotal = items.reduce(
    (sum, i) => sum + i.qty * (i.competitorUnitPrice || i.ourUnitPrice),
    0
  );

  const indirectMiscValue = includeMisc5 ? Number((equipmentSubtotal * 0.05).toFixed(2)) : 0;
  const indirectInfraValue = includeInfra10 ? Number((equipmentSubtotal * 0.1).toFixed(2)) : 0;
  const hasExplicitLabor = items.some((i) => i.kind === "servico");
  const recommendedLaborValue =
    includeLabor && !hasExplicitLabor && equipmentSubtotal > 0
      ? Number(Math.max(850, equipmentSubtotal * 0.22).toFixed(2))
      : 0;

  const ourProjectedTotal = Number(
    (
      equipmentSubtotal +
      serviceSubtotal +
      indirectMiscValue +
      indirectInfraValue +
      recommendedLaborValue
    ).toFixed(2)
  );

  const scopes = Array.from(new Set(items.map((i) => i.scope)));
  const matchedCount = items.filter((i) => i.matchedCatalogCode).length;

  return {
    provider,
    model,
    summary: `${items.length} item(ns) extraído(s) em ${scopes.length || 1} escopo(s) · ${matchedCount} vinculado(s) automaticamente ao catálogo ERP Cipriano.`,
    scopes,
    items,
    competitorTotal: Number(competitorTotal.toFixed(2)),
    equipmentSubtotal: Number(equipmentSubtotal.toFixed(2)),
    indirectMiscValue,
    indirectInfraValue,
    recommendedLaborValue,
    ourProjectedTotal,
    savingsVsCompetitor: Number((competitorTotal - ourProjectedTotal).toFixed(2)),
  };
}

export function analysisToProposalItems(analysis: CompetitorAnalysisResult): ProposalItem[] {
  const result: ProposalItem[] = analysis.items.map((i) => ({
    id: i.id,
    catalogId: i.matchedCatalogId,
    kind: i.kind,
    scope: i.scope,
    desc: i.description,
    spec: i.spec,
    unit: i.unit,
    qty: i.qty,
    price: i.ourUnitPrice,
  }));

  if (analysis.indirectMiscValue > 0) {
    result.push({
      id: `indirect-misc-${Date.now()}`,
      kind: "equipamento",
      desc: "Miscelâneas de instalação e fixação",
      spec: "Conectores blindados, buchas, parafusos, abraçadeiras, caixas de passagem e vedação (5% sobre equipamentos)",
      unit: "vb",
      qty: 1,
      price: analysis.indirectMiscValue,
    });
  }

  if (analysis.indirectInfraValue > 0) {
    result.push({
      id: `indirect-infra-${Date.now()}`,
      kind: "equipamento",
      desc: "Infraestrutura seca, eletrodutos e canaletas",
      spec: "Eletrodutos rígidos/flexíveis, canaletas de proteção, curvas, conexões e suportes (10% sobre equipamentos)",
      unit: "vb",
      qty: 1,
      price: analysis.indirectInfraValue,
    });
  }

  if (analysis.recommendedLaborValue > 0) {
    result.push({
      id: `indirect-labor-${Date.now()}`,
      kind: "servico",
      desc: "Mão de obra técnica de instalação e comissionamento",
      spec: "Fixação física, passagem de cabos, conectorização, configuração de software, testes e entrega técnica",
      unit: "vb",
      qty: 1,
      price: analysis.recommendedLaborValue,
    });
  }

  return result;
}
