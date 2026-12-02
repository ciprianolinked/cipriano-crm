import { normalizeOsText } from "@/lib/os-rewrite";
import type { ProposalItem, ProposalSection } from "@/lib/proposal/types";
import { brl } from "@/lib/brand";

export type BudgetSlice = { scope: string; qty: number; unit: string; desc: string; unitPrice: number; lineTotal: number };
export type BudgetSnapshot = { lines: BudgetSlice[]; subtotalCents: number; offCents: number; totalCents: number; discountPct: number };

/** Match currency values only: IPs, dates and counts must not be confused with money. */
export const numericTokens = (value: string): string[] =>
  (value.match(/R\$\s*[\d.]+,\d{2}/g) ?? []).map((token) => {
    const raw = token.replace(/R\$\s*/, "").replace(/\./g, "").replace(",", ".");
    return raw;
  });

export function budgetFingerprint(snapshot: BudgetSnapshot): string {
  return JSON.stringify({
    lines: snapshot.lines.map((line) => [line.scope, line.desc, line.qty, line.unitPrice]),
    subtotal: snapshot.subtotalCents,
    discount: snapshot.discountPct,
    total: snapshot.totalCents,
  });
}

export function buildBudgetSnapshot(items: ProposalItem[], subtotalCents: number, totalCents: number, discountPct: number): BudgetSnapshot {
  const lines = items.map((item) => ({
    scope: item.scope?.trim() || (item.kind === "servico" ? "Serviços" : "Equipamentos"),
    qty: item.qty,
    unit: item.unit,
    desc: item.desc,
    unitPrice: item.price,
    lineTotal: item.price * item.qty,
  }));
  lines.sort((a, b) => a.scope.localeCompare(b.scope, "pt-BR") || a.desc.localeCompare(b.desc, "pt-BR"));
  return { lines, subtotalCents, offCents: subtotalCents - totalCents, totalCents, discountPct };
}

export function budgetCompact(snapshot: BudgetSnapshot): string {
  const grouped = new Map<string, BudgetSlice[]>();
  for (const line of snapshot.lines) {
    if (!grouped.has(line.scope)) grouped.set(line.scope, []);
    grouped.get(line.scope)!.push(line);
  }
  const scopes = [...grouped.entries()].map(([scope, lines]) => {
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    return [
      `Escopo ${scope}:`,
      ...lines.map((line) => `- ${line.qty} ${line.unit} | ${line.desc} | unitário ${brl(line.unitPrice)} | total ${brl(line.lineTotal)}`),
      `Subtotal ${scope}: ${brl(subtotal)}`,
    ].join("\n");
  });
  return [
    ...scopes,
    `Subtotal: ${brl(snapshot.subtotalCents / 100)}`,
    `Desconto: ${snapshot.discountPct}% (${brl(snapshot.offCents / 100)})`,
    `Total: ${brl(snapshot.totalCents / 100)}`,
  ].join("\n");
}

export type ReanalyzableSection = { id: string; title: string; body: string };

/** Scope, equipment and integration sections only. Commercial terms are never rewritten. */
export function reanalyzableSections(sections: ProposalSection[]): ReanalyzableSection[] {
  return sections
    .filter((section) => /^(escopo-|escopo$|equipamentos$|integracao$)/.test(section.id))
    .map(({ id, title, body }) => ({ id, title, body }));
}

export function reanalysisSystemPrompt(): string {
  return [
    "Você revisa a redação de propostas técnicas de segurança eletrônica da Cipriano Tech & Security.",
    "META: fazer cada bloco de escopo, equipamentos e integração descrever EXATAMENTE a lista de itens e os valores atuais da proposta, com linguagem formal, objetiva e presentation-ready.",
    "REGRAS:",
    "1. Use somente equipamentos, serviços, quantidades, unidades e preços que aparecem no ORÇAMENTO ATUAL. Se um item saiu do orçamento, remova toda menção a ele no texto.",
    "2. Preserve integralmente os números, preços e quantidades do orçamento atual. Não altere decimais, não arredonde, não aplique novos descontos nem acrescente itens.",
    "3. Um preço unitário nunca é substituído pelo subtotal da linha. Confira a distinção antes de escrever.",
    "4. Não escreva 'R$ R$', erre aspas, troque ponto por vírgula em IP/metrogem ou invente especificações técnicas.",
    "5. Escopos de CFTV IP e Controle de Acesso permanecem separados. O texto de integração explica a infraestrutura de rede compartilhada sem duplicar itens.",
    "6. Para cada item inclua: quantidade, unidade, descrição, unitário e total da linha, exatamente como no orçamento.",
    "7. Diagrams, fotos e plantas citadas na legenda das imagens devem permanecer associadas ao seu escopo, sem inventar conteúdo.",
    "8. Responda somente JSON com uma chave 'sections' contendo um array de objetos {id, body}. Use os mesmos IDs recebidos. Sem markdown, sem texto fora do JSON.",
  ].join("\n");
}

export function reanalysisUserPrompt(input: {
  clientName: string;
  site: string;
  kicker: string;
  budget: BudgetSnapshot;
  sections: ReanalyzableSection[];
  imageCaptions: string[];
}): string {
  return JSON.stringify({
    cliente: input.clientName,
    local: input.site,
    documento: input.kicker,
    orcamentoAtual: budgetCompact(input.budget),
    blocosParaRevisar: input.sections,
    imagensVinculadas: input.imageCaptions,
    aviso: "O orçamento atual é a única fonte de verdade. Não use o texto antigo como fonte de itens ou valores.",
  });
}

/** Reject any revision that changes money/number facts or drops a block silently. */
export function validateReanalysis(
  payload: unknown,
  source: ReanalyzableSection[],
  budget: BudgetSnapshot,
): { sections: ReanalyzableSection[]; changed: string[] } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("A IA não devolveu blocos válidos. Nenhum texto foi alterado.");
  }
  const incoming = (payload as { sections?: unknown }).sections;
  if (!Array.isArray(incoming)) throw new Error("A IA não devolveu a lista de blocos. Nenhum texto foi alterado.");
  const result: ReanalyzableSection[] = [];
  const changed: string[] = [];
  for (const original of source) {
    const candidate = incoming.find((entry) => entry && typeof entry === "object" && (entry as { id?: string }).id === original.id) as
      | { id?: string; body?: unknown }
      | undefined;
    if (!candidate || typeof candidate.body !== "string" || !candidate.body.trim()) {
      throw new Error(`A IA omitiu o bloco “${original.title}”. Nenhum texto foi alterado.`);
    }
    const revised = candidate.body.normalize("NFC").trim();
    if (revised.length > 24000) throw new Error(`Bloco “${original.title}” excede o limite de 24 mil caracteres.`);
    const foundMoney = numericTokens(revised).map((token) => Math.round(Number(token) * 100));
    const isIntegration = /integra/i.test(original.id) || /integra/i.test(original.title);
    const scopeLines = isIntegration
      ? budget.lines
      : budget.lines.filter((line) => original.title.toLowerCase().includes(line.scope.toLowerCase().replace(/^escopo\s*·?\s*/, "")));
    // Every scope section repeats a header listing showing unit and line totals; enforce both.
    const expected = isIntegration
      ? [budget.totalCents]
      : scopeLines.flatMap((line) => [Math.round(line.unitPrice * 100), Math.round(line.lineTotal * 100)]);
    for (const value of expected) {
      if (!foundMoney.includes(value)) {
        throw new Error(`A IA alterou ou omitiu um valor de R$ ${(value / 100).toFixed(2)} em “${original.title}”. Nenhum texto foi alterado.`);
      }
    }
    for (const line of isIntegration ? [] : scopeLines) {
      if (!revised.toLowerCase().includes(line.desc.toLowerCase().slice(0, 24))) {
        throw new Error(`A IA omitiu o item “${line.desc}” em “${original.title}”. Nenhum texto foi alterado.`);
      }
    }
    if (normalizeOsText(revised) !== normalizeOsText(original.body)) {
      result.push({ id: original.id, title: original.title, body: revised });
      changed.push(original.title);
    }
  }
  return { sections: result, changed };
}
