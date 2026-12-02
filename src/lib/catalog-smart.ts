export type CatalogComparable = {
  id?: string;
  code?: string | null;
  model?: string | null;
  brand?: string | null;
  kind?: string | null;
  category?: string | null;
  segment?: string | null;
  description: string;
  spec?: string | null;
  active?: boolean;
};

const STOP_WORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "para",
  "com",
  "sem",
  "em",
  "por",
  "e",
  "ou",
  "un",
  "und",
  "item",
]);

export function normalizeCatalogText(value: string | null | undefined): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function singularize(word: string): string {
  if (word.length > 4 && word.endsWith("oes")) return word.slice(0, -3) + "ao";
  if (word.length > 4 && word.endsWith("ais")) return word.slice(0, -3) + "al";
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function catalogTokens(value: string): string[] {
  return normalizeCatalogText(value)
    .split(/[\s/]+/)
    .map(singularize)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/** Detecta códigos de modelo alfanuméricos na descrição (ex.: DS-2CD2087G2, VIP-3430, SF-800, iDFace). */
export function extractImplicitModel(description: string, explicitModel?: string | null): string {
  const cleanExplicit = String(explicitModel ?? "").trim();
  if (cleanExplicit) return normalizeCatalogText(cleanExplicit).replace(/\s+/g, "");
  const matches =
    String(description ?? "").match(
      /\b(?:DS-[A-Z0-9-]+|VIP\s*\d{3,5}[A-Z0-9-]*|MHDX\s*\d{3,5}|NVD\s*\d{3,5}|iDFace[A-Za-z0-9-]*|iDAccess[A-Za-z0-9-]*|SS\s*\d{3,5}[A-Z0-9-]*|SF\s*\d{3,5}[A-Z0-9-]*|SG\s*\d{3,5}[A-Z0-9-]*|AMT\s*\d{3,5}[A-Z0-9-]*|ELC\s*\d{3,5}[A-Z0-9-]*|XNB\s*\d{3,5}[A-Z0-9-]*|SNB\s*\d{3,5}[A-Z0-9-]*|[A-Z]{2,5}-?\d{3,6}[A-Z0-9-]*)\b/gi,
    ) ?? [];
  const filtered = matches.filter((m) => !/^(?:CAT6|CAT5E|IP67|IP66|IK10|POE|1080P|220V|127V)$/i.test(m.trim()));
  if (!filtered.length) return "";
  return normalizeCatalogText(filtered[0]).replace(/\s+/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function catalogSimilarity(a: string, b: string): number {
  const na = normalizeCatalogText(a);
  const nb = normalizeCatalogText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const maxLen = Math.max(na.length, nb.length);
  const charSim = maxLen > 0 ? 1 - levenshtein(na, nb) / maxLen : 0;

  const ta = new Set(catalogTokens(a));
  const tb = new Set(catalogTokens(b));
  if (!ta.size || !tb.size) return charSim;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  const union = ta.size + tb.size - inter;
  const jaccard = union > 0 ? inter / union : 0;

  return Math.max(charSim, jaccard * 0.96 + charSim * 0.04);
}

export type CatalogConflict = {
  reason: "duplicate_code" | "same_or_similar";
  existing: CatalogComparable;
  similarity: number;
  message: string;
};

/**
 * Verifica se o produto já existe ou é muito semelhante a outro ativo no catálogo.
 * Regra solicitada: bloqueia igual ou semelhante, A MENOS QUE seja um modelo diferente.
 */
export function findSimilarCatalogConflict(
  candidate: CatalogComparable,
  existingList: CatalogComparable[],
): CatalogConflict | null {
  const candCode = normalizeCatalogText(candidate.code).replace(/\s+/g, "");
  const candDesc = normalizeCatalogText(candidate.description);
  if (!candDesc) return null;

  const candExplicitModel = normalizeCatalogText(candidate.model).replace(/\s+/g, "");
  const candModel = extractImplicitModel(candidate.description, candidate.model);

  for (const row of existingList) {
    if (candidate.id && row.id === candidate.id) continue;
    if (row.active === false) continue;

    const rowCode = normalizeCatalogText(row.code).replace(/\s+/g, "");
    if (candCode && rowCode && candCode === rowCode) {
      return {
        reason: "duplicate_code",
        existing: row,
        similarity: 1,
        message: `O código "${candidate.code}" já pertence ao item "${row.description}". Gere um novo código automático.`,
      };
    }

    // Remove o próprio código de modelo da descrição para comparar o nome-base do produto
    const stripModel = (text: string, mdl?: string | null) => {
      let base = normalizeCatalogText(text);
      const m = normalizeCatalogText(mdl);
      if (m) base = base.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), " ").replace(/\s+/g, " ").trim();
      return base;
    };

    const rowExplicitModel = normalizeCatalogText(row.model).replace(/\s+/g, "");
    const rowModel = extractImplicitModel(row.description, row.model);

    const directSim = catalogSimilarity(candidate.description, row.description);
    const baseSim = catalogSimilarity(
      stripModel(candidate.description, candidate.model),
      stripModel(row.description, row.model),
    );
    const sim = Math.max(directSim, candExplicitModel || rowExplicitModel ? baseSim : directSim);

    const isSimilarOrEqual = directSim >= 0.84 || (baseSim >= 0.88 && Boolean(candDesc));
    if (!isSimilarOrEqual) continue;

    // Se há modelos distintos explícitos (ou detectados) entre o novo e o existente, permite cadastrar!
    const hasDistinctExplicitModels =
      Boolean(candExplicitModel) && candExplicitModel !== rowExplicitModel && candExplicitModel !== rowModel;
    const hasDistinctDetectedModels =
      Boolean(candModel) && Boolean(rowModel) && candModel !== rowModel;

    if (hasDistinctExplicitModels || hasDistinctDetectedModels) {
      continue;
    }

    const modelHint = row.model ? ` (modelo ${row.model})` : "";
    return {
      reason: "same_or_similar",
      existing: row,
      similarity: sim,
      message: `Produto igual ou muito semelhante já cadastrado: "${row.description}"${modelHint}. Se for o mesmo produto de outro modelo, informe o campo "Modelo" para diferenciá-lo.`,
    };
  }

  return null;
}

const PREFIX_MAP: { match: RegExp; prefix: string }[] = [
  { match: /camera|bullet|dome|speed\s*dome|colorvu|cftv/i, prefix: "CAM" },
  { match: /\bnvr\b|\bdvr\b|mhdx|gravador/i, prefix: "NVR" },
  { match: /facial|biometr|leitor|controlador|acesso|catraca|fechadura|eletroima|botoeira|tag|rfid/i, prefix: "ACS" },
  { match: /switch|roteador|access\s*point|wifi|wi-fi|patch|rack|poe|fibra|cabo|cat6|cat5/i, prefix: "RED" },
  { match: /nobreak|fonte|bateria|dps|aterramento|energia|quadro|disjuntor/i, prefix: "ENE" },
  { match: /cerca|concertina|alarme|sensor|sirene|perimetr|iva|ivp/i, prefix: "PER" },
  { match: /interfon|videoporteiro|porteiro/i, prefix: "INT" },
  { match: /mao de obra|instalacao|configuracao|projeto|treinamento|manutencao|suporte|vistoria/i, prefix: "SRV" },
];

export function resolveCodePrefix(input: { kind?: string | null; category?: string | null; segment?: string | null; description?: string | null }): string {
  if (input.kind === "servico") return "SRV";
  const probe = normalizeCatalogText([input.description, input.category, input.segment].filter(Boolean).join(" "));
  for (const rule of PREFIX_MAP) {
    if (rule.match.test(probe)) return rule.prefix;
  }
  const letters = normalizeCatalogText(input.category || input.segment || "EQP")
    .replace(/[^a-z]/g, "")
    .toUpperCase();
  return (letters.slice(0, 3) || "EQP").padEnd(3, "X");
}

/** Gera código automático único (ex.: CAM-0001, ACS-0002, SRV-0001) respeitando os códigos existentes. */
export function generateCatalogCode(
  input: { kind?: string | null; category?: string | null; segment?: string | null; description?: string | null },
  existingCodes: (string | null | undefined)[],
): string {
  const prefix = resolveCodePrefix(input);
  const taken = new Set(existingCodes.map((c) => String(c ?? "").trim().toUpperCase()).filter(Boolean));
  let maxSeq = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`, "i");
  for (const code of taken) {
    const m = code.match(re);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  let next = maxSeq + 1;
  let candidate = `${prefix}-${String(next).padStart(4, "0")}`;
  while (taken.has(candidate.toUpperCase())) {
    next++;
    candidate = `${prefix}-${String(next).padStart(4, "0")}`;
  }
  return candidate;
}

export type CatalogAiSuggestion = {
  code: string;
  model: string;
  brand: string;
  kind: "equipamento" | "servico";
  category: string;
  segment: string;
  unit: string;
  spec: string;
  tags: string;
  warranty: string;
  leadTime: string;
};

const BRANDS: [RegExp, string][] = [
  [/\bhikvision\b|\bds-2cd|\bds-76|\bds-k1/i, "Hikvision"],
  [/\bintelbras\b|\bvip\s*\d|\bmhdx|\bnvd\b|\bamt\b|\belc\b|\bss\s*\d/i, "Intelbras"],
  [/\bcontrol\s*id\b|\bidface\b|\bidaccess\b|\bidblock\b/i, "Control iD"],
  [/\bdahua\b|\bipc-hfw/i, "Dahua"],
  [/\bubiquiti\b|\bunifi\b/i, "Ubiquiti"],
  [/\btp-?link\b|\bomada\b/i, "TP-Link"],
  [/\bfurukawa\b|\bsohoplus\b/i, "Furukawa"],
  [/\bnice\b|\blinear\b/i, "Nice"],
  [/\bjfl\b/i, "JFL"],
  [/\bnhn\b|\bpsa\b|\blacerda\b|\bapc\b|\bragtech\b|\bsms\b/i, "SMS"],
  [/\bclamper\b/i, "Clamper"],
];

/** Preenche campos técnicos a partir do nome/modelo mesmo sem chave de IA externa. */
export function inferCatalogAttributes(
  input: {
    description: string;
    model?: string;
    brand?: string;
    category?: string;
    segment?: string;
    kind?: string;
  },
  existingCodes: (string | null | undefined)[],
): CatalogAiSuggestion {
  const raw = `${input.description} ${input.model ?? ""}`.trim();
  const norm = normalizeCatalogText(raw);

  let brand = (input.brand ?? "").trim();
  if (!brand) {
    for (const [re, label] of BRANDS) {
      if (re.test(raw)) {
        brand = label;
        break;
      }
    }
  }

  let model = (input.model ?? "").trim();
  if (!model) {
    const m = raw.match(
      /\b(DS-[A-Z0-9-]+|VIP\s*\d{3,5}[A-Z0-9-]*|MHDX\s*\d{3,5}|NVD\s*\d{3,5}|iDFace[A-Za-z0-9-]*|iDAccess[A-Za-z0-9-]*|SS\s*\d{3,5}[A-Z0-9-]*|SF\s*\d{3,5}[A-Z0-9-]*|SG\s*\d{3,5}[A-Z0-9-]*|AMT\s*\d{3,5}[A-Z0-9-]*|ELC\s*\d{3,5}[A-Z0-9-]*|[A-Z]{2,5}-\d{3,6}[A-Z0-9-]*)\b/i,
    );
    if (m && !/^(CAT6|IP67|IP66|IK10)$/i.test(m[1])) model = m[1].toUpperCase();
  }

  const isService =
    input.kind === "servico" ||
    /\b(mao de obra|instalacao|configuracao|comissionamento|treinamento|projeto|art\b|manutencao|suporte|vistoria)\b/.test(norm);
  const kind: "equipamento" | "servico" = isService ? "servico" : "equipamento";

  let category = "CFTV";
  let segment = "CFTV IP";
  let unit = isService ? "vb" : "un";
  let spec = "Especificação técnica comercial padrão Cipriano · garantia oficial do fabricante";
  let tags = "seguranca eletronica";

  if (isService) {
    category = "Serviços";
    segment = "Projeto e Serviços Técnicos";
    unit = /ponto/.test(norm) ? "ponto" : /hora/.test(norm) ? "h" : /mensal|mes/.test(norm) ? "mês" : "vb";
    spec = "Execução por equipe técnica própria conforme boas práticas ABNT, testes em campo e comissionamento";
    tags = "servico, instalacao, comissionamento";
  } else if (/camera|bullet|dome|speed|colorvu|cftv/.test(norm)) {
    category = "CFTV";
    segment = "CFTV IP";
    const res = /4k|8mp/.test(norm) ? "4K (8 MP)" : /4mp|2k/.test(norm) ? "4 MP" : /2mp|1080p|full\s*hd/.test(norm) ? "Full HD 1080p" : "IP PoE";
    const housing = /dome/.test(norm) ? "Dome" : /speed/.test(norm) ? "Speed Dome PTZ" : "Bullet";
    spec = `Câmera IP ${housing} ${res} · PoE IEEE 802.3af · H.265+ · WDR · proteção IP67`;
    tags = `cftv, camera ip, ${housing.toLowerCase()}, poe`;
  } else if (/\bnvr\b|\bdvr\b|mhdx|nvd|gravador|\bhd\b|wd\s*purple|skyhawk/.test(norm)) {
    category = "CFTV";
    segment = "CFTV IP";
    spec = /purple|skyhawk|\bhd\b|\d+\s*tb/.test(norm)
      ? "Disco rígido para CFTV 24×7 · operação contínua · alta confiabilidade"
      : "Gravador digital de vídeo IP · compressão H.265+ · acesso remoto seguro · ONVIF";
    tags = "cftv, gravacao, nvr, armazenamento";
  } else if (/facial|biometr|acesso|fechadura|eletroima|catraca|botoeira|rfid|tag|controlador/.test(norm)) {
    category = "Acesso";
    segment = "Controle de Acesso";
    unit = /porta/.test(norm) ? "porta" : "un";
    spec = /fechadura|eletroima/.test(norm)
      ? "Fechadura eletromagnética 150 kgf · sensor de estado de porta · suporte incluso"
      : "Controlador de acesso IP · reconhecimento rápido · TCP/IP · integração com fechadura e botoeira";
    tags = "controle de acesso, facial, portaria, rfid";
  } else if (/switch|rack|patch|cabo|cat6|cat5|fibra|roteador|wifi|wi-fi|conector|rj45/.test(norm)) {
    category = "Rede";
    segment = "Rede e Infraestrutura";
    unit = /cabo|fibra/.test(norm) && !/caixa/.test(norm) ? "m" : /caixa/.test(norm) ? "cx" : "un";
    spec = /switch/.test(norm)
      ? "Switch PoE IEEE 802.3af/at · portas Gigabit uplink · proteção contra surtos"
      : /rack/.test(norm)
        ? "Rack padrão 19 polegadas em aço tratado · porta com chave · ventilação e régua PDU"
        : "Infraestrutura de rede estruturada homologada · alta performance para tráfego IP";
    tags = "rede, infraestrutura, poe, cabeamento";
  } else if (/nobreak|fonte|bateria|dps|aterramento|quadro|regua/.test(norm)) {
    category = "Energia";
    segment = "Rede e Infraestrutura";
    spec = /nobreak/.test(norm)
      ? "Nobreak interativo/senoidal · proteção contra subtensão, sobretensão e curto-circuito"
      : "Alimentação estabilizada e proteção elétrica dimensionada para sistemas críticos";
    tags = "energia, protecao, nobreak, fonte";
  } else if (/cerca|alarme|sensor|sirene|iva|ivp|concertina|perimetr/.test(norm)) {
    category = /alarme|sensor|sirene/.test(norm) ? "Alarme" : "Perímetro";
    segment = "Perímetro e Alarme";
    unit = /metro|\bm\b/.test(norm) ? "m" : "un";
    spec = "Proteção perimetral e detecção de intrusão com supervisão de zonas e bateria selada";
    tags = "perimetro, alarme, intrusao, sensor";
  } else if (/interfon|videoporteiro|porteiro/.test(norm)) {
    category = "Interfonia";
    segment = "Controle de Acesso";
    spec = "Interfonia IP com protocolo SIP, áudio cristalino e acionamento de fechadura";
    tags = "interfonia, sip, comunicacao";
  }

  const code = generateCatalogCode({ kind, category, segment, description: input.description }, existingCodes);
  const warranty = isService ? "12 meses mão de obra" : "12 meses fabricante";
  const leadTime = isService ? "Conforme cronograma da obra" : "5 a 10 dias úteis";

  return {
    code,
    model,
    brand,
    kind,
    category,
    segment,
    unit,
    spec,
    tags,
    warranty,
    leadTime,
  };
}
