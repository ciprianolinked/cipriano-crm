import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { catalogItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

function prefixForCategory(category: string, kind: string): string {
  if (kind === "servico") return "SRV";
  const c = category.toLowerCase();
  if (c.includes("acesso")) return "ACS";
  if (c.includes("cftv") || c.includes("cam")) return "CAM";
  if (c.includes("energ") || c.includes("elét") || c.includes("elet")) return "ENE";
  if (c.includes("rede") || c.includes("infra")) return "RED";
  return "GER";
}

export async function GET() {
  try {
    await ensureSeeded();
    const items = await db.select().from(catalogItems).orderBy(asc(catalogItems.category), asc(catalogItems.code));

    const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean))).sort();
    const segments = Array.from(new Set(items.map((i) => i.segment).filter(Boolean))).sort();
    const brands = Array.from(new Set(items.map((i) => i.brand).filter((b): b is string => Boolean(b)))).sort();
    const kinds = Array.from(new Set(items.map((i) => i.kind).filter(Boolean))).sort();

    return NextResponse.json({
      items,
      facets: { categories, segments, brands, kinds },
      total: items.length,
    });
  } catch (error) {
    console.error("GET /api/catalog error:", error);
    return NextResponse.json({ error: "Erro ao listar catálogo" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const description = String(body.description ?? "").trim();
    if (!description) {
      return NextResponse.json({ error: "Descrição é obrigatória" }, { status: 400 });
    }

    const existing = await db.select().from(catalogItems);
    const modelNorm = String(body.model ?? "").trim().toLowerCase();
    const descNorm = description.toLowerCase();

    const duplicate = existing.find(
      (i) =>
        i.description.trim().toLowerCase() === descNorm &&
        (i.model ?? "").trim().toLowerCase() === modelNorm
    );
    if (duplicate) {
      return NextResponse.json(
        { error: `Item duplicado já cadastrado (${duplicate.code}). Informe um modelo diferente para cadastrar variação.` },
        { status: 409 }
      );
    }

    const category = String(body.category ?? "CFTV").trim() || "CFTV";
    const kind = String(body.kind ?? "equipamento").trim() || "equipamento";
    const prefix = prefixForCategory(category, kind);
    const samePrefixNums = existing
      .filter((i) => i.code.startsWith(`${prefix}-`))
      .map((i) => parseInt(i.code.split("-")[1] ?? "0", 10))
      .filter((n) => !Number.isNaN(n));
    const nextNum = (samePrefixNums.length ? Math.max(...samePrefixNums) : 0) + 1;
    const code = body.code?.trim() || `${prefix}-${String(nextNum).padStart(4, "0")}`;

    const supplierPriceCents = Math.max(0, Math.round(Number(body.supplierPriceCents ?? 0)));
    const marginPct = Number(body.marginPct ?? 30);
    const priceCents =
      body.priceCents !== undefined && Number(body.priceCents) > 0
        ? Math.round(Number(body.priceCents))
        : Math.round(supplierPriceCents * (1 + marginPct / 100));

    const tags = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === "string"
        ? body.tags
            .split(",")
            .map((t: string) => t.trim())
            .filter(Boolean)
        : [];

    const now = new Date();
    const [created] = await db
      .insert(catalogItems)
      .values({
        id: crypto.randomUUID(),
        code,
        kind,
        category,
        segment: String(body.segment ?? "CFTV IP").trim() || "Geral",
        brand: body.brand ? String(body.brand).trim() : null,
        model: body.model ? String(body.model).trim() : null,
        description,
        spec: String(body.spec ?? "").trim(),
        unit: String(body.unit ?? "un").trim() || "un",
        supplierPriceCents,
        marginPct,
        priceCents,
        warranty: body.warranty ? String(body.warranty).trim() : null,
        leadTime: body.leadTime ? String(body.leadTime).trim() : null,
        imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
        tags,
        active: body.active !== undefined ? Boolean(body.active) : true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/catalog error:", error);
    return NextResponse.json({ error: "Erro ao criar item do catálogo" }, { status: 500 });
  }
}
