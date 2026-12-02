/**
 * Busca a imagem oficial do produto diretamente no site do fabricante (Intelbras, Hikvision,
 * Ubiquiti, Furukawa, WD, Control iD, Sec Power, etc.), priorizando domínios oficiais do
 * fabricante e validando o formato da imagem retornada.
 */

export interface ManufacturerImageResult {
  imageUrl: string | null;
  source: string | null;
}

const MANUFACTURER_DOMAINS: Array<{
  match: RegExp;
  hostHints: string[];
  domain: string;
  label: string;
}> = [
  {
    match: /intelbras|vip\s*\d|nvd\s*\d|vbox|attiv|fa1220|ef\s*1203|bt\s*4001|s11\d|s23\d/i,
    hostHints: ["intelbras.com", "intelbras.vtex"],
    domain: "intelbras.com",
    label: "Intelbras",
  },
  {
    match: /hikvision|hikivision|ds-k|ds-2cd|ds-76|colorvu/i,
    hostHints: ["hikvision.com"],
    domain: "hikvision.com",
    label: "Hikvision",
  },
  {
    match: /ubiquiti|unifi|u6\+|uap-/i,
    hostHints: ["ui.com", "ubnt.com", "ubiquiti"],
    domain: "ui.com",
    label: "Ubiquiti",
  },
  {
    match: /furukawa|sohoplus/i,
    hostHints: ["furukawa"],
    domain: "furukawalatam.com",
    label: "Furukawa",
  },
  {
    match: /wd\s*purple|wd84purz|western digital/i,
    hostHints: ["westerndigital.com", "wdc.com"],
    domain: "westerndigital.com",
    label: "Western Digital",
  },
  {
    match: /control\s*id|idface|idaccess|idflex/i,
    hostHints: ["controlid.com.br"],
    domain: "controlid.com.br",
    label: "Control iD",
  },
  {
    match: /sec\s*power|sp12-/i,
    hostHints: ["secpower.com.br"],
    domain: "secpower.com.br",
    label: "Sec Power",
  },
];

function isValidImageUrl(url: string): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (/(logo|favicon|icon|sprite|placeholder|blank|pixel|1x1|banner)/i.test(url)) return false;
  return true;
}

async function queryProductImages(query: string): Promise<string[]> {
  const variants = [query, `${query} produto`, `${query} foto oficial`];

  for (const q of variants) {
    try {
      const res = await fetch(
        `https://www.bing.com/images/async?q=${encodeURIComponent(q)}&first=1&count=14&mmasync=1`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "pt-BR,pt;q=0.9",
          },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (!res.ok) continue;
      const html = await res.text();
      const urls: string[] = [];
      const regex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/gi;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(html)) !== null) {
        const candidate = m[1].replace(/&amp;/g, "&").trim();
        if (isValidImageUrl(candidate) && !urls.includes(candidate)) {
          urls.push(candidate);
        }
      }
      if (urls.length > 0) return urls;
      // espera curta antes da próxima variante (evita bloqueio por frequência)
      await new Promise((resolve) => setTimeout(resolve, 1200));
    } catch {
      continue;
    }
  }

  return [];
}

/**
 * Valida se a URL realmente entrega uma imagem (HEAD/GET com content-type image/*).
 * Evita gravar no catálogo imagens quebradas, de redes sociais ou resultados irrelevantes.
 */
async function verifyImage(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Range: "bytes=0-2047",
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    return type.toLowerCase().startsWith("image/");
  } catch {
    return false;
  }
}

const STOP_TOKENS = new Set([
  "para",
  "com",
  "sobre",
  "equipamento",
  "seguranca",
  "eletronica",
  "especificacao",
  "tecnica",
  "comercial",
  "padrao",
  "garantia",
  "oficial",
  "fabricante",
  "produto",
  "imagem",
  "foto",
  "unidade",
  "servico",
  "item",
]);

/**
 * Gera tokens relevantes do produto (marca, modelo e palavras da descrição) e exige que
 * pelo menos um deles apareça na URL da imagem — isso descarta resultados irrelevantes
 * (fotos de hotel, prateleiras etc.) retornados por buscas genéricas.
 */
function relevanceTokens(params: {
  description: string;
  brand?: string | null;
  model?: string | null;
}): string[] {
  const raw = `${params.brand ?? ""} ${params.model ?? ""} ${params.description}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = raw
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOP_TOKENS.has(t));

  const unique = Array.from(new Set(tokens));
  return unique.slice(0, 14);
}

function isRelevant(url: string, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const lower = url.toLowerCase();

  // Tokens com dígitos são altamente discriminativos (ex.: "wd84purz", "3032", "k1t673dx", "s2328g").
  // Tokens genéricos exigem ao menos 2 coincidências para evitar falsos positivos (ex.: "disco").
  const distinctive = tokens.filter((t) => /\d/.test(t));
  const generic = tokens.filter((t) => !/\d/.test(t));

  if (distinctive.some((t) => lower.includes(t))) return true;

  const genericHits = generic.filter((t) => lower.includes(t)).length;
  return genericHits >= 2;
}

export async function findManufacturerImage(params: {
  description: string;
  brand?: string | null;
  model?: string | null;
}): Promise<ManufacturerImageResult> {
  const combined = `${params.brand ?? ""} ${params.model ?? ""} ${params.description}`.trim();
  if (!combined) return { imageUrl: null, source: null };

  const detected = MANUFACTURER_DOMAINS.find((m) => m.match.test(combined));
  const brandLabel = params.brand?.trim() || detected?.label || "";

  // Query prioriza a descrição técnica do item (mais específica que marca+modelo sozinho),
  // evitando falsos positivos com termos ambíguos (ex: "Sec Power" x SEC).
  const cleanQuery = (
    params.description.trim().length > 8
      ? `${params.description.trim()} ${brandLabel}`.trim()
      : `${brandLabel} ${params.model ?? ""}`.trim()
  )
    .replace(/["'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = relevanceTokens(params);

  // 1. Busca priorizando o host oficial do fabricante
  const candidates = (await queryProductImages(cleanQuery)).filter((u) =>
    isRelevant(u, tokens)
  );

  const officialCandidates = detected
    ? candidates.filter((url) =>
        detected.hostHints.some((h) => url.toLowerCase().includes(h))
      )
    : [];

  for (const url of officialCandidates.slice(0, 4)) {
    if (await verifyImage(url)) {
      return { imageUrl: url, source: `Fabricante oficial (${detected!.label})` };
    }
  }

  // 2. Consulta explícita no site oficial do fabricante
  if (detected) {
    const siteCandidates = (
      await queryProductImages(`site:${detected.domain} ${cleanQuery}`)
    ).filter((u) => isRelevant(u, tokens));
    for (const url of siteCandidates.slice(0, 4)) {
      if (await verifyImage(url)) {
        return { imageUrl: url, source: `Fabricante oficial (${detected.label})` };
      }
    }
  }

  // 3. Fallback: primeira foto de produto relevante que responda como imagem válida
  for (const url of candidates.slice(0, 6)) {
    if (await verifyImage(url)) {
      return {
        imageUrl: url,
        source: detected ? `Catálogo de produto (${detected.label})` : "Catálogo de produto",
      };
    }
  }

  return { imageUrl: null, source: null };
}
