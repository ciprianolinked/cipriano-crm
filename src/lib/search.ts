/**
 * Busca tolerante a acentos, variações e erros de digitação (fuzzy search).
 * Usada em Catálogo, Propostas, Clientes, CRM e no seletor de itens da proposta.
 */

export function normalizeText(input: string | null | undefined): string {
  return (input ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string | null | undefined): string[] {
  return normalizeText(input).split(" ").filter(Boolean);
}

/** Distância de edição limitada (para detectar erros de digitação). */
function boundedEditDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > max) return max + 1;
    prev = curr;
  }
  return prev[b.length];
}

/** Sinônimos técnicos comuns no segmento de segurança eletrônica. */
const SYNONYM_GROUPS: string[][] = [
  ["nvr", "nvd", "dvr", "gravador", "gravadores"],
  ["camera", "cameras", "cam", "cftv"],
  ["hd", "disco", "hdd", "ssd", "armazenamento"],
  ["switch", "comutador", "sw"],
  ["cabo", "cabos", "cabeamento", "cabead"],
  ["leitor", "leitores", "facial", "biometr"],
  ["nobreak", "nobreaks", "ups", "estabilizad"],
  ["fonte", "fontes", "alimentacao"],
  ["manutencao", "manutencao", "manut", "preventiva", "corretiva"],
  ["instalacao", "instalacao", "instal", "montagem"],
  ["servico", "servico", "servicos", "mobra", "tecnica"],
];

function areSynonyms(a: string, b: string): boolean {
  return SYNONYM_GROUPS.some((group) => {
    const inA = group.some((g) => a === g || (g.length >= 4 && a.startsWith(g.slice(0, 4))));
    const inB = group.some((g) => b === g || (g.length >= 4 && b.startsWith(g.slice(0, 4))));
    return inA && inB;
  });
}

function tokenMatches(haystackToken: string, queryToken: string): boolean {
  if (!queryToken) return true;
  if (!haystackToken) return false;
  if (haystackToken === queryToken) return true;

  // prefixo / contenção (digitação parcial, semelhante)
  if (queryToken.length >= 2 && haystackToken.startsWith(queryToken)) return true;
  if (haystackToken.length >= 3 && queryToken.startsWith(haystackToken)) return true;
  if (queryToken.length >= 3 && haystackToken.includes(queryToken)) return true;
  if (haystackToken.length >= 4 && queryToken.includes(haystackToken)) return true;

  // sinônimos técnicos (ex.: "nvr" x "gravador", "camera" x "cftv")
  if (areSynonyms(haystackToken, queryToken)) return true;

  // erro de digitação / palavra semelhante
  const threshold = queryToken.length >= 7 ? 2 : queryToken.length >= 3 ? 1 : 0;
  if (threshold > 0 && Math.abs(haystackToken.length - queryToken.length) <= threshold) {
    return boundedEditDistance(haystackToken, queryToken, threshold) <= threshold;
  }

  return false;
}

/** Um token da busca pode ser a junção de dois tokens do texto (ex.: "2mp" x "2" + "mp"). */
function matchesJoinedTokens(haystackTokens: string[], queryToken: string): boolean {
  if (queryToken.length < 3) return false;
  for (let i = 0; i < haystackTokens.length - 1; i += 1) {
    const joined = haystackTokens[i] + haystackTokens[i + 1];
    if (joined === queryToken) return true;
    if (queryToken.length >= 3 && joined.includes(queryToken)) return true;
  }
  return false;
}

/**
 * Verifica se o texto (haystack) corresponde à busca (query), tolerando acentos,
 * variações de plural, abreviações e erros de digitação.
 */
export function matchesQuery(haystack: string | null | undefined, query: string | null | undefined): boolean {
  const q = normalizeText(query);
  if (!q) return true;

  const h = normalizeText(haystack);
  if (!h) return false;
  if (h.includes(q)) return true;

  const haystackTokens = h.split(" ");
  const queryTokens = q.split(" ").filter(Boolean);

  return queryTokens.every(
    (qt) => haystackTokens.some((ht) => tokenMatches(ht, qt)) || matchesJoinedTokens(haystackTokens, qt)
  );
}

/** Escore simples para ordenar resultados por relevância. */
export function scoreMatch(haystack: string | null | undefined, query: string | null | undefined): number {
  const q = normalizeText(query);
  const h = normalizeText(haystack);
  if (!q) return 0;
  if (h === q) return 100;
  if (h.startsWith(q)) return 80;
  if (h.includes(q)) return 60;
  return matchesQuery(haystack, query) ? 40 : 0;
}

interface CatalogLike {
  id: string;
  code?: string | null;
  description?: string | null;
  model?: string | null;
  brand?: string | null;
}

/**
 * Localiza o item do catálogo correspondente a um item da proposta.
 * Faz o vínculo por catalogId, ou por descrição/modelo/código normalizados
 * (mesmo com acentuação ou variações), permitindo sincronizar valores em tempo real.
 */
export function findCatalogMatch<T extends CatalogLike>(
  item: { catalogId?: string | null; desc?: string | null; spec?: string | null },
  list: T[]
): T | null {
  if (item.catalogId) {
    const byId = list.find((c) => c.id === item.catalogId);
    if (byId) return byId;
  }

  const itemText = normalizeText(`${item.desc ?? ""} ${item.spec ?? ""}`);
  if (!itemText) return null;

  // 1) Descrição idêntica (ignorando acentos/maiúsculas)
  const desc = normalizeText(item.desc);
  const exact = list.find((c) => normalizeText(c.description) === desc);
  if (exact) return exact;

  // 2) Modelo do catálogo presente na descrição do item (alto poder discriminativo)
  const byModel = list.find((c) => {
    const model = normalizeText(c.model);
    return model.length >= 4 && itemText.includes(model);
  });
  if (byModel) return byModel;

  // 3) Código do catálogo presente no texto do item
  const byCode = list.find((c) => {
    const code = normalizeText(c.code);
    return code.length >= 5 && itemText.includes(code);
  });
  if (byCode) return byCode;

  // 4) Descrição do catálogo contida no item (ou vice-versa) com bom nível de sobreposição
  const partial = list.find((c) => {
    const cd = normalizeText(c.description);
    if (cd.length < 8 || desc.length < 8) return false;
    return desc.includes(cd) || cd.includes(desc);
  });
  return partial ?? null;
}
