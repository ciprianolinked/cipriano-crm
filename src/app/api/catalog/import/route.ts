import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import { catalogItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

function prefixForCategory(category: string, kind: string): string {
  if (kind === "servico") return "SRV";
  const c = category.toLowerCase();
  if (c.includes("acesso")) return "ACS";
  if (c.includes("cftv") || c.includes("cam")) return "CAM";
  if (c.includes("energ") || c.includes("elét")) return "ENE";
  if (c.includes("rede") || c.includes("infra")) return "RED";
  return "GER";
}

function parsePrice(raw: string): number {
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

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const rawText = String(body.text ?? "").trim();
    const defaultMargin = Number(body.marginPct ?? 30) || 30;

    if (!rawText) {
      return NextResponse.json(
        { error: "Cole linhas do orçamento do fornecedor ou envie um arquivo CSV/TXT." },
        { status: 400 }
      );
    }

    const existing = await db.select().from(catalogItems);
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4);

    const createdItems = [];
    const skippedDuplicates: string[] = [];

    for (const line of lines) {
      if (/^(codigo|descri[cç][aã]o|produto|item)[;,|\t]/i.test(line)) continue;

      let description = line;
      let supplierPrice = 0;
      let brand: string | null = null;
      let model: string | null = null;
      let unit = "un";

      if (/[;|\t]/.test(line)) {
        const parts = line.split(/[;|\t]/).map((p) => p.trim());
        description = parts[0] || line;
        for (const p of parts.slice(1)) {
          const val = parsePrice(p);
          if (val > 0 && /\d/.test(p) && !/^(un|m|mt|vb|cx|pc)$/i.test(p)) {
            supplierPrice = val;
          } else if (/^(un|m|mt|vb|cx|pc)$/i.test(p)) {
            unit = p.toLowerCase();
          } else if (!brand && p.length >= 2 && p.length <= 24) {
            brand = p;
          }
        }
      } else {
        const priceMatches = Array.from(
          line.matchAll(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+\.\d{2})/g)
        );
        if (priceMatches.length > 0) {
          supplierPrice = parsePrice(priceMatches[0][1]);
        }
        description = line
          .replace(/(?:R\$\s*)?\d{1,3}(?:\.\d{3})*,\d{2}/g, "")
          .replace(/^\d+\s*(?:x|un|und|p[cç]s?)?\s*[-–]?\s*/i, "")
          .trim();
      }

      if (description.length < 3) continue;

      const lower = description.toLowerCase();
      if (!brand) {
        const brands = ["Intelbras", "Hikvision", "Furukawa", "Ubiquiti", "WD Purple", "Sec Power", "Control iD"];
        brand = brands.find((b) => lower.includes(b.toLowerCase())) ?? null;
      }

      const dup = existing.find(
        (i) =>
          i.description.trim().toLowerCase() === lower &&
          (i.model ?? "").trim().toLowerCase() === (model ?? "").toLowerCase()
      );
      if (dup) {
        skippedDuplicates.push(`${description} (${dup.code})`);
        continue;
      }

      const category = /(facial|acesso|leitor|fechadura)/i.test(lower)
        ? "Acesso"
        : /(switch|cabo|rack|conector|ubiquiti)/i.test(lower)
          ? "Rede"
          : /(nobreak|bateria|fonte|quadro)/i.test(lower)
            ? "Energia"
            : "CFTV";
      const segment =
        category === "Acesso"
          ? "Controle de Acesso"
          : category === "Rede" || category === "Energia"
            ? "Rede e Infraestrutura"
            : "CFTV IP";

      const prefix = prefixForCategory(category, "equipamento");
      const maxNum = existing
        .filter((i) => i.code.startsWith(`${prefix}-`))
        .map((i) => parseInt(i.code.split("-")[1] ?? "0", 10))
        .reduce((a, b) => Math.max(a, Number.isNaN(b) ? 0 : b), 0);
      const code = `${prefix}-${String(maxNum + 1).padStart(4, "0")}`;

      const supplierPriceCents = Math.round(supplierPrice * 100);
      const priceCents = Math.round(supplierPriceCents * (1 + defaultMargin / 100));

      const now = new Date();
      const [inserted] = await db
        .insert(catalogItems)
        .values({
          id: crypto.randomUUID(),
          code,
          kind: "equipamento",
          category,
          segment,
          brand,
          model,
          description,
          spec: "Importado de orçamento de fornecedor · especificação comercial padrão Cipriano",
          unit,
          supplierPriceCents,
          marginPct: defaultMargin,
          priceCents,
          warranty: "12 meses fabricante",
          leadTime: "5 a 10 dias úteis",
          tags: [category.toLowerCase(), "importado"],
          active: true,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      existing.push(inserted);
      createdItems.push(inserted);
    }

    return NextResponse.json({
      importedCount: createdItems.length,
      skippedDuplicates,
      items: createdItems,
    });
  } catch (error) {
    console.error("POST /api/catalog/import error:", error);
    return NextResponse.json({ error: "Erro ao importar itens do fornecedor." }, { status: 500 });
  }
}
