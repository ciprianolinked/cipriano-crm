import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { proposalImages } from "@/db/schema";
import { ensureSchema } from "@/lib/db-migrations";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; imageId: string }> };

function serialize(row: typeof proposalImages.$inferSelect) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    url: `/api/proposals/${row.proposalId}/images/${row.id}`,
  };
}

export async function GET(request: Request, { params }: Context) {
  await ensureSchema();
  const { id, imageId } = await params;
  const [row] = await db
    .select()
    .from(proposalImages)
    .where(eq(proposalImages.id, imageId))
    .limit(1);
  if (!row || row.proposalId !== id) return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 });
  if (new URL(request.url).searchParams.get("download") === "1") {
    return new Response(new Uint8Array(row.data), {
      headers: {
        "Content-Type": row.mimeType,
        "Content-Disposition": `attachment; filename="${row.fileName.replace(/["\\]/g, "_")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mimeType,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function PATCH(request: Request, { params }: Context) {
  await ensureSchema();
  const { id, imageId } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const [current] = await db.select().from(proposalImages).where(eq(proposalImages.id, imageId)).limit(1);
  if (!current || current.proposalId !== id) return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 });

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of ["caption", "scope"] as const) {
    if (key in body) patch[key] = String(body[key] ?? "").slice(0, 240);
  }
  for (const key of ["x", "y", "width", "height", "rotation", "opacity", "zIndex"] as const) {
    if (key in body) {
      const n = Number(body[key]);
      if (Number.isFinite(n)) patch[key] = Math.round(n);
    }
  }
  if (patch.width !== undefined) patch.width = Math.min(1200, Math.max(60, Number(patch.width)));
  if (patch.height !== undefined) patch.height = Math.min(900, Math.max(40, Number(patch.height)));
  if (patch.opacity !== undefined) patch.opacity = Math.min(100, Math.max(10, Number(patch.opacity)));
  if ("includeInPdf" in body) patch.includeInPdf = Boolean(body.includeInPdf);
  if ("linkToScopeSection" in body) patch.linkToScopeSection = Boolean(body.linkToScopeSection);

  const [row] = await db.update(proposalImages).set(patch).where(eq(proposalImages.id, imageId)).returning();
  return NextResponse.json({ image: serialize(row) });
}

export async function DELETE(_request: Request, { params }: Context) {
  await ensureSchema();
  const { id, imageId } = await params;
  await db
    .delete(proposalImages)
    .where(eq(proposalImages.id, imageId));
  return NextResponse.json({ ok: true });
}
