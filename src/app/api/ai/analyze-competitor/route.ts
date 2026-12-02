import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { catalogItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { runAiJsonPrompt } from "@/lib/ai";
import {
  deterministicAnalyzeCompetitor,
  buildCompetitorSummary,
  type AnalyzedCompetitorItem,
} from "@/lib/competitor-analyzer";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const rawText = String(body.text ?? "").trim();
    const files: Array<{ name: string; content: string }> = Array.isArray(body.files)
      ? body.files.slice(0, 6)
      : [];

    const combinedText = [
      rawText,
      ...files.map((f) => `\n--- ARQUIVO: ${f.name} ---\n${f.content || ""}`),
    ]
      .filter(Boolean)
      .join("\n")
      .trim();

    if (!combinedText) {
      return NextResponse.json(
        { error: "Envie ao menos 1 arquivo ou cole o texto da proposta do concorrente." },
        { status: 400 }
      );
    }

    const catalog = await db.select().from(catalogItems);
    const options = {
      includeMisc5: body.includeMisc5 !== false,
      includeInfra10: body.includeInfra10 !== false,
      includeLabor: body.includeLabor !== false,
    };

    const aiResult = await runAiJsonPrompt(
      `Você é engenheiro comercial da Cipriano Tech & Security (CFTV IP, Controle de Acesso, Redes, Energia).
Extraia todos os itens de propostas de concorrentes e retorne JSON estrito no formato:
{"items":[{"scope":"CFTV IP | Controle de Acesso | Rede e Infraestrutura | Energia e Proteção | Alarme e Perímetro | Projeto e Serviços Técnicos","kind":"equipamento | servico | material","description":"...","spec":"...","unit":"un | m | vb | kit","qty":1,"competitorUnitPrice":0}]}`,
      `Texto extraído de até 6 arquivos do concorrente:\n${combinedText.slice(0, 18000)}`
    );

    if (aiResult) {
      try {
        const parsed = JSON.parse(aiResult.text);
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          const mapped: AnalyzedCompetitorItem[] = parsed.items.map(
            (it: Record<string, unknown>, idx: number) => {
              const desc = String(it.description ?? "Item extraído");
              const lower = desc.toLowerCase();
              const catMatch = catalog.find(
                (c) =>
                  (c.model && lower.includes(c.model.toLowerCase())) ||
                  lower.includes(c.description.toLowerCase().slice(0, 14))
              );
              const compPrice = Number(it.competitorUnitPrice ?? 0) || 0;
              const ourUnitPrice = catMatch
                ? Number((catMatch.priceCents / 100).toFixed(2))
                : compPrice > 0
                  ? Number((compPrice * 0.92).toFixed(2))
                  : 350;

              return {
                id: `ai-${idx + 1}-${Date.now().toString(36)}`,
                scope: String(it.scope ?? "CFTV IP"),
                kind:
                  it.kind === "servico" || it.kind === "material" ? it.kind : "equipamento",
                description: catMatch ? catMatch.description : desc,
                spec: String(it.spec || catMatch?.spec || ""),
                unit: String(it.unit || catMatch?.unit || "un"),
                qty: Math.max(1, Number(it.qty ?? 1) || 1),
                competitorUnitPrice: compPrice || Number((ourUnitPrice * 1.1).toFixed(2)),
                ourUnitPrice,
                matchedCatalogCode: catMatch?.code ?? null,
                matchedCatalogId: catMatch?.id ?? null,
              };
            }
          );

          const analysis = buildCompetitorSummary(
            mapped,
            aiResult.provider,
            aiResult.model,
            options
          );
          return NextResponse.json({ analysis });
        }
      } catch {
        // fallback below
      }
    }

    const analysis = deterministicAnalyzeCompetitor(combinedText, catalog, options);
    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("POST /api/ai/analyze-competitor error:", error);
    return NextResponse.json(
      { error: "Erro ao analisar propostas do concorrente." },
      { status: 500 }
    );
  }
}
