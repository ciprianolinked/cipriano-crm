import { NextResponse } from "next/server";
import { ensureBootstrap, listCatalog } from "@/lib/data";
import { generateCatalogCode, inferCatalogAttributes } from "@/lib/catalog-smart";
import { maybePolishWithLLM } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SEGMENTS = [
  "CFTV IP",
  "Controle de Acesso",
  "Perímetro e Alarme",
  "Rede e Infraestrutura",
  "Projeto e Serviços Técnicos",
  "Manutenção",
  "Geral",
];

export async function POST(request: Request) {
  await ensureBootstrap();
  const body = (await request.json().catch(() => ({}))) as {
    description?: string;
    model?: string;
    brand?: string;
    category?: string;
    segment?: string;
    kind?: string;
  };
  const description = String(body.description ?? "").trim().slice(0, 240);
  if (!description) {
    return NextResponse.json({ error: "Informe ao menos o nome ou descrição do produto para preencher com IA." }, { status: 400 });
  }

  const existing = await listCatalog();
  const existingCodes = existing.map((item) => item.code);
  const local = inferCatalogAttributes(
    {
      description,
      model: body.model,
      brand: body.brand,
      category: body.category,
      segment: body.segment,
      kind: body.kind,
    },
    existingCodes,
  );

  const polished = await maybePolishWithLLM({
    system:
      "Você é engenheiro especialista em catálogo ERP de segurança eletrônica (CFTV IP, Controle de Acesso, Redes, Energia, Perímetro e Serviços). " +
      `A partir do nome/modelo informado, preencha os metadados técnicos reais em JSON com as chaves: ` +
      `kind ("equipamento" ou "servico"), model (código do modelo se identificável, ou ""), brand (fabricante ou ""), ` +
      `category (curta: CFTV, Acesso, Rede, Energia, Alarme, Perímetro, Interfonia, Serviços), ` +
      `segment (um dentre: ${SEGMENTS.join(", ")}), unit (un, m, cx, porta, ponto, h, vb, mês), ` +
      `spec (especificação técnica objetiva em 1 linha, sem inventar preços), tags (3 a 5 termos separados por vírgula), ` +
      `warranty (ex.: "12 meses fabricante") e leadTime (ex.: "5 a 10 dias úteis").`,
    prompt: JSON.stringify({ description, model: body.model ?? "", brand: body.brand ?? "" }),
  });

  if (polished) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(polished);
    } catch {
      const match = polished.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          parsed = JSON.parse(match[0]);
        } catch {
          parsed = {};
        }
      }
    }
    const kind = parsed.kind === "servico" ? "servico" : local.kind;
    const category = String(parsed.category || local.category).trim().slice(0, 80);
    const segment = SEGMENTS.includes(String(parsed.segment ?? "")) ? String(parsed.segment) : local.segment;
    const code = generateCatalogCode({ kind, category, segment, description }, existingCodes);
    return NextResponse.json({
      suggestion: {
        code,
        kind,
        model: String(parsed.model ?? local.model).trim().slice(0, 120),
        brand: String(parsed.brand ?? local.brand).trim().slice(0, 120),
        category,
        segment,
        unit: String(parsed.unit || local.unit).trim().slice(0, 20),
        spec: String(parsed.spec || local.spec).trim().slice(0, 300),
        tags: String(parsed.tags || local.tags).trim().slice(0, 200),
        warranty: String(parsed.warranty || local.warranty).trim().slice(0, 120),
        leadTime: String(parsed.leadTime || local.leadTime).trim().slice(0, 120),
      },
      source: "ia",
    });
  }
  return NextResponse.json({ suggestion: local, source: "motor-tecnico" });
}
