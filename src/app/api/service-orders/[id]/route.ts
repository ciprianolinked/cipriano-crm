import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { serviceOrders, proposals, settings, type ProposalItem } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { buildDefaultSections } from "@/lib/format";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const rows = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ serviceOrder: rows[0] });
  } catch (error) {
    console.error("GET /api/service-orders/[id] error:", error);
    return NextResponse.json({ error: "Erro ao buscar OS" }, { status: 500 });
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

    const rows = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });
    }
    const existing = rows[0];
    const now = new Date();
    const nextStatus = body.status !== undefined ? String(body.status) : existing.status;

    const [updated] = await db
      .update(serviceOrders)
      .set({
        kind: body.kind !== undefined ? String(body.kind) : existing.kind,
        status: nextStatus,
        priority: body.priority !== undefined ? String(body.priority) : existing.priority,
        clientName: body.clientName !== undefined ? String(body.clientName) : existing.clientName,
        contact: body.contact !== undefined ? String(body.contact) : existing.contact,
        phone: body.phone !== undefined ? String(body.phone) : existing.phone,
        email: body.email !== undefined ? String(body.email) : existing.email,
        site: body.site !== undefined ? String(body.site) : existing.site,
        description: body.description !== undefined ? String(body.description) : existing.description,
        diagnosis: body.diagnosis !== undefined ? String(body.diagnosis) : existing.diagnosis,
        solution: body.solution !== undefined ? String(body.solution) : existing.solution,
        technician: body.technician !== undefined ? String(body.technician) : existing.technician,
        scheduledAt:
          body.scheduledAt !== undefined
            ? body.scheduledAt
              ? new Date(body.scheduledAt)
              : null
            : existing.scheduledAt,
        startedAt:
          nextStatus === "execucao" && !existing.startedAt ? now : existing.startedAt,
        finishedAt:
          nextStatus === "concluida" && !existing.finishedAt ? now : existing.finishedAt,
        laborCents:
          body.laborCents !== undefined
            ? Math.max(0, Math.round(Number(body.laborCents)))
            : existing.laborCents,
        items: Array.isArray(body.items) ? body.items : existing.items,
        notes: body.notes !== undefined ? String(body.notes) : existing.notes,
        clientSignature:
          body.clientSignature !== undefined ? String(body.clientSignature) : existing.clientSignature,
        updatedAt: now,
      })
      .where(eq(serviceOrders.id, id))
      .returning();

    return NextResponse.json({ serviceOrder: updated });
  } catch (error) {
    console.error("PUT /api/service-orders/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar OS" }, { status: 500 });
  }
}

// POST action: generate linked budget proposal from OS
export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const rows = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id)).limit(1);
    if (!rows.length) {
      return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });
    }
    const os = rows[0];
    const [cfg] = await db.select().from(settings).where(eq(settings.id, "default")).limit(1);

    const nextCounter = (cfg?.proposalCounter ?? 0) + 1;
    const now = new Date();
    const number = `CTS-${now.getFullYear()}-${String(nextCounter).padStart(4, "0")}`;

    await db
      .update(settings)
      .set({ proposalCounter: nextCounter, updatedAt: now })
      .where(eq(settings.id, "default"));

    const proposalItems: ProposalItem[] = [
      ...(os.items ?? []).map((item) => ({
        id: item.id || crypto.randomUUID(),
        kind: "equipamento" as const,
        desc: item.desc,
        spec: `Peça/insumo vinculado à ${os.number}`,
        unit: item.unit || "un",
        qty: item.qty || 1,
        price: (item.priceCents || 0) / 100,
      })),
    ];

    if (os.laborCents > 0 || proposalItems.length === 0) {
      proposalItems.push({
        id: crypto.randomUUID(),
        kind: "servico",
        desc: `Mão de obra técnica — ${os.number}`,
        spec: os.diagnosis || os.description || "Intervenção corretiva em campo",
        unit: "vb",
        qty: 1,
        price: Math.max(os.laborCents, 30000) / 100,
      });
    }

    const totalCents = Math.round(
      proposalItems.reduce((sum, i) => sum + i.qty * i.price, 0) * 100
    );

    const proposalId = crypto.randomUUID();
    const [proposal] = await db
      .insert(proposals)
      .values({
        id: proposalId,
        number,
        type: "produtos_servicos",
        status: "novo",
        clientId: os.clientId,
        clientName: os.clientName,
        contact: os.contact,
        clientEmail: os.email,
        site: os.site,
        issuedAt: now,
        validityDays: 15,
        discountPct: 0,
        items: proposalItems,
        sections: buildDefaultSections("produtos_servicos", os.clientName, os.site, false),
        paymentTerms: cfg?.defaultPaymentTerms ?? "Pagamento à vista na entrega técnica",
        deliveryTime: "Mediante aprovação do orçamento",
        warranty: cfg?.defaultWarranty ?? "12 meses equipamentos · 03 meses mão de obra",
        artIncluded: false,
        subtotalCents: totalCents,
        totalCents,
        briefing: `Orçamento gerado automaticamente a partir da ${os.number}: ${os.description}`,
        nextActionAt: now,
        nextActionNote: `Enviar orçamento vinculado à ${os.number}`,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const [updatedOs] = await db
      .update(serviceOrders)
      .set({
        status: "aguardando_aprovacao",
        budgetProposalId: proposalId,
        budgetProposalNumber: number,
        budgetTotalCents: totalCents,
        budgetIssuedAt: now,
        updatedAt: now,
      })
      .where(eq(serviceOrders.id, id))
      .returning();

    return NextResponse.json({ serviceOrder: updatedOs, proposal }, { status: 201 });
  } catch (error) {
    console.error("POST /api/service-orders/[id] budget error:", error);
    return NextResponse.json({ error: "Erro ao gerar orçamento vinculado" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const deleted = await db.delete(serviceOrders).where(eq(serviceOrders.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/service-orders/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir OS" }, { status: 500 });
  }
}
