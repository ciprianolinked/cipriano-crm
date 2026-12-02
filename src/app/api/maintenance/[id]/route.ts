import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { contracts } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();

    const rows = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "Contrato não encontrado" }, { status: 404 });
    }
    const existing = rows[0];
    const now = new Date();

    let monthlyCents =
      body.monthlyCents !== undefined ? Math.round(Number(body.monthlyCents)) : existing.monthlyCents;
    let contractValueCents =
      body.contractValueCents !== undefined
        ? Math.round(Number(body.contractValueCents))
        : existing.contractValueCents;
    let readjusts = existing.readjusts ?? [];
    let lastReadjustAt = existing.lastReadjustAt;
    let lastReadjustPct = existing.lastReadjustPct;
    let nextReadjustAt = existing.nextReadjustAt;

    if (body.applyReadjustPct !== undefined) {
      const pct = Number(body.applyReadjustPct) || 0;
      const previousCents = existing.monthlyCents;
      monthlyCents = Math.round(previousCents * (1 + pct / 100));
      contractValueCents = monthlyCents * existing.cycleMonths;
      lastReadjustAt = now;
      lastReadjustPct = pct;
      const nextDate = new Date(now.getTime());
      nextDate.setMonth(nextDate.getMonth() + existing.cycleMonths);
      nextReadjustAt = nextDate;
      readjusts = [
        ...readjusts,
        {
          id: crypto.randomUUID(),
          appliedAt: now.toISOString(),
          indexName: body.indexName ?? existing.indexName,
          pct,
          previousCents,
          newCents: monthlyCents,
          notes: body.readjustNotes || `Reajuste aplicado (${body.indexName ?? existing.indexName})`,
        },
      ];
    }

    const docChanged =
      body.documentBody !== undefined && body.documentBody !== existing.documentBody;

    const [updated] = await db
      .update(contracts)
      .set({
        title: body.title !== undefined ? String(body.title) : existing.title,
        description: body.description !== undefined ? body.description : existing.description,
        documentBody:
          body.documentBody !== undefined ? String(body.documentBody) : existing.documentBody,
        documentRevision: docChanged ? existing.documentRevision + 1 : existing.documentRevision,
        monthlyCents,
        contractKind: body.contractKind !== undefined ? String(body.contractKind) : existing.contractKind,
        contractValueCents,
        indexName: body.indexName !== undefined ? String(body.indexName) : existing.indexName,
        status: body.status !== undefined ? String(body.status) : existing.status,
        lastReadjustAt,
        lastReadjustPct,
        nextReadjustAt,
        readjusts,
        updatedAt: now,
      })
      .where(eq(contracts.id, id))
      .returning();

    return NextResponse.json({ contract: updated });
  } catch (error) {
    console.error("PUT /api/maintenance/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar contrato" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const deleted = await db.delete(contracts).where(eq(contracts.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ error: "Contrato não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/maintenance/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir contrato" }, { status: 500 });
  }
}
