import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await req.json();

    const [updated] = await db
      .update(clients)
      .set({
        name: body.name ? String(body.name).trim() : undefined,
        company: body.company !== undefined ? String(body.company).trim() : undefined,
        contactName: body.contactName !== undefined ? body.contactName || null : undefined,
        email: body.email !== undefined ? body.email || null : undefined,
        phone: body.phone !== undefined ? body.phone || null : undefined,
        document: body.document !== undefined ? body.document || null : undefined,
        address: body.address !== undefined ? body.address || null : undefined,
        city: body.city !== undefined ? body.city || null : undefined,
        state: body.state !== undefined ? body.state || null : undefined,
        segment: body.segment !== undefined ? body.segment || null : undefined,
        source: body.source !== undefined ? body.source || null : undefined,
        notes: body.notes !== undefined ? body.notes || null : undefined,
        updatedAt: new Date(),
      })
      .where(eq(clients.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ client: updated });
  } catch (error) {
    console.error("PUT /api/clients/[id] error:", error);
    return NextResponse.json({ error: "Erro ao atualizar cliente" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const deleted = await db.delete(clients).where(eq(clients.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/clients/[id] error:", error);
    return NextResponse.json({ error: "Erro ao excluir cliente" }, { status: 500 });
  }
}
