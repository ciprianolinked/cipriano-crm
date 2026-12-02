import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { proposalImages, proposals } from "@/db/schema";
import { ensureSchema } from "@/lib/db-migrations";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGES = 24;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

type Context = { params: Promise<{ id: string }> };

function serialize(row: typeof proposalImages.$inferSelect) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    url: `/api/proposals/${row.proposalId}/images/${row.id}`,
  };
}

export async function GET(_request: Request, { params }: Context) {
  await ensureSchema();
  const { id } = await params;
  const rows = await db
    .select()
    .from(proposalImages)
    .where(eq(proposalImages.proposalId, id))
    .orderBy(desc(proposalImages.zIndex), desc(proposalImages.createdAt));
  return NextResponse.json(
    { images: rows.map(serialize) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request, { params }: Context) {
  await ensureSchema();
  const { id } = await params;
  const [proposal] = await db.select({ id: proposals.id }).from(proposals).where(eq(proposals.id, id)).limit(1);
  if (!proposal) return NextResponse.json({ error: "Proposta não encontrada." }, { status: 404 });
  const existing = await db.select({ id: proposalImages.id }).from(proposalImages).where(eq(proposalImages.proposalId, id));
  if (existing.length >= MAX_IMAGES) {
    return NextResponse.json({ error: `Limite de ${MAX_IMAGES} imagens por proposta. Exclua uma antes de incluir outra.` }, { status: 400 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Envie uma imagem no campo 'file'." }, { status: 400 });
  }
  const blob = file as File;
  const mimeType = String(blob.type || "").toLowerCase();
  if (!ALLOWED.includes(mimeType)) {
    return NextResponse.json({ error: "Formato não aceito. Use PNG, JPG, WEBP ou GIF." }, { status: 415 });
  }
  if (blob.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Imagem maior que 8 MB. Reduza o arquivo antes de incluir." }, { status: 413 });
  }
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (bytes.length === 0) return NextResponse.json({ error: "A imagem está vazia." }, { status: 400 });

  const meta = (field: string, fallback: string) => String(form?.get(field) ?? fallback).slice(0, 120);
  const int = (field: string, fallback: number) => {
    const n = Number(form?.get(field) ?? fallback);
    return Number.isFinite(n) ? Math.round(n) : fallback;
  };

  const [row] = await db
    .insert(proposalImages)
    .values({
      proposalId: id,
      data: bytes,
      mimeType,
      fileName: meta("fileName", blob.name || "imagem").replace(/[\\/\u0000-\u001f]/g, ""),
      sizeBytes: bytes.length,
      x: int("x", 0),
      y: int("y", 0),
      width: Math.min(1200, Math.max(60, int("width", 420))),
      height: Math.min(900, Math.max(40, int("height", 260))),
      rotation: int("rotation", 0),
      opacity: Math.min(100, Math.max(10, int("opacity", 100))),
      zIndex: int("zIndex", existing.length + 1),
      caption: meta("caption", ""),
      scope: meta("scope", "Geral"),
      includeInPdf: form?.get("includeInPdf") !== "false",
      linkToScopeSection: form?.get("linkToScopeSection") === "true",
    })
    .returning();
  return NextResponse.json({ image: serialize(row) }, { status: 201 });
}
