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
  try {
    const res = await fetch(
      `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=1&count=12&mmasync=1`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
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
    return urls;
  } catch {
    return [];
  }
}

export async function findManufacturerImage(params: {
  description: string;
  brand?: string | null;
  model?: string | null;
}): Promise<ManufacturerImageResult> {
  const combined = `${params.brand ?? ""} ${params.model ?? ""} ${params.description}`.trim();
  if (!combined) return { imageUrl: null, source: null };

  const detected = MANUFACTURER_DOMAINS.find((m) => m.match.test(combined));
  const cleanQuery = (
    params.model
      ? `${params.brand ?? detected?.label ?? ""} ${params.model}`
      : `${params.brand ?? detected?.label ?? ""} ${params.description}`
  )
    .replace(/["'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 1. Search with manufacturer name + model/description and prioritize official manufacturer hosts
  const candidates = await queryProductImages(cleanQuery);

  if (detected && candidates.length > 0) {
    const official = candidates.find((url) =>
      detected.hostHints.some((h) => url.toLowerCase().includes(h))
    );
    if (official) {
      return { imageUrl: official, source: `Fabricante oficial (${detected.label})` };
    }
  }

  // 2. If manufacturer detected, try explicit official site query
  if (detected) {
    const siteCandidates = await queryProductImages(`site:${detected.domain} ${cleanQuery}`);
    const official = siteCandidates[0];
    if (official) {
      return { imageUrl: official, source: `Fabricante oficial (${detected.label})` };
    }
  }

  // 3. Fallback to first clean high-resolution product photo found
  if (candidates.length > 0) {
    return {
      imageUrl: candidates[0],
      source: detected ? `Catálogo de produto (${detected.label})` : "Catálogo de produto",
    };
  }

  return { imageUrl: null, source: null };
}
