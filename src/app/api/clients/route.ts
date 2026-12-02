import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(clients).orderBy(desc(clients.createdAt));
    return NextResponse.json({ clients: rows });
  } catch (error) {
    console.error("GET /api/clients error:", error);
    return NextResponse.json({ error: "Erro ao listar clientes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Nome do cliente é obrigatório" }, { status: 400 });
    }

    const now = new Date();
    const [created] = await db
      .insert(clients)
      .values({
        id: crypto.randomUUID(),
        name,
        company: String(body.company ?? name).trim() || name,
        contactName: body.contactName ? String(body.contactName).trim() : null,
        email: body.email ? String(body.email).trim() : null,
        phone: body.phone ? String(body.phone).trim() : null,
        document: body.document ? String(body.document).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        city: body.city ? String(body.city).trim() : null,
        state: body.state ? String(body.state).trim() : null,
        segment: body.segment ? String(body.segment).trim() : null,
        source: body.source ? String(body.source).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ client: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/clients error:", error);
    return NextResponse.json({ error: "Erro ao cadastrar cliente" }, { status: 500 });
  }
}
