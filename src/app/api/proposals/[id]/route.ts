import { NextRequest, NextResponse } from "next/server";
import { eq, or, desc } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { proposals, settings, activities, contracts, type ProposalItem } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { addDays } from "@/lib/format";

function computeTotals(items: ProposalItem[], discountPct: number) {
  const subtotalReais = items.reduce(
    (acc, item) => acc + (Number(item.qty) || 0) * (Number(item.price) || 0),
    0
  );
  const subtotalCents = Math.round(subtotalReais * 100);
  const discountFactor = Math.max(0, Math.min(100, Number(discountPct) || 0)) / 100;
  const totalCents = Math.round(subtotalCents * (1 - discountFactor));
  return { subtotalCents, totalCents };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const rows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
    }
    const proposal = rows[0];
    const groupId = proposal.revisionGroupId ?? proposal.id;
    const [revisions, linkedContracts] = await Promise.all([
      db
        .select({
          id: proposals.id,
          number: proposals.number,
          revision: proposals.revision,
          status: proposals.status,
          totalCents: proposals.totalCents,
          issuedAt: proposals.issuedAt,
        })
        .from(proposals)
        .where(or(eq(proposals.id, id), eq(proposals.revisionGroupId, groupId)))
        .orderBy(desc(proposals.revision)),
      db.select().from(contracts).where(eq(contracts.proposalId, id)),
    ]);

    return NextResponse.json({ proposal, revisions, linkedContracts });
  } catch (error) {
    console.error("GET /api/proposals/[id] error:", error);
    return NextResponse.json({ error: "Erro ao buscar proposta" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();

    const existingRows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    if (!existingRows.length) {
      return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
    }
    const existing = existingRows[0];

    const items: ProposalItem[] = Array.isArray(body.items) ? body.items : existing.items;
    const discountPct =
      body.discountPct !== undefined ? Number(body.discountPct) || 0 : existing.discountPct;
    const { subtotalCents, totalCents } = computeTotals(items, discountPct);

    const now = new Date();
    const nextStatus = body.status !== undefined ? String(body.status) : existing.status;
    const movedToSent = existing.status !== "enviada" && nextStatus === "enviada";
    const movedToClosed =
      existing.status !== nextStatus && (nextStatus === "ganho" || nextStatus === "perdido");

    const nextActionAt = movedToSent
      ? addDays(now, 2)
      : body.nextActionAt !== undefined
        ? body.nextActionAt
          ? new Date(body.nextActionAt)
          : null
        : existing.nextActionAt;

    const nextActionNote = movedToSent
      ? "Follow-up D+2: confirmar recebimento e identificar o decisor."
      : body.nextActionNote !== undefined
        ? body.nextActionNote
        : existing.nextActionNote;

    const [updated] = await db
      .update(proposals)
      .set({
        type: body.type !== undefined ? String(body.type) : existing.type,
        status: nextStatus,
        archived: body.archived !== undefined ? Boolean(body.archived) : existing.archived,
        clientId: body.clientId !== undefined ? body.clientId : existing.clientId,
        clientName: body.clientName !== undefined ? String(body.clientName).trim() : existing.clientName,
        contact: body.contact !== undefined ? String(body.contact) : existing.contact,
        clientEmail: body.clientEmail !== undefined ? String(body.clientEmail) : existing.clientEmail,
        site: body.site !== undefined ? String(body.site) : existing.site,
        validityDays:
          body.validityDays !== undefined ? Number(body.validityDays) || 15 : existing.validityDays,
        discountPct,
        markupPct:
          body.markupPct !== undefined ? Number(body.markupPct) || 0 : existing.markupPct,
        bdiPct:
          body.bdiPct !== undefined ? Number(body.bdiPct) || 0 : existing.bdiPct,
        items,
        sections: Array.isArray(body.sections) ? body.sections : existing.sections,
        paymentTerms: body.paymentTerms !== undefined ? String(body.paymentTerms) : existing.paymentTerms,
        entryPct: body.entryPct !== undefined ? Math.max(0, Math.min(100, Number(body.entryPct))) : existing.entryPct,
        installments: body.installments !== undefined ? Math.max(1, Math.min(60, Number(body.installments))) : existing.installments,
        deliveryTime: body.deliveryTime !== undefined ? String(body.deliveryTime) : existing.deliveryTime,
        warranty: body.warranty !== undefined ? String(body.warranty) : existing.warranty,
        artIncluded: body.artIncluded !== undefined ? Boolean(body.artIncluded) : existing.artIncluded,
        images: Array.isArray(body.images) ? body.images : existing.images,
        subtotalCents,
        totalCents,
        briefing: body.briefing !== undefined ? body.briefing : existing.briefing,
        nextActionAt,
        nextActionNote,
        sentAt: movedToSent ? now : existing.sentAt,
        closedAt: movedToClosed ? now : existing.closedAt,
        lossReason: body.lossReason !== undefined ? body.lossReason : existing.lossReason,
        updatedAt: now,
      })
      .where(eq(proposals.id, id))
      .returning();

    if (movedToSent) {
      await db.insert(activities).values({
        id: crypto.randomUUID(),
        proposalId: updated.id,
        proposalNumber: updated.number,
        clientName: updated.clientName,
        title: "Follow-up D+2: confirmar recebimento da proposta e identificar o decisor.",
        dueAt: addDays(now, 2),
        done: false,
        createdAt: now,
      });
    }

    return NextResponse.json({ proposal: updated });
  } catch (error) {
    console.error("PUT /api/proposals/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar proposta" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();
    const action = body.action as "duplicate" | "revision";

    const rows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
    }
    const source = rows[0];

    const [cfg] = await db.select().from(settings).where(eq(settings.id, "default")).limit(1);
    const now = new Date();
    let number = source.number;
    let revision = 1;
    let parentProposalId: string | null = null;
    let revisionGroupId: string | null = null;

    if (action === "revision") {
      revision = (source.revision ?? 1) + 1;
      number = `${source.number.replace(/-R\d+$/, "")}-R${revision}`;
      parentProposalId = source.id;
      revisionGroupId = source.revisionGroupId ?? source.id;
    } else {
      const nextCounter = (cfg?.proposalCounter ?? 0) + 1;
      const year = now.getFullYear();
      number = `CTS-${year}-${String(nextCounter).padStart(4, "0")}`;
      await db
        .update(settings)
        .set({ proposalCounter: nextCounter, updatedAt: now })
        .where(eq(settings.id, "default"));
    }

    const [created] = await db
      .insert(proposals)
      .values({
        ...source,
        id: crypto.randomUUID(),
        number,
        status: "novo",
        archived: false,
        revision,
        parentProposalId,
        revisionGroupId,
        issuedAt: now,
        sentAt: null,
        closedAt: null,
        lossReason: null,
        nextActionAt: now,
        nextActionNote: "Revisar proposta e enviar ao cliente hoje.",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ proposal: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/proposals/[id] action error:", error);
    return NextResponse.json({ error: "Erro ao clonar proposta" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    await db.delete(activities).where(eq(activities.proposalId, id));
    const deleted = await db.delete(proposals).where(eq(proposals.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/proposals/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir proposta" }, { status: 500 });
  }
}
