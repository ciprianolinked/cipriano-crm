import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { handoverTerms, settings } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { buildDefaultHandoverChecklist } from "@/lib/format";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(handoverTerms)
      .orderBy(desc(handoverTerms.createdAt));
    return NextResponse.json({ terms: rows });
  } catch (error) {
    console.error("GET /api/handover-terms error:", error);
    return NextResponse.json({ error: "Erro ao listar termos de entrega" }, { status: 500 });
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
    const nextCounter = (cfg?.termCounter ?? 0) + 1;
    const now = new Date();
    const number = `TE-${now.getFullYear()}-${String(nextCounter).padStart(4, "0")}`;

    await db
      .update(settings)
      .set({ termCounter: nextCounter, updatedAt: now })
      .where(eq(settings.id, "default"));

    const [created] = await db
      .insert(handoverTerms)
      .values({
        id: crypto.randomUUID(),
        number,
        proposalId: body.proposalId ?? null,
        proposalNumber: body.proposalNumber ?? null,
        clientId: body.clientId ?? null,
        clientName,
        contact: String(body.contact ?? "").trim(),
        site: String(body.site ?? "").trim(),
        deliveredAt: body.deliveredAt ? new Date(body.deliveredAt) : now,
        status: String(body.status ?? "rascunho"),
        checklist:
          Array.isArray(body.checklist) && body.checklist.length > 0
            ? body.checklist
            : buildDefaultHandoverChecklist(),
        observations: String(body.observations ?? ""),
        technicalResponsible: String(body.technicalResponsible ?? cfg?.director ?? "Gabriel Cipriano"),
        clientSignature: String(body.clientSignature ?? ""),
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ term: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/handover-terms error:", error);
    return NextResponse.json({ error: "Erro ao criar termo de entrega" }, { status: 500 });
  }
}
