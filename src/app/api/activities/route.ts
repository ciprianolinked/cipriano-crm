import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(activities).orderBy(asc(activities.dueAt));
    return NextResponse.json({ activities: rows });
  } catch (error) {
    console.error("GET /api/activities error:", error);
    return NextResponse.json({ error: "Erro ao listar atividades" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const clientName = String(body.clientName ?? "").trim();
    if (!title || !clientName) {
      return NextResponse.json({ error: "Título e cliente são obrigatórios" }, { status: 400 });
    }

    const [created] = await db
      .insert(activities)
      .values({
        id: crypto.randomUUID(),
        proposalId: body.proposalId ?? null,
        proposalNumber: body.proposalNumber ?? null,
        clientName,
        title,
        dueAt: body.dueAt ? new Date(body.dueAt) : new Date(),
        done: false,
        createdAt: new Date(),
      })
      .returning();

    return NextResponse.json({ activity: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/activities error:", error);
    return NextResponse.json({ error: "Erro ao criar atividade" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const id = String(body.id ?? "");
    if (!id) {
      return NextResponse.json({ error: "ID é obrigatório" }, { status: 400 });
    }

    const done = Boolean(body.done);
    const [updated] = await db
      .update(activities)
      .set({
        done,
        doneAt: done ? new Date() : null,
      })
      .where(eq(activities.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Atividade não encontrada" }, { status: 404 });
    }

    return NextResponse.json({ activity: updated });
  } catch (error) {
    console.error("PATCH /api/activities error:", error);
    return NextResponse.json({ error: "Erro ao atualizar atividade" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureSeeded();
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "ID é obrigatório" }, { status: 400 });
    }
    await db.delete(activities).where(eq(activities.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/activities error:", error);
    return NextResponse.json({ error: "Erro ao excluir atividade" }, { status: 500 });
  }
}
