import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { catalogItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();

    const tags =
      body.tags === undefined
        ? undefined
        : Array.isArray(body.tags)
          ? body.tags
          : typeof body.tags === "string"
            ? body.tags
                .split(",")
                .map((t: string) => t.trim())
                .filter(Boolean)
            : [];

    const [updated] = await db
      .update(catalogItems)
      .set({
        code: body.code !== undefined ? String(body.code).trim() : undefined,
        kind: body.kind !== undefined ? String(body.kind).trim() : undefined,
        category: body.category !== undefined ? String(body.category).trim() : undefined,
        segment: body.segment !== undefined ? String(body.segment).trim() : undefined,
        brand: body.brand !== undefined ? body.brand || null : undefined,
        model: body.model !== undefined ? body.model || null : undefined,
        description: body.description !== undefined ? String(body.description).trim() : undefined,
        spec: body.spec !== undefined ? String(body.spec ?? "") : undefined,
        unit: body.unit !== undefined ? String(body.unit).trim() : undefined,
        supplierPriceCents:
          body.supplierPriceCents !== undefined
            ? Math.max(0, Math.round(Number(body.supplierPriceCents)))
            : undefined,
        marginPct: 0,
        priceCents:
          body.supplierPriceCents !== undefined
            ? Math.max(0, Math.round(Number(body.supplierPriceCents)))
            : body.priceCents !== undefined
              ? Math.max(0, Math.round(Number(body.priceCents)))
              : undefined,
        warranty: body.warranty !== undefined ? body.warranty || null : undefined,
        leadTime: body.leadTime !== undefined ? body.leadTime || null : undefined,
        imageUrl: body.imageUrl !== undefined ? body.imageUrl || null : undefined,
        tags,
        active: body.active !== undefined ? Boolean(body.active) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(catalogItems.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Item não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("PUT /api/catalog/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar item" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const deleted = await db.delete(catalogItems).where(eq(catalogItems.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ error: "Item não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/catalog/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir item" }, { status: 500 });
  }
}
