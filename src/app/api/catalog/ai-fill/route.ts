import { NextResponse } from "next/server";
import { ensureBootstrap, listCatalog } from "@/lib/data";
import { generateCatalogCode, inferCatalogAttributes } from "@/lib/catalog-smart";
import { generateAiText } from "@/lib/ai-provider";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const SEGMENTS = ["CFTV IP", "Controle de Acesso", "Perímetro e Alarme", "Rede e Infraestrutura", "Projeto e Serviços Técnicos", "Manutenção", "Geral"];

export async function POST(request: Request) {
  await ensureBootstrap();
  const body = await request.json().catch(() => ({})) as { description?: string; model?: string; brand?: string; category?: string; segment?: string; kind?: string };
  const description = String(body.description ?? "").trim().slice(0, 240);
  if (!description) return NextResponse.json({ error: "Informe ao menos o nome ou descrição do produto para preencher com IA." }, { status: 400 });
  const existing = await listCatalog();
  const existingCodes = existing.map((item) => item.code);
  const local = inferCatalogAttributes({ description, model: body.model, brand: body.brand, category: body.category, segment: body.segment, kind: body.kind }, existingCodes);
  try {
    const result = await generateAiText({
      json: true,
      system: `Você auxilia no preenchimento de um catálogo ERP de segurança eletrônica. Responda somente JSON com as chaves kind, model, brand, category, segment, unit, spec, tags, warranty e leadTime. Segmento deve ser um destes: ${SEGMENTS.join(", ")}. Use apenas informações presentes na descrição, modelo e marca informados. Não invente especificações, garantias, prazos, preços ou marcas: deixe vazio quando não houver confirmação.`,
      prompt: JSON.stringify({ description, model: body.model ?? "", brand: body.brand ?? "" }),
    });
    const parsed = JSON.parse(result.text) as Record<string, unknown>;
    const safe = (value: unknown, limit: number) => typeof value === "string" ? value.trim().slice(0, limit) : "";
    const kind = parsed.kind === "servico" ? "servico" : "equipamento";
    const category = safe(parsed.category, 80) || local.category;
    const segment = SEGMENTS.includes(String(parsed.segment ?? "")) ? String(parsed.segment) : local.segment;
    return NextResponse.json({
      suggestion: {
        code: generateCatalogCode({ kind, category, segment, description }, existingCodes), kind,
        model: safe(parsed.model, 120) || String(body.model ?? ""), brand: safe(parsed.brand, 120) || String(body.brand ?? ""),
        category, segment, unit: safe(parsed.unit, 20) || "un", spec: safe(parsed.spec, 300), tags: safe(parsed.tags, 200),
        warranty: safe(parsed.warranty, 120), leadTime: safe(parsed.leadTime, 120),
      },
      source: "ia", provider: result.provider, model: result.model,
    });
  } catch {
    // The local suggestion remains available without pretending that Gemini was called.
    return NextResponse.json({ suggestion: local, source: "motor-tecnico" });
  }
}
