import type { ProposalSection, HandoverCheckItem } from "@/db/schema";

export function formatBRL(cents: number | null | undefined): string {
  const value = (cents ?? 0) / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatReais(reais: number | null | undefined): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(reais ?? 0);
}

export function formatDateBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatShortDateTimeBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}, ${hh}:${mm}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export const PROPOSAL_STAGES = [
  {
    key: "novo",
    label: "Novo / qualificação",
    shortLabel: "Novo",
    hint: "Briefing recebido, proposta em elaboração",
    color: "text-signal",
    badge: "border-signal/35 bg-signal/10 text-signal",
    bar: "bg-signal",
  },
  {
    key: "enviada",
    label: "Proposta enviada",
    shortLabel: "Proposta",
    hint: "Aguardando retorno e follow-up D+2",
    color: "text-network",
    badge: "border-network/40 bg-network/15 text-[#7ab3ff]",
    bar: "bg-network",
  },
  {
    key: "negociacao",
    label: "Em negociação",
    shortLabel: "Negociação",
    hint: "Ajuste de escopo, condições ou aprovação",
    color: "text-amber",
    badge: "border-amber/40 bg-amber/15 text-amber",
    bar: "bg-amber",
  },
  {
    key: "ganho",
    label: "Ganho",
    shortLabel: "Ganho",
    hint: "Proposta aprovada pelo cliente",
    color: "text-armed",
    badge: "border-armed/40 bg-armed/15 text-armed",
    bar: "bg-armed",
  },
  {
    key: "perdido",
    label: "Perdido",
    shortLabel: "Perdido",
    hint: "Encerrada sem fechamento",
    color: "text-alarm",
    badge: "border-alarm/40 bg-alarm/15 text-alarm",
    bar: "bg-alarm",
  },
] as const;

export const PROPOSAL_TYPES = [
  {
    key: "simples",
    label: "Proposta simples",
    shortLabel: "simples",
    pages: "1–2 páginas · 5 blocos",
    desc: "Uma página objetiva: objeto, escopo resumido, investimento e condições. Para visitas rápidas e decisão imediata.",
  },
  {
    key: "completa",
    label: "Proposta completa",
    shortLabel: "completa",
    pages: "6–10 páginas · 19 blocos",
    desc: "Memorial técnico com 19 blocos: objeto, empresa, escopo, layout, normas, aterramento, matriz de responsabilidade, ART, garantia e confidencialidade.",
  },
  {
    key: "produtos_servicos",
    label: "Somente produtos / serviços",
    shortLabel: "produtos_servicos",
    pages: "1 página · tabela de itens",
    desc: "Orçamento enxuto de itens: quantidade, especificação, preço unitário e total. Ideal para reposição, avulsa ou venda de serviço.",
  },
] as const;

export const OS_STATUSES = [
  { key: "aberta", label: "Aberta", hint: "OS aberta aguardando agendamento", badge: "border-signal/35 bg-signal/10 text-signal" },
  { key: "agendada", label: "Agendada", hint: "Visita técnica agendada", badge: "border-network/40 bg-network/15 text-[#7ab3ff]" },
  { key: "execucao", label: "Em execução", hint: "Equipe técnica em campo", badge: "border-amber/40 bg-amber/15 text-amber" },
  { key: "aguardando_orcamento", label: "Aguardando orçamento", hint: "Peças ou serviços extras precisam de proposta", badge: "border-alarm/40 bg-alarm/15 text-alarm" },
  { key: "aguardando_aprovacao", label: "Aguardando aprovação", hint: "Orçamento vinculado enviado ao cliente", badge: "border-amber/40 bg-amber/15 text-amber" },
  { key: "concluida", label: "Concluída", hint: "Executada e conferida", badge: "border-armed/40 bg-armed/15 text-armed" },
  { key: "cancelada", label: "Cancelada", hint: "Cancelada sem execução", badge: "border-line bg-navy2/60 text-steel" },
] as const;

export const OS_KINDS = [
  { key: "corretiva", label: "Corretiva" },
  { key: "preventiva", label: "Preventiva" },
  { key: "instalacao", label: "Instalação" },
  { key: "vistoria", label: "Vistoria" },
  { key: "orcamento", label: "Orçamento" },
] as const;

export const OS_PRIORITIES = [
  { key: "baixa", label: "Baixa", badge: "border-line bg-navy2/60 text-steel" },
  { key: "normal", label: "Normal", badge: "border-signal/30 bg-signal/10 text-signal" },
  { key: "alta", label: "Alta", badge: "border-amber/40 bg-amber/15 text-amber" },
  { key: "urgente", label: "Urgente", badge: "border-alarm/50 bg-alarm/15 text-alarm" },
] as const;

export function getStageMeta(status: string) {
  return PROPOSAL_STAGES.find((s) => s.key === status) ?? PROPOSAL_STAGES[0];
}

export function getOsStatusMeta(status: string) {
  return OS_STATUSES.find((s) => s.key === status) ?? OS_STATUSES[0];
}

export function getOsKindLabel(kind: string) {
  return OS_KINDS.find((k) => k.key === kind)?.label ?? kind;
}

export function getOsPriorityMeta(priority: string) {
  return OS_PRIORITIES.find((p) => p.key === priority) ?? OS_PRIORITIES[1];
}

export function buildDefaultSections(
  type: string,
  clientName: string,
  site: string,
  isMaintenance: boolean,
  crea = "CREA-SP 5071138295-SP",
  cnpj = "69.978.603/0001-69",
  director = "Gabriel Cipriano"
): ProposalSection[] {
  if (type === "produtos_servicos") {
    return [
      {
        id: "objeto",
        title: "Objeto do orçamento",
        kind: "text",
        body: `Fornecimento de equipamentos e/ou serviços técnicos para ${clientName}${site ? `, no local ${site}` : ""}, conforme especificações e quantidades listadas abaixo.`,
        enabled: true,
      },
      {
        id: "condicoes",
        title: "Condições gerais de fornecimento",
        kind: "text",
        body: "Preços expressos em Reais (BRL), válidos durante o prazo indicado. Garantia oficial de fábrica para equipamentos e garantia legal de execução para mão de obra técnica.",
        enabled: true,
      },
    ];
  }

  if (type === "simples") {
    return [
      {
        id: "objeto",
        title: "Objeto",
        kind: "text",
        body: `Atendimento técnico e execução de serviços de segurança eletrônica para ${clientName}${site ? `, em ${site}` : ""}.`,
        enabled: true,
      },
      {
        id: "escopo",
        title: "Escopo resumido",
        kind: "text",
        body: "Execução conforme itens descritos na planilha comercial, incluindo configuração, testes funcionais, validação de operação remota/local e entrega técnica assistida.",
        enabled: true,
      },
      {
        id: "responsabilidades",
        title: "Responsabilidades e acesso",
        kind: "text",
        body: "Cabe à contratante garantir acesso liberado às áreas técnicas, energia elétrica estabilizada e link de internet operacional quando aplicável.",
        enabled: true,
      },
      {
        id: "garantia",
        title: "Garantia e suporte",
        kind: "text",
        body: "Garantia conforme condições comerciais desta proposta. Não cobre danos por surto elétrico, vandalismo, umidade fora de especificação ou intervenção de terceiros.",
        enabled: true,
      },
    ];
  }

  if (isMaintenance) {
    return [
      {
        id: "objeto",
        title: "Objeto",
        kind: "text",
        body: `Prestação de manutenção mensal preventiva e corretiva para ${clientName}${site ? `, no local ${site}` : ""}. Esta proposta contempla serviços recorrentes sobre os sistemas existentes descritos abaixo; não constitui fornecimento ou instalação de um novo sistema.`,
        enabled: true,
      },
      {
        id: "empresa",
        title: "Cipriano Tech & Security",
        kind: "text",
        body: `Cipriano Tech & Security atua em tecnologia e segurança eletrônica, com serviços de manutenção e suporte conforme o escopo contratado. Responsável técnico: ${director}. ${crea} · CNPJ ${cnpj}.`,
        enabled: true,
      },
      {
        id: "inventario",
        title: "Sistemas e equipamentos cobertos",
        kind: "text",
        body: "Sistemas de CFTV IP, gravadores NVR, controle de acesso, infraestrutura de rede dedicada, racks, quadros de comando e perímetro conforme levantamento técnico inicial.",
        enabled: true,
      },
      {
        id: "escopo",
        title: "Escopo da manutenção",
        kind: "text",
        body: "PREVENTIVA\nVisitas preventivas programadas mensalmente: inspeção visual, limpeza técnica de componentes acessíveis, verificação de conexões, alimentação e gravação, teste funcional e relatório.\n\nCORRETIVA\nAtendimento corretivo mediante abertura de chamado com diagnóstico de falhas e ajustes operacionais. Reposição de peças e serviços extras dependem de orçamento e aprovação prévios.",
        enabled: true,
      },
      {
        id: "sla",
        title: "Níveis de atendimento (SLA)",
        kind: "text",
        body: "Atendimento comercial de segunda a sexta-feira das 08h às 18h. Triagem remota prioritária e deslocamento técnico em até 48h a 72h úteis conforme criticidade do chamado.",
        enabled: true,
      },
      {
        id: "exclusoes",
        title: "Exclusões e limitações",
        kind: "text",
        body: "Não estão inclusos no valor mensal: fornecimento de equipamentos novos, substituição de peças danificadas por surtos elétricos/descargas atmosféricas, obras civis ou adequações elétricas prediais.",
        enabled: true,
      },
      {
        id: "lgpd",
        title: "Segurança da informação e LGPD",
        kind: "text",
        body: "Em conformidade com a Lei 13.709/2018 (LGPD), o tratamento de imagens e credenciais permanece sob titularidade exclusiva da contratante, atuando a Cipriano Tech & Security com estrita confidencialidade técnica.",
        enabled: true,
      },
      {
        id: "reajuste",
        title: "Vigência e reajuste anual",
        kind: "text",
        body: "Vigência inicial de 12 (doze) meses, com reajuste anual baseado na variação acumulada do IPCA (IBGE) ou índice oficial mais vantajoso acordado entre as partes.",
        enabled: true,
      },
    ];
  }

  return [
    {
      id: "objeto",
      title: "Objeto da proposta",
      kind: "text",
      body: `Fornecimento, instalação técnica, configuração e comissionamento de solução de segurança eletrônica IP para ${clientName}${site ? `, no endereço ${site}` : ""}.`,
      enabled: true,
    },
    {
      id: "empresa",
      title: "Cipriano Tech & Security",
      kind: "text",
      body: `A Cipriano Tech & Security desenvolve projetos e implantações de segurança eletrônica IP, CFTV de alta definição, controle de acesso e infraestrutura de rede com rigor normativo. Responsável Técnico: ${director} (${crea}) · CNPJ ${cnpj}.`,
      enabled: true,
    },
    {
      id: "escopo",
      title: "Escopo técnico e entregáveis",
      kind: "text",
      body: "• Fornecimento dos equipamentos e materiais especificados na planilha comercial;\n• Instalação física, fixação, passagem e conectorização de cabeamento dedicado;\n• Configuração de rede IP, endereçamento, gravação, usuários e acessos remotos;\n• Testes de comissionamento, treinamento operacional e entrega técnica documentada.",
      enabled: true,
    },
    {
      id: "normas",
      title: "Normas técnicas aplicáveis",
      kind: "text",
      body: "Execução orientada pelas normas ABNT NBR 5410 (Instalações elétricas de baixa tensão), NBR 14565 (Cabeamento estruturado), NBR 5419 (Proteção contra descargas atmosféricas) e NR-10 / NR-35 quando aplicável.",
      enabled: true,
    },
    {
      id: "aterramento",
      title: "Infraestrutura, energia e aterramento",
      kind: "text",
      body: "Recomenda-se alimentação elétrica estabilizada com aterramento funcional em conformidade com a NBR 5410 e proteção contra surtos (DPS) para preservação da vida útil e garantia dos ativos IP.",
      enabled: true,
    },
    {
      id: "matriz",
      title: "Matriz de responsabilidades",
      kind: "text",
      body: "CIPRIANO TECH & SECURITY: fornecimento conforme itens, instalação especializada, configuração, testes e entrega técnica.\nCONTRATANTE: liberação de acesso, ponto de energia elétrica estabilizada, tubulação seca desobstruída (quando existente) e aprovação de posicionamento.",
      enabled: true,
    },
    {
      id: "art",
      title: "Responsabilidade técnica (ART)",
      kind: "text",
      body: `Anotação de Responsabilidade Técnica (ART) junto ao ${crea} disponível conforme opção contratada nesta proposta.`,
      enabled: true,
    },
    {
      id: "garantia",
      title: "Garantia técnica e assistência",
      kind: "text",
      body: "Garantia de 12 meses para equipamentos (garantia do fabricante) e 03 meses para serviços de mão de obra. Excluem-se danos por descargas atmosféricas, variações da rede elétrica, vandalismo ou alterações realizadas por terceiros.",
      enabled: true,
    },
    {
      id: "lgpd",
      title: "Confidencialidade e LGPD",
      kind: "text",
      body: "Todas as credenciais, topologias e informações operacionais coletadas durante o projeto são tratadas sob sigilo profissional e em observância à Lei Geral de Proteção de Dados (Lei nº 13.709/2018).",
      enabled: true,
    },
  ];
}

export function buildDefaultHandoverChecklist(): HandoverCheckItem[] {
  return [
    { id: "chk-1", label: "Equipamentos instalados, fixados e alinhados conforme escopo aprovado", checked: true },
    { id: "chk-2", label: "Endereçamento IP, gravação NVR/DVR e retenção de imagens validados", checked: true },
    { id: "chk-3", label: "Acesso remoto (aplicativo mobile e software desktop) testado com o cliente", checked: true },
    { id: "chk-4", label: "Rack, cabeamento, alimentação estabilizada e identificação conferidos", checked: true },
    { id: "chk-5", label: "Credenciais administrativas entregues e senhas padrão alteradas (LGPD)", checked: true },
    { id: "chk-6", label: "Treinamento operacional básico realizado com a equipe/portaria", checked: false },
    { id: "chk-7", label: "Documentação técnica / as-built simplificado entregue", checked: false },
  ];
}

export const ECONOMIC_INDICES_COMPARISON = {
  periodStart: "2025-10",
  periodEnd: "2026-09",
  contractualStart: "2026-11",
  contractualEnd: "2027-10",
  provisional: true,
  lowest: "IGP-M",
  results: [
    { indexName: "IPCA", publisher: "IBGE", accumulatedPct: 4.576, source: "BCB / SGS" },
    { indexName: "IGP-M", publisher: "FGV", accumulatedPct: 3.348, source: "BCB / SGS" },
    { indexName: "INPC", publisher: "IBGE", accumulatedPct: 4.294, source: "BCB / SGS" },
  ],
};

export const GEMINI_MODELS_CATALOG = [
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash (grátis)",
    desc: "Equilíbrio ideal: muito rápido, ótimo em português técnico e JSON estruturado. Único modelo que já suporta raciocínio internalizado curto.",
  },
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro (grátis)",
    desc: "Mais forte para redação contratual e notas técnicas longas, porém mais lento em picos de demanda.",
  },
  {
    id: "gemini-2.0-flash",
    name: "Gemini 2.0 Flash (grátis)",
    desc: "Alternativa rápida quando o 2.5 está com fila cheia; estável e leve.",
  },
  {
    id: "gemini-1.5-flash",
    name: "Gemini 1.5 Flash (grátis)",
    desc: "Modelo legado de respaldo em caso de instabilidade nos modelos mais novos.",
  },
  {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash-Lite (grátis)",
    desc: "Mais rápido possível; ideal para preenchimento curto de catálogo e tarefas simples.",
  },
];
