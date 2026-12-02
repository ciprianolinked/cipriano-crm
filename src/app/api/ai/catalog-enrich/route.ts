import { NextRequest, NextResponse } from "next/server";
import { runAiJsonPrompt } from "@/lib/ai";
import { findManufacturerImage } from "@/lib/manufacturer-image";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const description = String(body.description ?? "").trim();
    if (!description) {
      return NextResponse.json({ error: "Informe a descrição do item." }, { status: 400 });
    }

    const inputBrand = String(body.brand ?? "").trim();
    const inputModel = String(body.model ?? "").trim();

    // Run Gemini enrichment and manufacturer image lookup in parallel
    const [aiResult, initialImage] = await Promise.all([
      runAiJsonPrompt(
        `Você é especialista em segurança eletrônica IP da Cipriano Tech & Security.
Dado o nome/descrição de um equipamento ou serviço, retorne JSON estrito:
{"kind":"equipamento | servico | material","category":"CFTV | Acesso | Rede | Energia | Elétrica | Serviços","segment":"CFTV IP | Controle de Acesso | Rede e Infraestrutura | Energia e Proteção | Geral","brand":"...","model":"...","spec":"Especificação técnica concisa com normas/protocolos","unit":"un | m | vb","warranty":"12 meses fabricante","leadTime":"5 a 10 dias úteis","tags":["tag1","tag2"]}`,
        `Item: ${description}\nMarca informada: ${inputBrand}\nModelo informado: ${inputModel}`
      ),
      findManufacturerImage({
        description,
        brand: inputBrand,
        model: inputModel,
      }),
    ]);

    const lower = description.toLowerCase();
    const isService = /(m[aã]o de obra|instala|manuten|servi[cç]o|visita|configura)/i.test(lower);
    const isAccess = /(facial|acesso|leitor|fechadura|catraca|tag|bt\s*4001)/i.test(lower);
    const isNetwork = /(switch|cabo|rack|conector|patch|ubiquiti|roteador|fibra|bandeja)/i.test(lower);
    const isEnergy = /(nobreak|bateria|fonte|quadro|dps|disjuntor|r[eé]gua)/i.test(lower);

    let enriched: {
      kind: string;
      category: string;
      segment: string;
      brand: string;
      model: string;
      spec: string;
      unit: string;
      warranty: string;
      leadTime: string;
      tags: string[];
      imageUrl?: string | null;
      imageSource?: string | null;
    } | null = null;

    let provider: "gemini" | "local" = "local";
    let modelName = "Análise técnica embutida Cipriano";

    if (aiResult) {
      try {
        const parsed = JSON.parse(aiResult.text);
        enriched = {
          kind: parsed.kind || (isService ? "servico" : "equipamento"),
          category: parsed.category || "CFTV",
          segment: parsed.segment || "CFTV IP",
          brand: parsed.brand || inputBrand,
          model: parsed.model || inputModel,
          spec: parsed.spec || "",
          unit: parsed.unit || "un",
          warranty: parsed.warranty || "12 meses fabricante",
          leadTime: parsed.leadTime || "5 a 10 dias úteis",
          tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        };
        provider = aiResult.provider;
        modelName = aiResult.model;
      } catch {
        enriched = null;
      }
    }

    if (!enriched) {
      const category = isService
        ? "Serviços"
        : isAccess
          ? "Acesso"
          : isNetwork
            ? "Rede"
            : isEnergy
              ? "Energia"
              : "CFTV";

      const segment = isAccess
        ? "Controle de Acesso"
        : isEnergy
          ? "Energia e Proteção"
          : isNetwork
            ? "Rede e Infraestrutura"
            : isService
              ? "Geral"
              : "CFTV IP";

      const knownBrands = [
        "Intelbras",
        "Hikvision",
        "Furukawa",
        "Ubiquiti",
        "WD Purple",
        "Sec Power",
        "Control iD",
        "JFL",
        "PPA",
      ];
      const brand =
        inputBrand || knownBrands.find((b) => lower.includes(b.toLowerCase())) || "";

      // Extract model token heuristically (alphanumeric code like VIP 1230 B, DS-K1T673DX, NVD 3032, S1110G-PA)
      const modelMatch = description.match(
        /\b([A-Z]{2,5}[-\s]?\d{2,5}[A-Z0-9\-+]*)\b/
      );
      const detectedModel = inputModel || (modelMatch ? modelMatch[1] : "");

      const specMap: Record<string, string> = {
        CFTV: "Equipamento CFTV IP profissional · compressão H.265+ · padrão ONVIF · garantia oficial do fabricante",
        Acesso:
          "Controlador de acesso IP · comunicação TCP/IP · integração com fechadura eletroímã/solenoide e botoeira",
        Rede: "Infraestrutura de rede estruturada homologada · alta performance para tráfego IP / PoE",
        Energia:
          "Alimentação estabilizada e proteção elétrica dimensionada para sistemas críticos de segurança",
        Serviços:
          "Execução técnica especializada conforme normas ABNT NBR 5410/14565 com testes de comissionamento",
      };

      enriched = {
        kind: isService ? "servico" : "equipamento",
        category,
        segment,
        brand,
        model: detectedModel,
        spec: specMap[category] ?? specMap.CFTV,
        unit: isService ? "vb" : lower.includes("cabo") ? "m" : "un",
        warranty: isService ? "03 meses mão de obra" : "12 meses fabricante",
        leadTime: isService ? "Agendamento técnico" : "5 a 10 dias úteis",
        tags: [category.toLowerCase(), segment.toLowerCase(), brand.toLowerCase()].filter(Boolean),
      };
    }

    // If initial lookup didn't find an image and enrichment discovered brand/model, retry once
    let imgResult = initialImage;
    if (
      !imgResult.imageUrl &&
      !isService &&
      (enriched.brand !== inputBrand || enriched.model !== inputModel)
    ) {
      imgResult = await findManufacturerImage({
        description,
        brand: enriched.brand,
        model: enriched.model,
      });
    }

    enriched.imageUrl = imgResult.imageUrl;
    enriched.imageSource = imgResult.source;

    return NextResponse.json({
      enriched,
      provider,
      model: modelName,
      imageFound: Boolean(imgResult.imageUrl),
      imageSource: imgResult.source,
    });
  } catch (error) {
    console.error("POST /api/ai/catalog-enrich error:", error);
    return NextResponse.json({ error: "Erro ao enriquecer item." }, { status: 500 });
  }
}
