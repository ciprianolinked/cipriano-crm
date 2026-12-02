import type { ProposalSection } from "@/db/schema";

export interface ClauseTemplate {
  id: string;
  category: "tecnica" | "normativa" | "comercial" | "juridica";
  title: string;
  body: string;
}

export const CLAUSE_LIBRARY: ClauseTemplate[] = [
  {
    id: "abnt-normas",
    category: "normativa",
    title: "Normas técnicas ABNT e segurança do trabalho",
    body: "Execução conduzida em conformidade com as normas ABNT NBR 5410 (Instalações elétricas de baixa tensão), NBR 14565 (Cabeamento estruturado para edifícios comerciais e data centers), NBR 5419 (Proteção contra descargas atmosféricas — SPDA) e diretrizes de segurança NR-10 (instalações elétricas) e NR-35 (trabalho em altura).",
  },
  {
    id: "aterramento-dps",
    category: "tecnica",
    title: "Aterramento funcional e proteção contra surtos (DPS)",
    body: "Para preservar a vida útil e a garantia dos equipamentos IP ativos (switches PoE, gravadores NVR, controladores faciais e câmeras), recomenda-se alimentação elétrica dedicada com aterramento funcional conforme NBR 5410 e dispositivos de proteção contra surtos (DPS) Classe II/III nos quadros de alimentação e rack principal.",
  },
  {
    id: "energia-nobreak",
    category: "tecnica",
    title: "Autonomia elétrica e nobreak",
    body: "Os equipamentos centrais (NVR, switches PoE principais e controladoras de acesso) devem operar sob alimentação estabilizada por nobreak senoidal/interativo dimensionado para autonomia mínima durante oscilações ou quedas breves da concessionária.",
  },
  {
    id: "rede-cyber",
    category: "tecnica",
    title: "Arquitetura de rede IP e segurança cibernética",
    body: "A topologia de rede adota segmentação lógica (VLAN dedicada quando aplicável), endereçamento IP fixo documentado, desativação de portas desnecessárias, atualização de firmware estável e alteração obrigatória das credenciais de fábrica no comissionamento.",
  },
  {
    id: "sla-atendimento",
    category: "comercial",
    title: "Acordo de nível de serviço (SLA)",
    body: "Atendimento em horário comercial (segunda a sexta-feira, das 08h às 18h). Chamados críticos de indisponibilidade total contam com triagem remota prioritária em até 4 horas úteis e atendimento presencial em até 48h a 72h úteis conforme contrato vigente.",
  },
  {
    id: "art-crea",
    category: "normativa",
    title: "Responsabilidade técnica e ART (CREA-SP)",
    body: "A emissão de Anotação de Responsabilidade Técnica (ART) junto ao CREA-SP pelo Diretor Técnico Gabriel Cipriano (CREA-SP 5071138295-SP) está disponível mediante contratação expressa nesta proposta, acompanhada de relatório de entrega técnica.",
  },
  {
    id: "matriz-responsabilidades",
    category: "comercial",
    title: "Matriz de responsabilidades",
    body: "CONTRATADA (Cipriano Tech & Security): fornecimento dos itens contratados, instalação especializada, conectorização, configuração lógica, testes funcionais e treinamento operacional.\nCONTRATANTE: liberação de acessos físicos e horários de obra, ponto de energia estabilizada, link de internet com saída para acesso remoto e infraestrutura civil/tubulação seca desobstruída (quando não contratada à parte).",
  },
  {
    id: "comissionamento",
    category: "tecnica",
    title: "Comissionamento, testes e entrega técnica",
    body: "Ao término da implantação, realiza-se validação completa de ângulos de captura, gravação contínua e por evento, retenção estimada em disco, acesso mobile/desktop, etiquetagem básica de cabos no rack e emissão do Termo de Entrega Técnica.",
  },
  {
    id: "lgpd-sigilo",
    category: "juridica",
    title: "Confidencialidade e conformidade LGPD",
    body: "Em observância à Lei nº 13.709/2018 (LGPD), todas as imagens, biometrias faciais, logs de acesso e credenciais permanecem sob titularidade exclusiva da contratante. A Cipriano Tech & Security mantém sigilo absoluto sobre topologias, plantas e acessos técnicos.",
  },
  {
    id: "garantia-exclusoes",
    category: "juridica",
    title: "Garantia técnica e exclusões",
    body: "Equipamentos possuem garantia oficial de 12 (doze) meses contra defeitos de fabricação (conforme fabricante) e serviços de instalação possuem garantia de 03 (três) meses. Excluem-se danos causados por descargas atmosféricas, surtos elétricos, infiltração de água fora do grau IP, vandalismo ou intervenção de terceiros não autorizados.",
  },
];

export function buildFull19Blocks(
  clientName: string,
  site: string,
  crea = "CREA-SP 5071138295-SP",
  cnpj = "69.978.603/0001-69",
  director = "Gabriel Cipriano"
): ProposalSection[] {
  return [
    {
      id: "objeto",
      title: "Objeto da proposta",
      kind: "text",
      body: `Fornecimento, instalação técnica, configuração lógica e comissionamento de solução de segurança eletrônica IP para ${clientName}${site ? `, no local ${site}` : ""}.`,
      enabled: true,
    },
    {
      id: "empresa",
      title: "Cipriano Tech & Security",
      kind: "text",
      body: `A Cipriano Tech & Security atua em engenharia aplicada à segurança eletrônica IP, CFTV de alta definição, controle de acesso biométrico/facial e redes estruturadas. Responsável Técnico: ${director} (${crea}) · CNPJ ${cnpj}.`,
      enabled: true,
    },
    {
      id: "contexto",
      title: "Contexto operacional e objetivos",
      kind: "text",
      body: "Modernização e elevação da confiabilidade operacional dos sistemas de monitoramento e controle de acesso, reduzindo pontos cegos, falhas de gravação e vulnerabilidades físicas ou lógicas.",
      enabled: true,
    },
    {
      id: "escopo",
      title: "Escopo técnico detalhado",
      kind: "text",
      body: "• Fornecimento dos equipamentos e materiais especificados na planilha comercial;\n• Fixação física, alinhamento óptico e proteção mecânica dos pontos;\n• Passagem, identificação e conectorização de cabeamento dedicado;\n• Configuração de gravadores NVR, switches PoE, acessos remotos e permissões;\n• Testes de comissionamento e entrega técnica documentada.",
      enabled: true,
    },
    {
      id: "layout",
      title: "Arquitetura e posicionamento",
      kind: "text",
      body: "O posicionamento final dos pontos de câmeras, leitores e rack técnico será validado em campo junto ao responsável do empreendimento antes da perfuração e fixação definitiva.",
      enabled: true,
    },
    {
      id: "infraestrutura",
      title: "Infraestrutura seca e cabeamento",
      kind: "text",
      body: "Cabeamento de dados em padrão homologado com encaminhamento protegido por eletrodutos, eletrocalhas ou canaletas dedicadas, mantendo afastamento mínimo da rede elétrica de potência.",
      enabled: true,
    },
    {
      id: "normas",
      title: "Normas técnicas aplicáveis",
      kind: "text",
      body: CLAUSE_LIBRARY[0].body,
      enabled: true,
    },
    {
      id: "aterramento",
      title: "Aterramento e proteção contra surtos (DPS)",
      kind: "text",
      body: CLAUSE_LIBRARY[1].body,
      enabled: true,
    },
    {
      id: "energia",
      title: "Alimentação elétrica e autonomia",
      kind: "text",
      body: CLAUSE_LIBRARY[2].body,
      enabled: true,
    },
    {
      id: "rede",
      title: "Rede IP e segurança cibernética",
      kind: "text",
      body: CLAUSE_LIBRARY[3].body,
      enabled: true,
    },
    {
      id: "matriz",
      title: "Matriz de responsabilidades",
      kind: "text",
      body: CLAUSE_LIBRARY[6].body,
      enabled: true,
    },
    {
      id: "cronograma",
      title: "Cronograma e janelas de execução",
      kind: "text",
      body: "Execução planejada em horário comercial (segunda a sexta-feira, das 08h às 18h), mediante agendamento prévio e liberação das áreas comuns/técnicas pela administração.",
      enabled: true,
    },
    {
      id: "comissionamento",
      title: "Comissionamento e testes funcionais",
      kind: "text",
      body: CLAUSE_LIBRARY[7].body,
      enabled: true,
    },
    {
      id: "treinamento",
      title: "Treinamento operacional",
      kind: "text",
      body: "Orientação prática presencial para operadores, portaria ou equipe administrativa sobre visualização ao vivo, busca de gravações, exportação de evidências e gestão básica de usuários.",
      enabled: true,
    },
    {
      id: "art",
      title: "Responsabilidade técnica (ART)",
      kind: "text",
      body: CLAUSE_LIBRARY[5].body,
      enabled: true,
    },
    {
      id: "garantia",
      title: "Garantia técnica e assistência",
      kind: "text",
      body: CLAUSE_LIBRARY[9].body,
      enabled: true,
    },
    {
      id: "sla",
      title: "Suporte pós-entrega e SLA",
      kind: "text",
      body: CLAUSE_LIBRARY[4].body,
      enabled: true,
    },
    {
      id: "exclusoes",
      title: "Exclusões comerciais",
      kind: "text",
      body: "Não estão inclusos salvo menção expressa na planilha: obras civis, alvenaria, pintura, recomposição de gesso/forro, locação de plataforma elevatória acima de 4m e adequações de quadro elétrico geral.",
      enabled: true,
    },
    {
      id: "lgpd",
      title: "Confidencialidade e LGPD",
      kind: "text",
      body: CLAUSE_LIBRARY[8].body,
      enabled: true,
    },
  ];
}
