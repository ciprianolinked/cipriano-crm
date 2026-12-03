import type { ProposalItem } from "@/db/schema";
import { calcSalePriceFromCost } from "@/lib/format";

export type ProposalScopeGroup = {
  scope: string;
  items: Array<{ item: ProposalItem; index: number }>;
};

export const PROPOSAL_SEGMENTS = [
  "CFTV IP",
  "Controle de Acesso",
  "Rede e Infraestrutura",
  "Energia e Proteção",
  "Alarme e Perímetro",
  "Projeto e Serviços Técnicos",
  "Manutenção Mensal",
];

/** Segmento exibido para itens antigos que não possuem um escopo explícito. */
export function defaultScopeOf(item: ProposalItem): string {
  return (
    item.scope?.trim() ||
    (item.kind === "servico" ? "Projeto e Serviços Técnicos" : "Equipamentos e Infraestrutura")
  );
}

/** Preserva a ordem da primeira ocorrência de cada segmento e a ordem de suas linhas. */
export function buildScopeGroups(items: ProposalItem[]): ProposalScopeGroup[] {
  const groups: ProposalScopeGroup[] = [];
  items.forEach((item, index) => {
    const scope = defaultScopeOf(item);
    let group = groups.find((candidate) => candidate.scope === scope);
    if (!group) {
      group = { scope, items: [] };
      groups.push(group);
    }
    group.items.push({ item, index });
  });
  return groups;
}

/**
 * Move uma linha para antes/depois de outra, inclusive para outro segmento.
 * O alvo determina o segmento; as demais linhas e grupos mantêm sua ordem.
 */
export function moveProposalItem(
  items: ProposalItem[],
  sourceId: string,
  targetId: string,
  placement: "before" | "after"
): ProposalItem[] {
  if (sourceId === targetId) return items;

  const groups = buildScopeGroups(items).map((group) => ({
    scope: group.scope,
    items: group.items.map(({ item }) => item),
  }));
  const sourceGroup = groups.find((group) => group.items.some((item) => item.id === sourceId));
  const targetGroup = groups.find((group) => group.items.some((item) => item.id === targetId));
  if (!sourceGroup || !targetGroup) return items;

  const sourceIndex = sourceGroup.items.findIndex((item) => item.id === sourceId);
  const [source] = sourceGroup.items.splice(sourceIndex, 1);
  const targetIndex = targetGroup.items.findIndex((item) => item.id === targetId);
  if (targetIndex < 0) return items;

  // Mudar de grupo altera somente o segmento do item movido, nunca o dos vizinhos.
  const moved = sourceGroup.scope === targetGroup.scope ? source : { ...source, scope: targetGroup.scope };
  targetGroup.items.splice(targetIndex + (placement === "after" ? 1 : 0), 0, moved);
  return groups.flatMap((group) => group.items);
}

/** Insere uma nova linha ao final do segmento, sem mesclar produtos repetidos. */
export function insertProposalItem(
  items: ProposalItem[],
  item: ProposalItem,
  scope: string
): ProposalItem[] {
  const destination = scope.trim() || defaultScopeOf(item);
  const next = [...items];
  let lastIndex = -1;
  next.forEach((candidate, index) => {
    if (defaultScopeOf(candidate) === destination) lastIndex = index;
  });
  next.splice(lastIndex < 0 ? next.length : lastIndex + 1, 0, { ...item, scope: destination });
  return next;
}

/** Duplica uma linha abaixo da original mantendo quantidade, preços, imagem e segmento. */
export function duplicateProposalItem(
  items: ProposalItem[],
  sourceId: string,
  newId: string
): ProposalItem[] {
  const index = items.findIndex((item) => item.id === sourceId);
  if (index < 0 || items.some((item) => item.id === newId)) return items;
  const next = [...items];
  next.splice(index + 1, 0, { ...items[index], id: newId });
  return next;
}

export interface ProposalCatalogProduct {
  id: string;
  kind: string;
  description: string;
  spec: string | null;
  unit: string | null;
  supplierPriceCents: number;
  priceCents: number;
  imageUrl: string | null;
}

/**
 * Substitui somente o conteúdo da linha pelo produto escolhido no catálogo.
 * Posição, identidade da linha, segmento, quantidade e ajustes individuais são preservados.
 */
export function replaceProposalItem(
  items: ProposalItem[],
  itemId: string,
  product: ProposalCatalogProduct,
  proposalMarkupPct: number,
  proposalBdiPct: number,
  quantity?: number
): ProposalItem[] {
  const index = items.findIndex((item) => item.id === itemId);
  if (index < 0) return items;
  const previous = items[index];
  const baseCost = Number(((product.supplierPriceCents || product.priceCents || 0) / 100).toFixed(2));
  const markup = previous.markupPct ?? proposalMarkupPct;
  const bdi = previous.bdiPct ?? proposalBdiPct;
  const next = [...items];
  next[index] = {
    ...previous,
    catalogId: product.id,
    kind: product.kind === "servico" ? "servico" : product.kind === "material" ? "material" : "equipamento",
    scope: defaultScopeOf(previous),
    auto: undefined,
    desc: product.description,
    spec: product.spec || "",
    unit: product.unit || "un",
    qty: Number.isFinite(quantity) && Number(quantity) > 0 ? Number(quantity) : previous.qty,
    cost: baseCost,
    price: calcSalePriceFromCost(baseCost, markup, bdi),
    imageUrl: product.imageUrl || null,
    showImage: previous.showImage !== false,
  };
  return next;
}
