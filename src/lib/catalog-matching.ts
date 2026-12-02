import type { CompetitorItem } from "@/lib/references-analysis";
import { catalogSimilarity, catalogTokens, normalizeCatalogText } from "@/lib/catalog-smart";

export type CatalogMatchEntry = {
  id: string;
  code: string | null;
  model: string | null;
  brand: string | null;
  description: string;
  spec: string | null;
  unit: string;
  category: string;
  segment: string | null;
  priceCents: number;
  supplierPriceCents: number;
  marginPct: number;
  active: boolean;
};

export type CatalogMatchStatus = "found" | "similar" | "missing";

export type CatalogMatch = {
  itemId: string;
  itemDescription: string;
  itemQty: number;
  itemUnit: string;
  itemUnitPrice: number;
  itemLineTotal: number;
  itemScope: string;
  status: CatalogMatchStatus;
  /** Best catalog candidate (exact or similar). */
  candidateId: string | null;
  candidateDescription: string | null;
  candidateCode: string | null;
  candidatePriceCents: number;
  similarity: number;
  /** Up to 5 similar options for the user to choose from when we are not sure. */
  choices: { id: string; description: string; code: string | null; priceCents: number; brand: string | null; model: string | null }[];
};

const CONFIRM_THRESHOLD = 0.72;
const SIMILAR_THRESHOLD = 0.42;

function score(a: string, b: string, aBrand?: string | null, bBrand?: string | null, aModel?: string | null, bModel?: string | null) {
  const base = catalogSimilarity(a, b);
  const brandBonus = aBrand && bBrand && normalizeCatalogText(aBrand) === normalizeCatalogText(bBrand) ? 0.08 : 0;
  const modelBonus = aModel && bModel && normalizeCatalogText(aModel) === normalizeCatalogText(bModel) ? 0.15 : 0;
  return Math.min(1, base + brandBonus + modelBonus);
}

/**
 * Avalia se o catálogo cobre os produtos do concorrente:
 * - `found`: item já existe no catálogo (usa preço e dados do catálogo).
 * - `similar`: existe algo parecido — pede para o usuário escolher qual é o correto.
 * - `missing`: não existe nada parecido — precisa ser cadastrado no catálogo.
 */
export function matchCompetitorItems(items: CompetitorItem[], catalog: CatalogMatchEntry[]): CatalogMatch[] {
  const active = catalog.filter((entry) => entry.active);

  return items.map((item) => {
    let best: { entry: CatalogMatchEntry; similarity: number } | null = null;
    const scored = active.map((entry) => ({
      entry,
      similarity: score(
        item.description,
        entry.description,
        null,
        entry.brand,
        null,
        entry.model,
      ),
    }));
    scored.sort((a, b) => b.similarity - a.similarity);
    best = scored.length ? scored[0] : null;

    const choices = scored
      .filter((row) => row.similarity >= SIMILAR_THRESHOLD)
      .slice(0, 5)
      .map((row) => ({
        id: row.entry.id,
        description: row.entry.description,
        code: row.entry.code,
        priceCents: row.entry.priceCents,
        brand: row.entry.brand,
        model: row.entry.model,
      }));

    let status: CatalogMatchStatus = "missing";
    if (best && best.similarity >= CONFIRM_THRESHOLD) status = "found";
    else if (choices.length) status = "similar";

    return {
      itemId: item.id,
      itemDescription: item.description,
      itemQty: item.qty,
      itemUnit: item.unit,
      itemUnitPrice: item.unitPrice,
      itemLineTotal: item.lineTotal,
      itemScope: item.scopeName,
      status,
      candidateId: status === "found" ? best?.entry.id ?? null : null,
      candidateDescription: best?.entry.description ?? null,
      candidateCode: best?.entry.code ?? null,
      candidatePriceCents: best?.entry.priceCents ?? 0,
      similarity: Number(((best?.similarity ?? 0) * 100).toFixed(1)),
      choices,
    };
  });
}

export function summarizeCatalogMatches(matches: CatalogMatch[]) {
  const found = matches.filter((m) => m.status === "found");
  const similar = matches.filter((m) => m.status === "similar");
  const missing = matches.filter((m) => m.status === "missing");
  return {
    found,
    similar,
    missing,
    coveredPct: matches.length ? Math.round(((found.length + similar.length) / matches.length) * 100) : 0,
  };
}
