import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import crypto from "crypto";
import { db } from "@/db";
import { contracts } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { ECONOMIC_INDICES_COMPARISON, daysBetween } from "@/lib/format";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(contracts).orderBy(desc(contracts.updatedAt));
    const now = new Date();

    const enriched = rows.map((c) => {
      const nextReadjust = c.nextReadjustAt ? new Date(c.nextReadjustAt) : null;
      const daysToReadjust = nextReadjust ? daysBetween(now, nextReadjust) : null;
      const overdue = daysToReadjust !== null && daysToReadjust < 0 && c.status === "ativo";
      const alert = daysToReadjust !== null && daysToReadjust <= 30 && c.status === "ativo";
      const idxResult =
        ECONOMIC_INDICES_COMPARISON.results.find((r) => r.indexName === c.indexName) ??
        ECONOMIC_INDICES_COMPARISON.results[0];
      const projectedCents = c.monthlyCents
        ? Math.round(c.monthlyCents * (1 + idxResult.accumulatedPct / 100))
        : null;

      return {
        ...c,
        daysToReadjust,
        overdue,
        alert,
        accumulatedPct: idxResult.accumulatedPct,
        projectedCents,
        comparison: ECONOMIC_INDICES_COMPARISON,
      };
    });

    const monthlyActiveCents = enriched
      .filter((c) => c.status === "ativo" && c.contractKind === "manutencao")
      .reduce((acc, c) => acc + c.monthlyCents, 0);

    const alerts = enriched.filter((c) => c.alert);

    return NextResponse.json({
      contracts: enriched,
      comparison: ECONOMIC_INDICES_COMPARISON,
      alerts,
      monthlyActiveCents,
    });
  } catch (error) {
    console.error("GET /api/maintenance error:", error);
    return NextResponse.json({ error: "Erro ao listar contratos" }, { status: 500 });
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

    const contractKind = String(body.contractKind ?? "manutencao");
    const monthlyCents = Math.max(0, Math.round(Number(body.monthlyCents ?? 0)));
    const cycleMonths = Math.max(1, Number(body.cycleMonths ?? 12) || 12);
    const contractValueCents =
      body.contractValueCents !== undefined
        ? Math.max(0, Math.round(Number(body.contractValueCents)))
        : monthlyCents * cycleMonths;

    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    const nextReadjustAt = new Date(startDate.getTime());
    nextReadjustAt.setMonth(nextReadjustAt.getMonth() + cycleMonths);

    const title =
      String(body.title ?? "").trim() ||
      `${contractKind === "manutencao" ? "Manutenção mensal" : "Fornecimento / serviços"} — ${clientName}`;

    const documentBody =
      String(body.documentBody ?? "").trim() ||
      `MINUTA DE CONTRATO (${contractKind === "manutencao" ? "MANUTENÇÃO MENSAL" : "FORNECIMENTO E SERVIÇOS"})\n\nCONTRATADA: Cipriano Tecnologia e Segurança Eletrônica LTDA · CNPJ 69.978.603/0001-69 · CREA-SP 5071138295-SP.\nCONTRATANTE: ${clientName}.\n${body.proposalNumber ? `PROPOSTA VINCULADA: ${body.proposalNumber} (R${body.proposalRevision ?? 1}).\n` : ""}\nCLÁUSULA 1ª — OBJETO\n${body.description || "Execução conforme especificações técnicas da proposta comercial vinculada."}\n\nCLÁUSULA 2ª — CONDIÇÕES FINANCEIRAS\nValor contratual: R$ ${(contractValueCents / 100).toFixed(2).replace(".", ",")}${contractKind === "manutencao" ? ` (mensalidade de R$ ${(monthlyCents / 100).toFixed(2).replace(".", ",")}, reajuste anual pelo ${body.indexName || "IPCA"})` : ""}.\n\nCLÁUSULA 3ª — GARANTIA E LGPD\nExecução em conformidade com as normas ABNT e Lei nº 13.709/2018 (LGPD).`;

    const now = new Date();
    const [created] = await db
      .insert(contracts)
      .values({
        id: crypto.randomUUID(),
        clientId: body.clientId ?? null,
        clientName,
        title,
        description: body.description ? String(body.description) : null,
        proposalId: body.proposalId ?? null,
        proposalNumber: body.proposalNumber ?? null,
        proposalRevision: Number(body.proposalRevision ?? 1) || 1,
        documentRevision: 1,
        hasDocument: true,
        documentBody,
        generationSource: body.proposalId ? "proposta" : "manual",
        monthlyCents,
        contractKind,
        contractValueCents,
        startDate,
        cycleMonths,
        indexName: String(body.indexName ?? "IPCA"),
        status: String(body.status ?? "rascunho"),
        nextReadjustAt,
        readjusts: [],
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({ contract: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/maintenance error:", error);
    return NextResponse.json({ error: "Erro ao criar contrato" }, { status: 500 });
  }
}
