import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { proposals, proposalImages } from "@/db/schema";
import { generateAiText } from "@/lib/ai-provider";
import { GeminiError } from "@/lib/gemini-client";
import { calcTotals } from "@/lib/proposal/catalog";
import {
  buildBudgetSnapshot,
  reanalysisSystemPrompt,
  reanalysisUserPrompt,
  reanalyzableSections,
  validateReanalysis,
  type BudgetSnapshot,
} from "@/lib/proposal-reanalysis";
import type { ProposalItem, ProposalSection } from "@/lib/proposal/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  if (Number(request.headers.get("content-length") ?? 0) > 256000) {
    return json({ error: "Documento muito grande para reanálise." }, 413);
  }
  const body = (await request.json().catch(() => null)) as {
    items?: ProposalItem[];
    sections?: ProposalSection[];
    discountPct?: number;
    installments?: number;
    clientName?: string;
    site?: string;
    kicker?: string;
  } | null;
  if (!body || !Array.isArray(body.items) || !Array.isArray(body.sections) || typeof body.discountPct !== "number") {
    return json({ error: "Envie os itens, blocos e desconto atuais da proposta." }, 400);
  }
  if (body.items.length > 300 || body.sections.length > 80) {
    return json({ error: "Documento excede o limite de itens/blocos para reanálise." }, 400);
  }

  const [proposal] = await db.select({ id: proposals.id }).from(proposals).where(eq(proposals.id, id)).limit(1);
  if (!proposal) return json({ error: "Proposta não encontrada." }, 404);

  const totals = calcTotals(body.items, body.discountPct, body.installments ?? 3);
  const budget = buildBudgetSnapshot(body.items, totals.subtotalCents, totals.totalCents, body.discountPct);
  const source = reanalyzableSections(body.sections);
  if (!source.length) return json({ error: "Não há blocos de escopo para reanalisar." }, 400);

  const images = await db
    .select({ caption: proposalImages.caption, scope: proposalImages.scope, includeInPdf: proposalImages.includeInPdf })
    .from(proposalImages)
    .where(eq(proposalImages.proposalId, id));
  const captions = images
    .filter((image) => image.includeInPdf && image.caption.trim())
    .map((image) => `${image.scope}: ${image.caption}`);

  let result;
  try {
    result = await generateAiText({
      system: reanalysisSystemPrompt(),
      json: true,
      prompt: reanalysisUserPrompt({
        clientName: String(body.clientName ?? "").slice(0, 200),
        site: String(body.site ?? "").slice(0, 200),
        kicker: String(body.kicker ?? "Proposta comercial").slice(0, 120),
        budget: budget as BudgetSnapshot,
        sections: source,
        imageCaptions: captions.slice(0, 20),
      }),
    });
  } catch (error) {
    return json({ error: error instanceof GeminiError ? `${error.message} Nenhum texto foi alterado.` : "IA indisponível. Nenhum texto foi alterado." }, 503);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(result.text);
  } catch {
    return json({ error: "A IA retornou um formato inválido. Nenhum texto foi alterado; tente novamente." }, 503);
  }
  try {
    const validated = validateReanalysis(parsed, source, budget);
    return json({
      blocks: validated.sections,
      changed: validated.changed,
      source: result.provider,
      model: result.model,
      message: validated.changed.length
        ? `Escopo reanalisado com os valores atuais: ${validated.changed.join(", ")}. Revise e salve a proposta.`
        : "A IA confirmou que os textos já estão coerentes com os itens e valores atuais. Nada foi alterado.",
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Revisão recusada. Nenhum texto foi alterado." }, 422);
  }
}
