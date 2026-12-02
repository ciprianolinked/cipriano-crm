import { NextRequest, NextResponse } from "next/server";
import { runAiJsonPrompt } from "@/lib/ai";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const description = String(body.description ?? "").trim();
    if (!description) {
      return NextResponse.json({ error: "Informe a descrição do item." }, { status: 400 });
    }

    const aiResult = await runAiJsonPrompt(
      `Você é especialista em segurança eletrônica IP da Cipriano Tech & Security.
Dado o nome/descrição de um equipamento ou serviço, retorne JSON estrito:
{"kind":"equipamento | servico | material","category":"CFTV | Acesso | Rede | Energia | Elétrica | Serviços","segment":"CFTV IP | Controle de Acesso | Rede e Infraestrutura | Geral","brand":"...","model":"...","spec":"Especificação técnica concisa com normas/protocolos","unit":"un | m | vb","warranty":"12 meses fabricante","leadTime":"5 a 10 dias úteis","tags":["tag1","tag2"]}`,
      `Item: ${description}\nMarca informada: ${body.brand ?? ""}\nModelo informado: ${body.model ?? ""}`
    );

    if (aiResult) {
      try {
        const parsed = JSON.parse(aiResult.text);
        return NextResponse.json({
          enriched: parsed,
          provider: aiResult.provider,
          model: aiResult.model,
        });
      } catch {
        // fallback below
      }
    }

    const lower = description.toLowerCase();
    const isService = /(m[aã]o de obra|instala|manuten|servi[cç]o|visita|configura)/i.test(lower);
    const isAccess = /(facial|acesso|leitor|fechadura|catraca|tag)/i.test(lower);
    const isNetwork = /(switch|cabo|rack|conector|patch|ubiquiti|roteador|fibra)/i.test(lower);
    const isEnergy = /(nobreak|bateria|fonte|quadro|dps|disjuntor)/i.test(lower);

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
      : isNetwork || isEnergy
        ? "Rede e Infraestrutura"
        : isService
          ? "Geral"
          : "CFTV IP";

    const knownBrands = ["Intelbras", "Hikvision", "Furukawa", "Ubiquiti", "WD Purple", "Sec Power", "Control iD"];
    const brand =
      body.brand ||
      knownBrands.find((b) => lower.includes(b.toLowerCase())) ||
      "";

    const specMap: Record<string, string> = {
      CFTV: "Equipamento CFTV IP profissional · compressão H.265+ · padrão ONVIF · garantia oficial do fabricante",
      Acesso: "Controlador de acesso IP · comunicação TCP/IP · integração com fechadura eletroímã/solenoide e botoeira",
      Rede: "Infraestrutura de rede estruturada homologada · alta performance para tráfego IP / PoE",
      Energia: "Alimentação estabilizada e proteção elétrica dimensionada para sistemas críticos de segurança",
      Serviços: "Execução técnica especializada conforme normas ABNT NBR 5410/14565 com testes de comissionamento",
    };

    return NextResponse.json({
      enriched: {
        kind: isService ? "servico" : "equipamento",
        category,
        segment,
        brand,
        model: body.model || "",
        spec: specMap[category] ?? specMap.CFTV,
        unit: isService ? "vb" : lower.includes("cabo") ? "m" : "un",
        warranty: isService ? "03 meses mão de obra" : "12 meses fabricante",
        leadTime: isService ? "Agendamento técnico" : "5 a 10 dias úteis",
        tags: [category.toLowerCase(), segment.toLowerCase(), brand.toLowerCase()].filter(Boolean),
      },
      provider: "local",
      model: "Heurística técnica Cipriano",
    });
  } catch (error) {
    console.error("POST /api/ai/catalog-enrich error:", error);
    return NextResponse.json({ error: "Erro ao enriquecer item." }, { status: 500 });
  }
}
