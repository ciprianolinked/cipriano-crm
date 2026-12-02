import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { handoverTerms } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();

    const rows = await db.select().from(handoverTerms).where(eq(handoverTerms.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "Termo não encontrado" }, { status: 404 });
    }
    const existing = rows[0];

    const [updated] = await db
      .update(handoverTerms)
      .set({
        clientName: body.clientName !== undefined ? String(body.clientName) : existing.clientName,
        contact: body.contact !== undefined ? String(body.contact) : existing.contact,
        site: body.site !== undefined ? String(body.site) : existing.site,
        status: body.status !== undefined ? String(body.status) : existing.status,
        checklist: Array.isArray(body.checklist) ? body.checklist : existing.checklist,
        observations: body.observations !== undefined ? String(body.observations) : existing.observations,
        technicalResponsible:
          body.technicalResponsible !== undefined
            ? String(body.technicalResponsible)
            : existing.technicalResponsible,
        clientSignature:
          body.clientSignature !== undefined ? String(body.clientSignature) : existing.clientSignature,
        updatedAt: new Date(),
      })
      .where(eq(handoverTerms.id, id))
      .returning();

    return NextResponse.json({ term: updated });
  } catch (error) {
    console.error("PUT /api/handover-terms/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar termo" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    await db.delete(handoverTerms).where(eq(handoverTerms.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/handover-terms/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir termo" }, { status: 500 });
  }
}
