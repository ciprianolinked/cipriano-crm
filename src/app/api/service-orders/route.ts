import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { serviceOrders, settings } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(serviceOrders)
      .orderBy(desc(serviceOrders.createdAt));
    return NextResponse.json({ serviceOrders: rows });
  } catch (error) {
    console.error("GET /api/service-orders error:", error);
    return NextResponse.json({ error: "Erro ao listar ordens de serviço" }, { status: 500 });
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
    const nextCounter = (cfg?.osCounter ?? 0) + 1;
    const year = new Date().getFullYear();
    const number = `OS-${year}-${String(nextCounter).padStart(4, "0")}`;

    await db
      .update(settings)
      .set({ osCounter: nextCounter, updatedAt: new Date() })
      .where(eq(settings.id, "default"));

    const now = new Date();
    const [created] = await db
      .insert(serviceOrders)
      .values({
        id: crypto.randomUUID(),
        number,
        kind: String(body.kind ?? "corretiva"),
        status: String(body.status ?? "aberta"),
        priority: String(body.priority ?? "normal"),
        clientId: body.clientId ?? null,
        clientName,
        contact: String(body.contact ?? "").trim(),
        phone: String(body.phone ?? "").trim(),
        email: String(body.email ?? "").trim(),
        site: String(body.site ?? "").trim(),
        description: String(body.description ?? "").trim(),
        diagnosis: String(body.diagnosis ?? "").trim(),
        solution: String(body.solution ?? "").trim(),
        technician: String(body.technician ?? cfg?.director ?? "Gabriel Cipriano").trim(),
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : now,
        laborCents: Math.max(0, Math.round(Number(body.laborCents ?? 0))),
        items: Array.isArray(body.items) ? body.items : [],
        notes: String(body.notes ?? ""),
        clientSignature: String(body.clientSignature ?? ""),
        originProposalId: body.originProposalId ?? null,
        originProposalNumber: body.originProposalNumber ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ serviceOrder: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/service-orders error:", error);
    return NextResponse.json({ error: "Erro ao abrir ordem de serviço" }, { status: 500 });
  }
}
