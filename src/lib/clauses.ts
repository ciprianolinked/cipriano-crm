import type { MatrixRow, ProposalSection } from "@/db/schema";

export interface ClauseTemplate {
  id: string;
  category: "tecnica" | "normativa" | "comercial" | "juridica";
  title: string;
  body: string;
}

export interface ProposalBriefingParams {
  clientName: string;
  site: string;
  crea?: string;
  cnpj?: string;
  director?: string;
  email?: string;
  validityDays?: number;
  entryPct?: number;
  installments?: number;
  deliveryTime?: string;
  warranty?: string;
  artIncluded?: boolean;
  cameras?: number;
  doors?: number;
  perimeterMeters?: number;
  segment?: string;
  addons?: {
    alarm?: boolean;
    intercom?: boolean;
    networkRack?: boolean;
    maintenance?: boolean;
  };
  includeComodato?: boolean;
  priority?: string;
  notes?: string;
  preventivesPerMonth?: number;
  correctivesPerMonth?: number;
  slaHours?: number;
  inventory?: string;
}

export const DEFAULT_MATRIX_ROWS: MatrixRow[] = [
  {
    label: "Projeto executivo e detalhamento técnico",
    cipriano: "Responsável",
    client: "Aprovação em até 3 dias úteis",
  },
  {
    label: "ART CREA-SP e laudo de aterramento",
    cipriano: "Responsável",
    client: "Guarda dos documentos",
  },
  {
    label: "Equipamentos, licenças e configuração",
    cipriano: "Responsável",
    client: "—",
  },
  {
    label: "Infraestrutura de rede e cabeamento previsto",
    cipriano: "Responsável",
    client: "—",
  },
  {
    label: "Ponto de energia 127/220 V e quadro elétrico",
    cipriano: "Solicita especificação",
    client: "Executa e disponibiliza",
  },
  {
    label: "Obra civil, alvenaria, pintura e infraestrutura extra",
    cipriano: "—",
    client: "Responsável",
  },
  {
    label: "Liberação de acesso, janelas e acompanhante",
    cipriano: "Agenda",
    client: "Disponibiliza",
  },
  {
    label: "Aterramento dedicado (quando não contratado)",
    cipriano: "Especifica",
    client: "Executa",
  },
  {
    label: "Treinamento da equipe operacional",
    cipriano: "Executa",
    client: "Disponibiliza operadores",
  },
  {
    label: "Operação diária, senhas e guarda de imagens",
    cipriano: "Suporte",
    client: "Responsável",
  },
  {
    label: "Manutenção preventiva após a garantia",
    cipriano: "Ofertada em contrato",
    client: "Contrata",
  },
  {
    label: "Tratamento de dados e LGPD",
    cipriano: "Adequação técnica",
    client: "Base legal e política de uso",
  },
];

export const READY_BLOCK_LIBRARY: ClauseTemplate[] = [
  {
    id: "sla",
    category: "comercial",
    title: "SLA e Níveis de Serviço",
    body: "• Atendimento remoto prioritário em até 4 h úteis e deslocamento presencial em até 24 h úteis na Grande São Paulo e Vale do Paraíba.\n• Canal técnico dedicado em horário comercial (segunda a sexta-feira, 8h–18h) com abertura e rastreamento por Ordem de Serviço.\n• Chamados críticos de indisponibilidade total contam com escalonamento imediato ao Diretor Técnico.",
  },
  {
    id: "treinamento",
    category: "tecnica",
    title: "Treinamento",
    body: "• Treinamento operacional presencial de até 4 horas para síndico, zeladoria, portaria ou equipe de monitoramento.\n• Conteúdo: visualização ao vivo, busca rápida por evento/data, exportação segura de evidências, cadastro de usuários e boas práticas de operação.\n• Entrega do manual simplificado do operador e lista de presença assinada.",
  },
  {
    id: "lgpd",
    category: "juridica",
    title: "LGPD e Tratamento de Imagens",
    body: "• O tratamento de imagens de CFTV e biometria/credenciais de controle de acesso observa integralmente a Lei nº 13.709/2018 (LGPD).\n• O cliente atua como controlador dos dados e define a base legal, prazos de retenção e política de acesso às gravações.\n• A Cipriano Tech & Security atua como operadora técnica, alterando todas as senhas padrão no comissionamento e mantendo sigilo absoluto.",
  },
  {
    id: "expansao",
    category: "tecnica",
    title: "Plano de Expansão",
    body: "• A arquitetura IP especificada contempla folga técnica em switches PoE, canais de gravação NVR e organização de rack para futuras ampliações.\n• Novos pontos de câmera, controle de acesso ou automação podem ser integrados sem substituição da infraestrutura central.",
  },
  {
    id: "topologia",
    category: "tecnica",
    title: "Anexo — Topologia Proposta",
    body: "• Camada de campo: câmeras IP PoE e controladores de acesso conectados via cabeamento estruturado dedicado.\n• Camada de distribuição: switches PoE gerenciáveis com VLAN dedicada de segurança e proteção contra surtos.\n• Camada central: rack organizado com NVR, HD 24x7, nobreak senoidal/interativo e acesso remoto criptografado.",
  },
];

export const CLAUSE_LIBRARY = READY_BLOCK_LIBRARY;

export function buildComplete20Blocks(params: ProposalBriefingParams): ProposalSection[] {
  const {
    clientName,
    site,
    crea = "CREA-SP 5071138295-SP",
    cnpj = "69.978.603/0001-69",
    email = "gabriel.ciprianotech@gmail.com",
    validityDays = 15,
    entryPct = 40,
    installments = 12,
    deliveryTime = "15 dias úteis após aceite e liberação da obra",
    warranty = "12 meses equipamentos · 03 meses mão de obra",
    artIncluded = true,
    cameras = 0,
    doors = 0,
    perimeterMeters = 0,
    segment = "condomínio residencial",
    addons = { networkRack: true },
    includeComodato = false,
    priority = "Reduzir risco / invasão",
    notes = "",
  } = params;

  const balancePct = Math.max(0, 100 - entryPct);
  const scopeParts: string[] = [];
  if (cameras > 0) scopeParts.push(`${cameras} câmeras IP`);
  if (doors > 0) scopeParts.push(`${doors} ponto(s) de controle de acesso`);
  if (perimeterMeters > 0) scopeParts.push(`${perimeterMeters} m de proteção perimetral`);
  if (addons.alarm) scopeParts.push("sistema de alarme de intrusão");
  if (addons.intercom) scopeParts.push("interfonia IP");
  if (addons.networkRack !== false) scopeParts.push("infraestrutura de rede e energia protegida");

  const hasTechnicalScope =
    cameras > 0 ||
    doors > 0 ||
    perimeterMeters > 0 ||
    Boolean(addons.alarm) ||
    Boolean(addons.intercom) ||
    Boolean(addons.networkRack);

  const scopeSummary =
    scopeParts.length > 0
      ? scopeParts.join(", ")
      : "soluções de segurança eletrônica conforme equipamentos e serviços discriminados na planilha comercial";

  const scopeBullets = hasTechnicalScope
    ? [
        cameras > 0
          ? `• CFTV IP: ${cameras} câmera(s) IP PoE com gravação em NVR e acesso remoto seguro.`
          : null,
        doors > 0
          ? `• Controle de acesso: ${doors} porta(s)/ponto(s) com leitor IP, integração de fechadura, botoeira e gestão de usuários.`
          : null,
        perimeterMeters > 0
          ? `• Proteção perimetral: cobertura de ${perimeterMeters} metros com sinalização e aterramento dedicados.`
          : null,
        addons.alarm ? "• Alarme de intrusão: central monitorada, sensores estratégicos e sirene de dissuasão." : null,
        addons.intercom ? "• Interfonia IP: comunicação integrada entre portaria, administração e unidades." : null,
        addons.networkRack
          ? "• Rede dedicada e energia: cabeamento estruturado homologado, identificação de pontos e proteção elétrica."
          : null,
        "• Comissionamento com testes funcionais registrados em termo de entrega técnica assinado.",
        artIncluded
          ? `• Projeto executivo, ART ${crea} e documentação as-built entregues ao final da obra.`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : [
        "• Escopo composto exatamente pelos equipamentos, materiais e serviços incluídos na tabela comercial desta proposta.",
        "• Após adicionar os itens na proposta, utilize “Reanalisar com valores atuais” para atualizar este escopo automaticamente.",
        "• Comissionamento, testes funcionais e entrega técnica documentada.",
      ].join("\n");

  const priorityNote =
    priority === "Prazo curto"
      ? "O foco é agilidade de mobilização com cronograma enxuto e entregas parciais monitoradas."
      : priority === "Orçamento apertado"
        ? "O foco é máxima relação custo-benefício técnica, priorizando pontos críticos sem comprometer a confiabilidade."
        : priority === "Exigência técnica / norma"
          ? "O foco é conformidade integral com normas ABNT, documentação executiva, ART e rastreabilidade."
          : "O foco é redução de risco: perímetro protegido, analítico de vídeo e tempo de resposta curto.";

  const sections: ProposalSection[] = [
    {
      id: "objeto",
      title: "Objeto",
      kind: "text",
      enabled: true,
      body: `Fornecimento, instalação, configuração e comissionamento de sistema de segurança eletrônica IP para ${clientName}, contemplando ${scopeSummary}, treinamento operacional da equipe e documentação técnica as-built ao final da obra.${site ? `\n\nLocal de instalação: ${site}.` : ""} Segmento: ${segment}.${notes ? `\n\nObservações do briefing: ${notes}` : ""}`,
    },
    {
      id: "empresa",
      title: "Sobre a Cipriano Tech & Security",
      kind: "text",
      enabled: true,
      body: `Cipriano Tech & Security projeta, instala e mantém sistemas de segurança eletrônica IP desde 2014. São 480 instalações entregues, 1.240 câmeras em campo e atendimento técnico próprio.\n\nA empresa atua com engenharia e equipe técnica próprias, documentação completa — do projeto executivo ao as-built — e atendimento a condomínios, indústrias, varejo, clínicas e residências de alto padrão. Registro técnico: ${crea} · CNPJ ${cnpj}.\n\nTrabalhamos com números antes de adjetivos: cada equipamento é especificado, não vendido como “alta qualidade”.`,
    },
    {
      id: "objetivo",
      title: "Objetivo",
      kind: "text",
      enabled: true,
      body: `Reduzir pontos cegos e dar previsibilidade à operação de segurança de ${clientName}, permitindo identificar e reagir a um evento em menos de 8 segundos, manter registro de imagens confiável e controlar quem entra — e quando entra — em cada acesso.\n\nO sistema deve ser entregue com alerta imediato ao responsável técnico do cliente.\n\n${priorityNote}`,
    },
    {
      id: "escopo",
      title: "Escopo dos Serviços",
      kind: "text",
      enabled: true,
      body: scopeBullets,
    },
    {
      id: "metodologia",
      title: "Metodologia e Etapas de Execução",
      kind: "text",
      enabled: true,
      body: "• Etapa 1 — Diagnóstico e briefing: visita técnica, levantamento de pontos, validação de infraestrutura e definição de zonas de segurança (1 a 2 dias úteis).\n• Etapa 2 — Projeto executivo: planta de pontos, topologia, quadro de endereçamento IP, lista de materiais e cronograma. Aprovado por escrito pelo cliente antes da compra.\n• Etapa 3 — Infraestrutura: lançamento de cabos, fixes, racks, aterramento e proteção elétrica, com identificação de todos os pontos.\n• Etapa 4 — Instalação e configuração: montagem, endereçamento, gravação, regras de acesso, analítico e integrações.\n• Etapa 5 — Comissionamento e entrega: testes documentados, treinamento de 4 h, entrega do as-built e do termo de aceite.",
    },
    {
      id: "layout",
      title: "Layout",
      kind: "text",
      enabled: true,
      body: hasTechnicalScope
        ? `A distribuição dos pontos em ${site || clientName} segue o levantamento técnico e os itens especificados na planilha comercial.\n• CFTV: ${cameras > 0 ? `${cameras} ponto(s) de câmera validado(s) em campo.` : "conforme equipamentos discriminados na tabela."}\n• Controle de Acesso: ${doors > 0 ? `${doors} ponto(s) integrados à portaria/controle central.` : "não contemplado nesta configuração."}\n• Perímetro: ${perimeterMeters > 0 ? `${perimeterMeters} metros protegidos com setores independentes.` : "não contemplado nesta configuração."}\n• O layout detalhado e o posicionamento definitivo são validados antes da execução. Alterações após aprovação são tratadas como adicional.`
        : `O layout de instalação e a distribuição dos equipamentos em ${site || clientName} serão definidos conforme os itens incluídos na planilha comercial desta proposta e validados em campo antes da execução.`,
    },
    {
      id: "equipamentos",
      title: "Lista de Equipamentos e Serviços",
      kind: "items",
      enabled: true,
      body: "• Equipamentos novos, de primeira linha, com nota fiscal, datasheet e garantia do fabricante.\n• Especificações completas na tabela de itens desta proposta; qualquer substituição exige aprovação por escrito e mantém ou melhora o desempenho.\n• Sujeito à disponibilidade de estoque na data do aceite — itens equivalentes só com autorização formal do cliente.",
    },
    {
      id: "normas",
      title: "Normas Aplicáveis",
      kind: "text",
      enabled: true,
      body: "• ABNT NBR 5410 — instalações elétricas de baixa tensão (circuitos, DR, DPS e proteções).\n• ABNT NBR 14565 — cabeamento estruturado para redes de dados.\n• ABNT NBR IEC 60335-2-76 — segurança de cercas elétricas; sinalização e energização conforme norma.\n• ABNT NBR 5419 — proteção contra descargas atmosféricas, quando houver SPDA no local.\n• ABNT NBR 17240 — sistemas de detecção e alarme de incêndio, quando aplicável.\n• NR-10 (segurança em instalações elétricas) e NR-35 (trabalho em altura) para toda a equipe de campo.\n• Resolução ANATEL nº 715/2019 para cabeamento de telecomunicações, quando aplicável.\n• Lei nº 13.709/2018 (LGPD) para tratamento de imagens e dados de usuários do controle de acesso.",
    },
    {
      id: "aterramento",
      title: "Aterramento",
      kind: "text",
      enabled: true,
      body: "• Malha de terra dedicada ao sistema de segurança, com resistência máxima de 10 Ω, medida por terrômetro e registrada em laudo.\n• Condutores de proteção dimensionados conforme NBR 5410, com equipotencialização de rack, eletrocalhas, caixas e carcaças metálicas.\n• DPS classe II no quadro de alimentação dos equipamentos e DR de 30 mA nos circuitos de campo.\n• Nobreak nas cargas críticas (NVR, switch e controladores), com autonomia mínima de 30 min.\n• Integração com o SPDA existente quando houver, sem alteração da estrutura de captação.\nSe o aterramento não estiver contemplado nos itens desta proposta, será especificado pela Cipriano e executado pelo cliente por profissional habilitado, com medição e laudo antes da energização.",
    },
    {
      id: "consideracoes",
      title: "Considerações Gerais",
      kind: "text",
      enabled: true,
      body: "• Os preços incluem materiais, mão de obra, impostos e frete. Serviços em outras regiões têm valores orçados à parte.\n• O cliente deve garantir acesso ao local, áreas de trabalho livres, janelas de execução e um responsável técnico para aprovações.\n• Interrupções no fornecimento de energia, danos por terceiros, vandalismo e descargas atmosféricas não são de responsabilidade da Cipriano.\n• Os prazos são contados em dias úteis e começam no aceite formal e na liberação de obra (e não na emissão desta proposta).\n• Alterações de escopo somente são executadas após orçamento complementar aprovado por escrito; nenhuma mudança é feita por acordo verbal.\n• Reajuste anual pelo IPCA para contratos de manutenção após 12 meses.\n• O tratamento de imagens e dados de acesso deve observar a política de uso do cliente e a LGPD; a Cipriano atua como operadora técnica.",
    },
    {
      id: "fora_escopo",
      title: "Fora do Escopo de Serviços",
      kind: "text",
      enabled: true,
      body: "• Obras civis, alvenaria, pintura, reparos de gesso e passagem de infraestrutura em áreas não previstas.\n• Reforma ou ampliação de quadros elétricos, pontos de energia 127/220 V e instalação de SPDA.\n• Cabeamento corporativo, link de internet, firewall e rede lógica fora do escopo descrito.\n• Licenças, taxas públicas, aprovações de condomínio, bombeiros e concessionárias.\n• Hospedagem em nuvem, licenças de software de terceiros e integrações com sistemas não listados.\n• Migração de sistema legado, remoção de equipamentos antigos e descarte de materiais.\n• Mobiliário, suportes especiais e estruturas metálicas não especificadas.\n• Operação diária, gestão de imagens e guarda de senhas — responsabilidade do cliente.\n• Projetos de detecção de incêndio e automação predial não citados nesta proposta.",
    },
    {
      id: "matriz",
      title: "Matriz de Responsabilidade",
      kind: "table",
      enabled: true,
      body: "• A matriz abaixo define quem executa cada frente do projeto. Dúvidas de interface são resolvidas em reunião registrada em ata antes da mobilização.",
      rows: DEFAULT_MATRIX_ROWS.map((r) => ({ ...r })),
    },
    {
      id: "art",
      title: "ART e Projeto — Documentos",
      kind: "text",
      enabled: artIncluded,
      body: `• ART (Anotação de Responsabilidade Técnica) emitida no CREA-SP sob ${crea}, com profissional habilitado responsável pela execução.\n• Projeto executivo com planta de pontos, topologia de rede, detalhamento de rack, esquema de aterramento e quadro de endereçamento IP.\n• Memorial descritivo e lista de materiais conforme executado.\n• Documentação as-built, datasheets dos equipamentos e laudo de aterramento.\n• Termo de comissionamento com testes de gravação, acesso, detecção e continuidade.\n• Manual do operador e registro de treinamento assinado pela equipe do cliente.\nA documentação é entregue em PDF, organizada por disciplina, e também fica disponível no painel Cipriano do cliente.`,
    },
    {
      id: "valor",
      title: "Valor",
      kind: "totals",
      locked: true,
      enabled: true,
      body: `O investimento total desta proposta é apresentado abaixo, com desconto comercial já aplicado. Valores em reais (BRL), com impostos inclusos, válidos pela data de emissão.\n\nO resumo de itens, quantidades e preços unitários está detalhado no bloco de produtos e serviços. O parcelamento sugerido é de ${installments}× no cartão corporativo ou conforme condição de pagamento acordada.`,
    },
    {
      id: "condicoes",
      title: "Condições Comerciais",
      kind: "terms",
      enabled: true,
      body: `• Pagamento: ${entryPct}% de entrada na assinatura · ${balancePct}% na entrega técnica (ou ${installments}× no cartão corporativo).\n• Prazo de execução: ${deliveryTime}.\n• Garantia: ${warranty}.\n• Validade da proposta: ${validityDays} dias corridos a partir da emissão.\n• Horas técnicas adicionais: R$ 140,00/hora por profissional, com aprovação prévia por e-mail.\n• Frete incluso na região de atendimento; demais regiões sob consulta.\n• Emissão de nota fiscal eletrônica contra o CNPJ do cliente, com impostos inclusos.`,
    },
    {
      id: "prazo",
      title: "Prazo de Entrega",
      kind: "text",
      enabled: true,
      body: `• O prazo de referência é de ${deliveryTime}, contado do aceite formal e da liberação de obra.\n• Mobilização em até 3 dias úteis após a entrada e a aprovação do projeto executivo.\n• Cronograma típico: semana 1 infraestrutura · semana 2 instalação e configuração · semana 3 comissionamento, treinamento e entrega.\n• Atrasos por falta de energia, acesso, obra civil ou aprovação do cliente deslocam o cronograma na mesma proporção, com registro por e-mail.\n• A manutenção inicia após o termo de comissionamento.`,
    },
    {
      id: "garantia",
      title: "Garantia",
      kind: "text",
      enabled: true,
      body: `• ${warranty}.\n• Cobertura de equipamentos conforme fabricante, com intermediação da Cipriano no acionamento da garantia.\n• Garantia de mão de obra cobre instalação, configuração, passagem de cabos, fixes e comissionamento.\n• Não cobertos: vandalismo, furto, descargas atmosféricas, intervenção de terceiros, sobrecarga elétrica e falta de manutenção preventiva contratada.\n• Atendimento remoto em até 4 h úteis e visita técnica em até 24 h úteis.\n• Peças fora de garantia são orçadas previamente e só substituídas após aprovação.`,
    },
    {
      id: "validade",
      title: "Validade da Proposta",
      kind: "text",
      enabled: true,
      body: `Esta proposta é válida por ${validityDays} dias corridos a partir da data de emissão.\n\nApós esse prazo, valores e disponibilidade de equipamentos podem ser reajustados. O aceite dentro da validade garante o preço e a condição de pagamento aqui descritos.`,
    },
    {
      id: "confidencialidade",
      title: "Confidencialidade",
      kind: "text",
      enabled: true,
      body: "• As informações técnicas, comerciais e financeiras desta proposta são confidenciais e destinadas exclusivamente à avaliação do cliente.\n• É vedada a reprodução, distribuição ou uso por terceiros sem autorização por escrito da Cipriano Tech & Security.\n• Plantas, topologias, configurações, senhas e documentação as-built são de uso restrito do cliente e da Cipriano.\n• Imagens e dados de acesso devem ser tratados conforme a LGPD (Lei 13.709/2018), com base legal definida pelo cliente.\n• O sigilo permanece por 5 anos após o encerramento do contrato, salvo obrigação legal ou judicial.",
    },
    {
      id: "aceite",
      title: "Aceite",
      kind: "text",
      enabled: true,
      body: `Para formalizar o aceite, assine o campo abaixo, devolva este documento em PDF para ${email} ou responda o e-mail de envio com a expressão “de acordo”.\n\nO pedido será vinculado ao número desta proposta e à data de assinatura. A execução inicia somente após o aceite formal e a liberação de obra.`,
    },
  ];

  if (includeComodato) {
    sections.splice(14, 0, {
      id: "comodato",
      title: "Opção Alternativa — Comodato",
      kind: "text",
      enabled: true,
      body: "• Caso o cliente opte pela modalidade comodato, os equipamentos são cedidos em regime de locação/mensalidade fixa com manutenção preventiva e corretiva inclusa durante a vigência contratual (36 meses).\n• Os ativos permanecem de propriedade da Cipriano Tech & Security, com substituição garantida em caso de falha técnica natural.\n• Valores de taxa de implantação e mensalidade de comodato podem ser ajustados conforme prazo escolhido.",
    });
  }

  return sections;
}

export function buildSimple7Blocks(params: ProposalBriefingParams): ProposalSection[] {
  const {
    clientName,
    site,
    email = "gabriel.ciprianotech@gmail.com",
    validityDays = 15,
    entryPct = 50,
    installments = 3,
    deliveryTime = "Conforme agendamento técnico",
    warranty = "12 meses equipamentos · 03 meses mão de obra",
    notes = "",
  } = params;

  const balancePct = Math.max(0, 100 - entryPct);

  return [
    {
      id: "objeto",
      title: "Objeto",
      kind: "text",
      enabled: true,
      body: `Atendimento técnico e execução de serviços de segurança eletrônica para ${clientName}${site ? `, no local ${site}` : ""}.${notes ? `\n\n${notes}` : ""}`,
    },
    {
      id: "escopo",
      title: "Escopo resumido",
      kind: "text",
      enabled: true,
      body: "• Execução conforme itens discriminados na tabela comercial desta proposta.\n• Configuração técnica, testes funcionais, validação de acesso local/remoto e entrega assistida.",
    },
    {
      id: "equipamentos",
      title: "Lista de Equipamentos e Serviços",
      kind: "items",
      enabled: true,
      body: "• Itens e serviços contemplados nesta proposta objetiva.",
    },
    {
      id: "valor",
      title: "Valor",
      kind: "totals",
      locked: true,
      enabled: true,
      body: "Investimento total expresso em reais (BRL), com impostos inclusos.",
    },
    {
      id: "condicoes",
      title: "Condições Comerciais",
      kind: "terms",
      enabled: true,
      body: `• Pagamento: ${entryPct}% na assinatura · ${balancePct}% na entrega técnica (ou ${installments}× no cartão corporativo).\n• Prazo de execução: ${deliveryTime}.\n• Garantia: ${warranty}.\n• Validade: ${validityDays} dias corridos.`,
    },
    {
      id: "validade",
      title: "Validade",
      kind: "text",
      enabled: true,
      body: `Esta proposta é válida por ${validityDays} dias corridos a partir da emissão.`,
    },
    {
      id: "aceite",
      title: "Aceite",
      kind: "text",
      enabled: true,
      body: `Para formalizar o aceite, assine abaixo ou responda o envio para ${email} com “de acordo”.`,
    },
  ];
}

export function buildProductsOnlyBlocks(params: ProposalBriefingParams): ProposalSection[] {
  const {
    clientName,
    site,
    validityDays = 15,
    entryPct = 50,
    installments = 3,
    deliveryTime = "5 a 10 dias úteis após aprovação",
    warranty = "12 meses fabricante",
  } = params;

  const balancePct = Math.max(0, 100 - entryPct);

  return [
    {
      id: "objeto",
      title: "Objeto do orçamento",
      kind: "text",
      enabled: true,
      body: `Fornecimento de equipamentos, materiais e/ou serviços avulsos para ${clientName}${site ? `, em ${site}` : ""}.`,
    },
    {
      id: "equipamentos",
      title: "Planilha de Produtos e Serviços",
      kind: "items",
      enabled: true,
      body: "• Equipamentos novos com nota fiscal eletrônica e garantia oficial.",
    },
    {
      id: "valor",
      title: "Valor",
      kind: "totals",
      locked: true,
      enabled: true,
      body: "Valores expressos em reais (BRL), válidos durante o prazo indicado.",
    },
    {
      id: "condicoes",
      title: "Condições Comerciais",
      kind: "terms",
      enabled: true,
      body: `• Pagamento: ${entryPct}% na aprovação · ${balancePct}% na entrega (ou ${installments}× no cartão).\n• Prazo: ${deliveryTime}.\n• Garantia: ${warranty}.\n• Validade: ${validityDays} dias corridos.`,
    },
  ];
}

export function buildMaintenanceBlocks(params: ProposalBriefingParams): ProposalSection[] {
  const {
    clientName,
    site,
    crea = "CREA-SP 5071138295-SP",
    cnpj = "69.978.603/0001-69",
    director = "Gabriel Cipriano",
    email = "gabriel.ciprianotech@gmail.com",
    validityDays = 20,
    preventivesPerMonth = 1,
    correctivesPerMonth = 1,
    slaHours = 72,
    inventory = "Sistemas de CFTV IP, gravadores NVR, controle de acesso, infraestrutura de rede dedicada, racks e quadros de comando existentes.",
  } = params;

  return [
    {
      id: "objeto",
      title: "Objeto",
      kind: "text",
      enabled: true,
      body: `Prestação de manutenção mensal preventiva e corretiva para ${clientName}${site ? `, no local ${site}` : ""}. Esta proposta contempla serviços recorrentes sobre os sistemas existentes descritos abaixo; não constitui fornecimento ou instalação de um novo sistema.`,
    },
    {
      id: "empresa",
      title: "Cipriano Tech & Security",
      kind: "text",
      enabled: true,
      body: `Cipriano Tech & Security atua em tecnologia e segurança eletrônica, com serviços de manutenção e suporte conforme o escopo contratado. Responsável técnico: ${director}. ${crea} · CNPJ ${cnpj}.`,
    },
    {
      id: "inventario",
      title: "Sistemas e equipamentos cobertos",
      kind: "text",
      enabled: true,
      body: inventory,
    },
    {
      id: "escopo",
      title: "Escopo da manutenção",
      kind: "text",
      enabled: true,
      body: `PREVENTIVA\n• ${preventivesPerMonth} visita(s) preventiva(s) programada(s) por mês: inspeção visual, limpeza técnica de componentes acessíveis, verificação de conexões, alimentação e gravação, teste funcional dos sistemas cobertos e registro das recomendações.\n\nCORRETIVA\n• Até ${correctivesPerMonth} visita(s) corretiva(s) por mês, mediante abertura de chamado com resposta em até ${slaHours} h úteis. Diagnóstico de falhas, ajustes de configuração e restabelecimento operacional.\n• Visitas excedentes, reposição de peças e novos serviços dependem de orçamento e aprovação prévios.`,
    },
    {
      id: "equipamentos",
      title: "Plano de Manutenção e Investimento",
      kind: "items",
      enabled: true,
      body: "• Cobrança mensal recorrente com emissão de nota fiscal eletrônica e relatório técnico de atendimentos.",
    },
    {
      id: "sla",
      title: "Níveis de atendimento (SLA)",
      kind: "text",
      enabled: true,
      body: `• Atendimento em horário comercial: segunda a sexta-feira das 08h às 18h.\n• Triagem remota prioritária e atendimento presencial em até ${slaHours} horas úteis após abertura formal de chamado.`,
    },
    {
      id: "exclusoes",
      title: "Fora do escopo mensal",
      kind: "text",
      enabled: true,
      body: "• Fornecimento de peças de reposição, novos equipamentos ou ampliações.\n• Danos causados por descargas atmosféricas, surtos elétricos, vandalismo, obras civis ou intervenção de terceiros.",
    },
    {
      id: "valor",
      title: "Valor",
      kind: "totals",
      locked: true,
      enabled: true,
      body: "Valor anual de referência (12 mensalidades). Faturamento mensal conforme contrato de manutenção.",
    },
    {
      id: "condicoes",
      title: "Condições Comerciais",
      kind: "terms",
      enabled: true,
      body: `• Cobrança: mensal via boleto bancário ou PIX corporativo com vencimento acordado.\n• Vigência inicial: 12 meses, renovável automaticamente.\n• Reajuste anual: variação acumulada do IPCA (IBGE) ou menor índice oficial acordado.\n• Validade desta proposta: ${validityDays} dias corridos.`,
    },
    {
      id: "lgpd",
      title: "Confidencialidade e LGPD",
      kind: "text",
      enabled: true,
      body: "• Em conformidade com a Lei 13.709/2018 (LGPD), imagens, credenciais e logs permanecem sob titularidade exclusiva do cliente, atuando a Cipriano Tech & Security sob sigilo técnico.",
    },
    {
      id: "aceite",
      title: "Aceite",
      kind: "text",
      enabled: true,
      body: `Para formalizar o plano de manutenção, assine abaixo ou responda para ${email} com “de acordo”.`,
    },
  ];
}

export function buildFull19Blocks(
  clientName: string,
  site: string,
  crea = "CREA-SP 5071138295-SP",
  cnpj = "69.978.603/0001-69",
  director = "Gabriel Cipriano"
): ProposalSection[] {
  return buildComplete20Blocks({ clientName, site, crea, cnpj, director });
}
