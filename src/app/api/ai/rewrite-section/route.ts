import { NextRequest, NextResponse } from "next/server";
import { runAiJsonPrompt } from "@/lib/ai";
import { formatReais } from "@/lib/format";
import type { ProposalItem, ProposalSection } from "@/db/schema";

interface EquipmentInventorySummary {
  cameraQty: number;
  cameras: ProposalItem[];
  nvrs: ProposalItem[];
  storage: ProposalItem[];
  accessQty: number;
  accessItems: ProposalItem[];
  networkItems: ProposalItem[];
  energyItems: ProposalItem[];
  perimeterItems: ProposalItem[];
  serviceItems: ProposalItem[];
  otherEquipments: ProposalItem[];
  scopes: string[];
}

function classifyProposalInventory(items: ProposalItem[]): EquipmentInventorySummary {
  const cameras: ProposalItem[] = [];
  const nvrs: ProposalItem[] = [];
  const storage: ProposalItem[] = [];
  const accessItems: ProposalItem[] = [];
  const networkItems: ProposalItem[] = [];
  const energyItems: ProposalItem[] = [];
  const perimeterItems: ProposalItem[] = [];
  const serviceItems: ProposalItem[] = [];
  const otherEquipments: ProposalItem[] = [];

  for (const item of items) {
    const text = `${item.desc} ${item.spec} ${item.scope ?? ""}`.toLowerCase();
    if (item.kind === "servico") {
      serviceItems.push(item);
      continue;
    }
    if (/(c[aâ]mera|vip\s*\d|bullet|dome|colorvu|speed dome|ptz)/i.test(text)) {
      cameras.push(item);
    } else if (/(nvr|dvr|gravador|nvd\s*\d)/i.test(text)) {
      nvrs.push(item);
    } else if (/(hd\b|disco r[ií]gido|wd\s*purple|wd84|skyhawk|armazenamento)/i.test(text)) {
      storage.push(item);
    } else if (/(facial|leitor|acesso|fechadura|botoeira|acionador|catraca|rfid|tag|controlador)/i.test(text)) {
      accessItems.push(item);
    } else if (/(nobreak|bateria|fonte|quadro|dps|disjuntor|r[eé]gua|el[eé]tric)/i.test(text)) {
      energyItems.push(item);
    } else if (/(cerca|alarme|sensor|sirene|per[ií]metro|iva)/i.test(text)) {
      perimeterItems.push(item);
    } else if (/(switch|cabo|rack|conector|rj-?45|bandeja|ubiquiti|infraestrutura|eletroduto|canaleta|miscel|vbox)/i.test(text)) {
      networkItems.push(item);
    } else {
      otherEquipments.push(item);
    }
  }

  const cameraQty = cameras.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const accessQty = accessItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const scopes = Array.from(
    new Set(
      items
        .map((i) => i.scope?.trim())
        .filter((s): s is string => Boolean(s))
    )
  );

  return {
    cameraQty,
    cameras,
    nvrs,
    storage,
    accessQty,
    accessItems,
    networkItems,
    energyItems,
    perimeterItems,
    serviceItems,
    otherEquipments,
    scopes,
  };
}

function buildKeylessReanalysis(
  clientName: string,
  site: string,
  items: ProposalItem[]
): Record<string, string> {
  if (items.length === 0) {
    return {
      objeto: `Proposta técnica e comercial para ${clientName}${site ? `, no local ${site}` : ""}. Os equipamentos e serviços específicos serão definidos conforme planilha comercial desta proposta.`,
      escopo: "• Escopo pendente de inclusão dos equipamentos e serviços na planilha comercial.",
      equipamentos: "• Nenhum equipamento ou serviço incluído até o momento.",
    };
  }

  const inv = classifyProposalInventory(items);
  const fronts: string[] = [];
  if (inv.cameraQty > 0) fronts.push(`CFTV IP (${inv.cameraQty} câmera(s))`);
  if (inv.nvrs.length > 0) fronts.push(`gravação digital (${inv.nvrs.map((n) => `${n.qty}× ${n.desc}`).join(", ")})`);
  if (inv.accessQty > 0) fronts.push(`controle de acesso (${inv.accessQty} ponto(s)/dispositivo(s))`);
  if (inv.networkItems.length > 0) fronts.push("rede dedicada e infraestrutura estruturada");
  if (inv.energyItems.length > 0) fronts.push("alimentação estabilizada e proteção elétrica");
  if (inv.perimeterItems.length > 0) fronts.push("proteção perimetral e alarme");
  if (inv.otherEquipments.length > 0) fronts.push("equipamentos complementares");
  if (inv.serviceItems.length > 0) fronts.push("serviços técnicos especializados");

  const frontsText =
    fronts.length > 0 ? fronts.join(", ") : inv.scopes.join(", ") || "segurança eletrônica IP";

  const scopeLines: string[] = [];
  if (inv.cameras.length > 0 || inv.nvrs.length > 0 || inv.storage.length > 0) {
    const camDetail = inv.cameras.map((c) => `${c.qty} ${c.unit} ${c.desc}`).join("; ");
    const nvrDetail = [...inv.nvrs, ...inv.storage].map((n) => `${n.qty} ${n.unit} ${n.desc}`).join("; ");
    scopeLines.push(
      `• CFTV IP e Gravação: fornecimento e integração de ${[camDetail, nvrDetail].filter(Boolean).join(" + ")}, com configuração de rede IP, retenção de imagens e acesso remoto seguro.`
    );
  }
  if (inv.accessItems.length > 0) {
    const accDetail = inv.accessItems.map((a) => `${a.qty} ${a.unit} ${a.desc}`).join("; ");
    scopeLines.push(
      `• Controle de Acesso: implantação de ${accDetail}, incluindo integração física, comunicação TCP/IP, testes de acionamento e cadastro inicial.`
    );
  }
  if (inv.networkItems.length > 0) {
    const netDetail = inv.networkItems.map((n) => `${n.qty} ${n.unit} ${n.desc}`).join("; ");
    scopeLines.push(
      `• Rede e Infraestrutura: ${netDetail}, com organização técnica, conectorização e identificação dos pontos.`
    );
  }
  if (inv.energyItems.length > 0) {
    const eneDetail = inv.energyItems.map((e) => `${e.qty} ${e.unit} ${e.desc}`).join("; ");
    scopeLines.push(
      `• Energia e Proteção: ${eneDetail}, garantindo estabilidade elétrica e continuidade operacional dos ativos críticos.`
    );
  }
  if (inv.perimeterItems.length > 0) {
    const perDetail = inv.perimeterItems.map((p) => `${p.qty} ${p.unit} ${p.desc}`).join("; ");
    scopeLines.push(`• Perímetro e Alarme: ${perDetail}, com setorização e testes de disparo.`);
  }
  if (inv.otherEquipments.length > 0) {
    const othDetail = inv.otherEquipments.map((o) => `${o.qty} ${o.unit} ${o.desc}`).join("; ");
    scopeLines.push(`• Equipamentos complementares: ${othDetail}.`);
  }
  if (inv.serviceItems.length > 0) {
    for (const srv of inv.serviceItems) {
      scopeLines.push(`• ${srv.desc}${srv.spec ? ` — ${srv.spec}` : ""}.`);
    }
  }
  scopeLines.push(
    "• Comissionamento técnico completo, testes funcionais em campo, validação com o responsável do cliente e entrega técnica documentada."
  );

  const layoutLines: string[] = [
    `A distribuição técnica dos equipamentos em ${site || clientName} segue a composição exata da planilha comercial (${items.length} linha(s) discriminada(s)):`,
    inv.cameraQty > 0
      ? `• CFTV: ${inv.cameraQty} ponto(s) de câmera (${inv.cameras.map((c) => c.desc).join(", ")}) com posicionamento validado em campo.`
      : "• CFTV: não há câmeras listadas na planilha atual.",
    inv.nvrs.length > 0 || inv.storage.length > 0
      ? `• Gravação e Armazenamento: ${[...inv.nvrs, ...inv.storage].map((n) => `${n.qty}× ${n.desc}`).join(", ")}.`
      : "• Gravação: aproveitamento do gravador existente ou conforme especificação de projeto.",
    inv.accessQty > 0
      ? `• Controle de Acesso: ${inv.accessQty} dispositivo(s) (${inv.accessItems.map((a) => a.desc).join(", ")}) nos pontos definidos pela administração.`
      : "• Controle de Acesso: não contemplado na composição atual.",
    inv.networkItems.length > 0 || inv.energyItems.length > 0
      ? `• Rack, Rede e Energia: ${[...inv.networkItems, ...inv.energyItems].slice(0, 5).map((x) => x.desc).join(", ")}.`
      : "• Rack e Energia: integração à infraestrutura existente no local.",
  ];

  const objectiveFocus = [
    inv.cameraQty > 0 ? `monitoramento em alta definição com ${inv.cameraQty} câmera(s)` : null,
    inv.accessQty > 0 ? `rastreabilidade de acessos com ${inv.accessQty} dispositivo(s)` : null,
    inv.networkItems.length > 0 ? "infraestrutura de rede dedicada e estável" : null,
    inv.energyItems.length > 0 ? "proteção elétrica e autonomia operacional" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    objeto: `Fornecimento, instalação, configuração e comissionamento de solução técnica para ${clientName}, contemplando ${frontsText}.${site ? `\n\nLocal de execução: ${site}.` : ""}`,
    objetivo: `Elevar a segurança operacional e a confiabilidade dos sistemas de ${clientName}${objectiveFocus ? `, assegurando ${objectiveFocus}` : ""}, com entrega técnica documentada, rastreabilidade de ativos e operação previsível no dia a dia.`,
    escopo: scopeLines.join("\n"),
    layout: layoutLines.join("\n"),
    equipamentos: `• Relação consolidada com ${items.length} item(ns) distribuído(s) em ${inv.scopes.length || 1} segmento(s) (${inv.scopes.join(" · ") || "Geral"}).\n• Equipamentos novos com nota fiscal, especificação técnica conforme tabela abaixo e garantia oficial do fabricante.\n• Qualquer substituição técnica somente ocorre mediante aprovação prévia por escrito, mantendo ou superando o desempenho especificado.`,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === "reanalyze" ? "reanalyze" : "single";
    const clientName = String(body.clientName ?? "Cliente");
    const site = String(body.site ?? "");
    const items: ProposalItem[] = Array.isArray(body.items) ? body.items : [];
    const totalReais = Number(body.totalReais ?? 0) || 0;

    const itemsSummary =
      items.length > 0
        ? items
            .map(
              (i) =>
                `- [${i.scope || i.kind}] ${i.qty} ${i.unit} × ${i.desc}${i.spec ? ` (${i.spec})` : ""} · venda ${formatReais(i.qty * i.price)}`
            )
            .join("\n")
        : "(Nenhum item cadastrado ainda)";

    if (mode === "single") {
      const section: ProposalSection = body.section;
      if (!section?.title) {
        return NextResponse.json({ error: "Bloco inválido" }, { status: 400 });
      }

      const ai = await runAiJsonPrompt(
        `Você é engenheiro comercial sênior da Cipriano Tech & Security (segurança eletrônica IP, CFTV, controle de acesso, redes).
Reescreva o bloco técnico de proposta comercial em português técnico claro, objetivo e alinhado EXATAMENTE aos equipamentos e serviços listados (não invente equipamentos que não estão na lista).
Use "• " no início de tópicos quando apropriado.
Retorne JSON estrito: {"body":"texto reescrito"}`,
        `Cliente: ${clientName}\nLocal: ${site}\nBloco: ${section.title}\nTexto atual:\n${section.body}\n\nEquipamentos e serviços atuais da proposta:\n${itemsSummary}`
      );

      if (ai) {
        try {
          const parsed = JSON.parse(ai.text);
          if (typeof parsed.body === "string" && parsed.body.trim()) {
            return NextResponse.json({
              body: parsed.body.trim(),
              provider: ai.provider,
              model: ai.model,
            });
          }
        } catch {
          // fallback to keyless local analysis
        }
      }

      const keylessMap = buildKeylessReanalysis(clientName, site, items);
      if (keylessMap[section.id]) {
        return NextResponse.json({
          body: keylessMap[section.id],
          provider: "local",
          model: "Análise inteligente embutida Cipriano (sem chave API)",
        });
      }

      const cleaned = section.body
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .join("\n");

      return NextResponse.json({
        body:
          items.length > 0
            ? `${cleaned}\n\n• Alinhado aos ${items.length} item(ns) especificados na planilha comercial desta proposta (${formatReais(totalReais)}).`
            : cleaned,
        provider: "local",
        model: "Análise inteligente embutida Cipriano (sem chave API)",
      });
    }

    // Mode: "reanalyze" — Gemini (exclusivo, sem OpenAI) com fallback para a IA local embutida sem chave
    const sections: ProposalSection[] = Array.isArray(body.sections) ? body.sections : [];

    const ai = await runAiJsonPrompt(
      `Você é engenheiro comercial da Cipriano Tech & Security.
Analise TODOS os equipamentos, modelos, quantidades, segmentos e serviços listados na proposta atual e reescreva os blocos textuais "objeto", "objetivo", "escopo", "layout" e "equipamentos" para refletirem EXATAMENTE os equipamentos presentes na proposta.
Regras obrigatórias:
1. NÃO altere valores nem crie ou remova itens.
2. NÃO invente equipamentos, câmeras ou quantidades que não constam na lista fornecida.
3. Use "• " para bullets nos blocos de escopo, layout e equipamentos.
Retorne JSON estrito: {"objeto":"...","objetivo":"...","escopo":"...","layout":"...","equipamentos":"..."}`,
      `Cliente: ${clientName}\nLocal: ${site}\nInvestimento total atual: ${formatReais(totalReais)}\n\nLista exata de equipamentos e serviços da proposta:\n${itemsSummary}`
    );

    let updates: Record<string, string> | null = null;
    if (ai) {
      try {
        updates = JSON.parse(ai.text);
      } catch {
        updates = null;
      }
    }

    if (!updates) {
      updates = buildKeylessReanalysis(clientName, site, items);
    }

    const updatedSections = sections.map((sec) => {
      if (updates && typeof updates[sec.id] === "string" && updates[sec.id].trim()) {
        return { ...sec, body: updates[sec.id].trim() };
      }
      return sec;
    });

    return NextResponse.json({
      sections: updatedSections,
      provider: ai?.provider ?? "local",
      model: ai?.model ?? "Análise inteligente embutida Cipriano (sem chave API)",
    });
  } catch (error) {
    console.error("POST /api/ai/rewrite-section error:", error);
    return NextResponse.json({ error: "Erro ao reanalisar documento." }, { status: 500 });
  }
}
