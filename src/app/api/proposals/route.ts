import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { proposals, settings, activities, type ProposalItem } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { addDays, buildDefaultSections } from "@/lib/format";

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

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(proposals).orderBy(desc(proposals.issuedAt));
    return NextResponse.json({ proposals: rows });
  } catch (error) {
    console.error("GET /api/proposals error:", error);
    return NextResponse.json({ error: "Erro ao listar propostas" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();

    const clientName = String(body.clientName ?? "").trim();
    if (!clientName) {
      return NextResponse.json({ error: "Cliente é obrigatório" }, { status: 400 });
    }

    const [cfg] = await db.select().from(settings).where(eq(settings.id, "default")).limit(1);
    const nextCounter = (cfg?.proposalCounter ?? 0) + 1;
    const year = new Date().getFullYear();
    const number = body.number?.trim() || `CTS-${year}-${String(nextCounter).padStart(4, "0")}`;

    await db
      .update(settings)
      .set({ proposalCounter: nextCounter, updatedAt: new Date() })
      .where(eq(settings.id, "default"));

    const items: ProposalItem[] = Array.isArray(body.items) ? body.items : [];
    const discountPct = Number(body.discountPct ?? 0) || 0;
    const { subtotalCents, totalCents } = computeTotals(items, discountPct);
    const type = String(body.type ?? "completa");
    const isMaintenance = Boolean(body.isMaintenance);
    const site = String(body.site ?? "").trim();
    const validityDays = Number(body.validityDays ?? cfg?.defaultValidityDays ?? 15) || 15;
    const entryPct = Math.max(0, Math.min(100, Number(body.entryPct ?? 40)));
    const installments = Math.max(1, Math.min(60, Number(body.installments ?? 12)));
    const balancePct = Math.max(0, 100 - entryPct);
    const deliveryTime = String(body.deliveryTime ?? cfg?.defaultDeliveryTime ?? "15 dias úteis após aceite e liberação da obra");
    const warranty = String(body.warranty ?? cfg?.defaultWarranty ?? "12 meses equipamentos · 03 meses mão de obra");
    const artIncluded = body.artIncluded !== undefined ? Boolean(body.artIncluded) : true;
    const paymentTerms =
      String(body.paymentTerms ?? "").trim() ||
      `${entryPct}% de entrada na assinatura · ${balancePct}% na entrega técnica (ou ${installments}× no cartão corporativo)`;

    const sections =
      Array.isArray(body.sections) && body.sections.length > 0
        ? body.sections
        : buildDefaultSections(
            type,
            clientName,
            site,
            isMaintenance,
            cfg?.crea,
            cfg?.cnpj,
            cfg?.director,
            {
              email: cfg?.email,
              validityDays,
              entryPct,
              installments,
              deliveryTime,
              warranty,
              artIncluded,
              cameras: Number(body.cameras ?? 0) || 0,
              doors: Number(body.doors ?? 0) || 0,
              perimeterMeters: Number(body.perimeterMeters ?? 0) || 0,
              segment: body.segment ? String(body.segment) : undefined,
              addons: body.addons,
              includeComodato: Boolean(body.includeComodato),
              priority: body.priority ? String(body.priority) : undefined,
              notes: body.briefing ? String(body.briefing) : undefined,
              preventivesPerMonth: Number(body.preventivesPerMonth ?? 1) || 1,
              correctivesPerMonth: Number(body.correctivesPerMonth ?? 1) || 1,
              slaHours: Number(body.slaHours ?? 72) || 72,
              inventory: body.inventory ? String(body.inventory) : undefined,
            }
          );

    const now = new Date();
    const id = crypto.randomUUID();
    const status = String(body.status ?? "novo");
    const nextActionAt = body.nextActionAt ? new Date(body.nextActionAt) : now;
    const nextActionNote =
      body.nextActionNote !== undefined
        ? body.nextActionNote
        : "Revisar proposta e enviar ao cliente hoje.";

    const [created] = await db
      .insert(proposals)
      .values({
        id,
        number,
        type,
        status,
        archived: false,
        revision: Number(body.revision ?? 1) || 1,
        parentProposalId: body.parentProposalId ?? null,
        revisionGroupId: body.revisionGroupId ?? id,
        clientId: body.clientId ?? null,
        clientName,
        contact: String(body.contact ?? "").trim(),
        clientEmail: String(body.clientEmail ?? "").trim(),
        site,
        issuedAt: now,
        validityDays,
        discountPct,
        markupPct: Number(body.markupPct ?? 30),
        bdiPct: Number(body.bdiPct ?? 0),
        items,
        sections,
        paymentTerms,
        entryPct,
        installments,
        deliveryTime,
        warranty,
        artIncluded,
        images: Array.isArray(body.images) ? body.images : [],
        subtotalCents,
        totalCents,
        briefing: body.briefing ? String(body.briefing) : null,
        nextActionAt,
        nextActionNote,
        sentAt: status === "enviada" ? now : null,
        closedAt: status === "ganho" || status === "perdido" ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (status === "enviada") {
      await db.insert(activities).values({
        id: crypto.randomUUID(),
        proposalId: id,
        proposalNumber: number,
        clientName,
        title: "Follow-up D+2: confirmar recebimento da proposta e identificar o decisor.",
        dueAt: addDays(now, 2),
        done: false,
        createdAt: now,
      });
    }

    return NextResponse.json({ proposal: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/proposals error:", error);
    return NextResponse.json({ error: "Erro ao criar proposta" }, { status: 500 });
  }
}
