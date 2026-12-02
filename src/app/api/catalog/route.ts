import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { catalogItems, catalogPriceRevisions } from "@/db/schema";
import { ensureSchema } from "@/lib/db-migrations";
import { ensureBootstrap, listCatalog } from "@/lib/data";
import { salePriceFromSupplier } from "@/lib/proposal/catalog";
import { findSimilarCatalogConflict, generateCatalogCode } from "@/lib/catalog-smart";

export const dynamic = "force-dynamic";

const str = (value: unknown, max = 240) => String(value ?? "").trim().slice(0, max);
const pct = (value: unknown, fallback: number) =>
  Math.min(100, Math.max(0, Number(value ?? fallback) || fallback));

function cleanImageUrl(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (raw.startsWith("data:image/")) {
    return raw.length <= 750_000 ? raw : null;
  }
  return raw.slice(0, 2048);
}

export async function GET(request: Request) {
  await ensureSchema();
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
      const haystack = [item.code, item.model, item.description, item.spec, item.brand, item.segment, item.tags, item.category]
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
  return NextResponse.json({ items, facets, total: items.length }, { headers: { "Cache-Control": "no-store" } });
}

function metadata(body: Record<string, unknown>) {
  return {
    code: str(body.code, 80) || null,
    model: str(body.model, 120) || null,
    brand: str(body.brand, 120) || null,
    segment: str(body.segment, 120) || null,
    tags: str(body.tags, 240) || null,
    imageUrl: cleanImageUrl(body.imageUrl),
    warranty: str(body.warranty, 120) || null,
    leadTime: str(body.leadTime ?? body.lead_time, 120) || null,
  };
}

export async function POST(request: Request) {
  await ensureSchema();
  await ensureBootstrap();
  const body = (await request.json()) as Record<string, unknown>;
  const isBatch = Array.isArray(body.items);
  const rawItems = body.items === undefined ? [body] : isBatch ? (body.items as Record<string, unknown>[]) : [];
  if (!rawItems.length) return NextResponse.json({ error: "Informe ao menos um item." }, { status: 400 });

  const existing = await listCatalog();
  const workingList = [...existing];
  const inserted = [];
  const skippedConflicts: string[] = [];

  for (const item of rawItems) {
    const description = str(item.description);
    if (!description) continue;
    const kind = str(item.kind) || "equipamento";
    const category = str(item.category) || "CFTV";
    const meta = metadata(item);

    const code =
      meta.code ||
      generateCatalogCode(
        { kind, category, segment: meta.segment ?? undefined, description },
        workingList.map((r) => r.code),
      );

    const conflict = findSimilarCatalogConflict(
      { code, model: meta.model, brand: meta.brand, kind, category, segment: meta.segment, description, active: true },
      workingList,
    );

    if (conflict) {
      if (!isBatch) {
        return NextResponse.json(
          { error: conflict.message, code: conflict.reason, existingId: conflict.existing.id },
          { status: 409 },
        );
      }
      skippedConflicts.push(`${description}: ${conflict.message}`);
      continue;
    }

    const supplierPrice = Math.round((Number(item.supplierPrice ?? item.price ?? 0) || 0) * 100);
    const margin = pct(item.margin ?? item.marginPct, 30);
    const priceCents = salePriceFromSupplier(supplierPrice, margin);

    const [row] = await db
      .insert(catalogItems)
      .values({
        kind,
        category,
        description,
        spec: str(item.spec, 400) || null,
        unit: str(item.unit, 30) || "un",
        supplierPriceCents: supplierPrice,
        marginPct: margin,
        priceCents,
        ...meta,
        code,
      })
      .returning();

    inserted.push(row);
    workingList.push(row);
  }

  if (!inserted.length) {
    return NextResponse.json(
      { error: skippedConflicts[0] ?? "Nenhum item válido para adicionar.", skipped: skippedConflicts },
      { status: skippedConflicts.length ? 409 : 400 },
    );
  }
  return NextResponse.json({ items: inserted, skipped: skippedConflicts }, { status: 201 });
}

export async function PATCH(request: Request) {
  await ensureSchema();
  await ensureBootstrap();
  const body = (await request.json()) as Record<string, unknown>;
  const id = str(body.id, 80);
  if (!id) return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  const [current] = await db.select().from(catalogItems).where(eq(catalogItems.id, id)).limit(1);
  if (!current) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });

  const supplierPrice =
    body.supplierPrice !== undefined
      ? Math.round((Number(body.supplierPrice ?? 0) || 0) * 100)
      : current.supplierPriceCents;
  const margin =
    body.margin !== undefined || body.marginPct !== undefined
      ? pct(body.margin ?? body.marginPct, current.marginPct)
      : current.marginPct;

  const nextDescription = "description" in body ? str(body.description) || current.description : current.description;
  const nextKind = "kind" in body ? str(body.kind) || current.kind : current.kind;
  const nextCategory = "category" in body ? str(body.category) || current.category : current.category;
  const nextModel = "model" in body ? str(body.model, 120) || null : current.model;
  const nextSegment = "segment" in body ? str(body.segment, 120) || null : current.segment;

  const existing = await listCatalog();
  let nextCode = "code" in body ? str(body.code, 80) || null : current.code;
  if (!nextCode) {
    nextCode = generateCatalogCode(
      { kind: nextKind, category: nextCategory, segment: nextSegment ?? undefined, description: nextDescription },
      existing.filter((r) => r.id !== id).map((r) => r.code),
    );
  }

  // Valida duplicidade/semelhança caso nome, modelo ou código tenham sido alterados
  if ("description" in body || "model" in body || "code" in body) {
    const conflict = findSimilarCatalogConflict(
      {
        id,
        code: nextCode,
        model: nextModel,
        description: nextDescription,
        kind: nextKind,
        category: nextCategory,
        active: "active" in body ? Boolean(body.active) : current.active,
      },
      existing,
    );
    if (conflict) {
      return NextResponse.json(
        { error: conflict.message, code: conflict.reason, existingId: conflict.existing.id },
        { status: 409 },
      );
    }
  }

  const patch: Record<string, unknown> = {
    supplierPriceCents: supplierPrice,
    marginPct: margin,
    priceCents: salePriceFromSupplier(supplierPrice, margin),
    code: nextCode,
    updatedAt: new Date(),
  };
  if ("description" in body) patch.description = nextDescription;
  if ("spec" in body) patch.spec = str(body.spec, 400) || null;
  if ("kind" in body) patch.kind = nextKind;
  if ("category" in body) patch.category = nextCategory;
  if ("unit" in body) patch.unit = str(body.unit, 30) || current.unit;
  if ("active" in body) patch.active = Boolean(body.active);

  const meta = metadata(body);
  for (const key of ["model", "brand", "segment", "tags", "imageUrl", "warranty", "leadTime"] as const) {
    if (key in body) patch[key] = meta[key];
  }

  if (supplierPrice !== current.supplierPriceCents && supplierPrice > 0) {
    await db.insert(catalogPriceRevisions).values({
      itemId: id,
      itemDescription: nextDescription,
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
  await ensureSchema();
  await ensureBootstrap();
  const url = new URL(request.url);
  const id = str(url.searchParams.get("id"), 80);
  const archiveOnly = url.searchParams.get("archive") === "1";
  if (!id) return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });

  if (archiveOnly) {
    const [row] = await db
      .update(catalogItems)
      .set({ active: false, updatedAt: new Date() })
      .where(eq(catalogItems.id, id))
      .returning();
    if (!row) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true, archived: true, item: row });
  }

  const [deleted] = await db
    .delete(catalogItems)
    .where(eq(catalogItems.id, id))
    .returning({ id: catalogItems.id, description: catalogItems.description });
  if (!deleted) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true, deleted: true, id: deleted.id });
}
