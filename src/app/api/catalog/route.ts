import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalogItems, catalogPriceRevisions } from "@/db/schema";
import { ensureBootstrap, listCatalog } from "@/lib/data";
import { salePriceFromSupplier } from "@/lib/proposal/catalog";

export const dynamic = "force-dynamic";

const str = (value: unknown) => String(value ?? "").trim().slice(0, 240);
const pct = (value: unknown, fallback: number) =>
  Math.min(100, Math.max(0, Number(value ?? fallback) || fallback));

export async function GET(request: Request) {
  await ensureBootstrap();
  const url = new URL(request.url);
  let items = await listCatalog();
  const q = str(url.searchParams.get("q")).toLowerCase();
  const kind = str(url.searchParams.get("kind"));
  const category = str(url.searchParams.get("category")).toLowerCase();
  const segment = str(url.searchParams.get("segment")).toLowerCase();
  const brand = str(url.searchParams.get("brand")).toLowerCase();
  const tag = str(url.searchParams.get("tag")).toLowerCase();
  const activeParam = url.searchParams.get("active");
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    items = items.filter((item) => {
      const haystack = [item.code, item.description, item.spec, item.brand, item.segment, item.tags, item.category]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }
  if (kind) items = items.filter((item) => item.kind === kind);
  if (category) items = items.filter((item) => item.category.toLowerCase() === category);
  if (segment) items = items.filter((item) => (item.segment ?? "").toLowerCase() === segment);
  if (brand) items = items.filter((item) => (item.brand ?? "").toLowerCase() === brand);
  if (tag) items = items.filter((item) => (item.tags ?? "").toLowerCase().includes(tag));
  if (activeParam === "true") items = items.filter((item) => item.active);
  if (activeParam === "false") items = items.filter((item) => !item.active);
  items.sort((a, b) => a.category.localeCompare(b.category, "pt-BR") || a.description.localeCompare(b.description, "pt-BR"));
  const facets = {
    categories: [...new Set(items.map((i) => i.category))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    segments: [...new Set(items.map((i) => i.segment).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
    brands: [...new Set(items.map((i) => i.brand).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")),
    kinds: [...new Set(items.map((i) => i.kind))].sort(),
  };
  return NextResponse.json({ items, facets, total: items.length });
}

function metadata(body: Record<string, unknown>) {
  return {
    code: str(body.code) || null,
    brand: str(body.brand) || null,
    segment: str(body.segment) || null,
    tags: str(body.tags) || null,
    imageUrl: str(body.imageUrl) || null,
    warranty: str(body.warranty) || null,
    leadTime: str(body.leadTime ?? body.lead_time) || null,
  };
}

export async function POST(request: Request) {
  await ensureBootstrap();
  const body = (await request.json()) as Record<string, unknown>;
  const rawItems = body.items === undefined
    ? [body]
    : Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
  if (!rawItems.length) return NextResponse.json({ error: "Informe ao menos um item." }, { status: 400 });

  const inserted = [];
  for (const item of rawItems) {
    const description = str(item.description);
    if (!description) continue;
    const supplierPrice = Math.round((Number(item.supplierPrice ?? item.price ?? 0) || 0) * 100);
    const margin = pct(item.margin ?? item.marginPct, 30);
    const priceCents = salePriceFromSupplier(supplierPrice, margin);
    const [row] = await db
      .insert(catalogItems)
      .values({
        kind: str(item.kind) || "equipamento",
        category: str(item.category) || "CFTV",
        description,
        spec: str(item.spec) || null,
        unit: str(item.unit) || "un",
        supplierPriceCents: supplierPrice,
        marginPct: margin,
        priceCents,
        ...metadata(item),
      })
      .returning();
    inserted.push(row);
  }
  if (!inserted.length) return NextResponse.json({ error: "Nenhum item válido para adicionar." }, { status: 400 });
  return NextResponse.json({ items: inserted }, { status: 201 });
}

export async function PATCH(request: Request) {
  await ensureBootstrap();
  const body = (await request.json()) as Record<string, unknown>;
  const id = str(body.id);
  if (!id) return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  const [current] = await db.select().from(catalogItems).where(eq(catalogItems.id, id)).limit(1);
  if (!current) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });

  const supplierPrice = body.supplierPrice !== undefined
    ? Math.round((Number(body.supplierPrice ?? 0) || 0) * 100)
    : current.supplierPriceCents;
  const margin = body.margin !== undefined || body.marginPct !== undefined
    ? pct(body.margin ?? body.marginPct, current.marginPct)
    : current.marginPct;
  const patch: Record<string, unknown> = {
    supplierPriceCents: supplierPrice,
    marginPct: margin,
    priceCents: salePriceFromSupplier(supplierPrice, margin),
    updatedAt: new Date(),
  };
  for (const key of ["description", "spec", "kind", "category", "unit"] as const) {
    if (key in body) patch[key] = str(body[key]);
  }
  if ("active" in body) patch.active = Boolean(body.active);
  const meta = metadata(body);
  for (const [key, value] of Object.entries(meta)) if (key in body) patch[key] = value;

  if (supplierPrice !== current.supplierPriceCents && supplierPrice > 0) {
    await db.insert(catalogPriceRevisions).values({
      itemId: id,
      itemDescription: String(patch.description ?? current.description),
      oldSupplierCents: current.supplierPriceCents,
      newSupplierCents: supplierPrice,
      oldSaleCents: current.priceCents,
      newSaleCents: Number(patch.priceCents),
      marginPct: margin,
      note: str(body.revisionNote) || "Atualização de preço",
    });
  }

  const [row] = await db.update(catalogItems).set(patch).where(eq(catalogItems.id, id)).returning();
  return NextResponse.json({ item: row });
}

export async function DELETE(request: Request) {
  await ensureBootstrap();
  const id = str(new URL(request.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  const [row] = await db
    .update(catalogItems)
    .set({ active: false, updatedAt: new Date() })
    .where(eq(catalogItems.id, id))
    .returning({ id: catalogItems.id });
  if (!row) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true, archived: true });
}
