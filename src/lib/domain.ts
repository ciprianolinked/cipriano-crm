/* Domínio compartilhado: etapas do funil, formatos de proposta e blocos. */

export type StageId = "novo" | "proposta" | "negociacao" | "ganho" | "perdido";

export const STAGES: { id: StageId; label: string; short: string; color: string }[] = [
  { id: "novo", label: "Novo / qualificação", short: "Novo", color: "#7D93AD" },
  { id: "proposta", label: "Proposta enviada", short: "Proposta", color: "#2F80FF" },
  { id: "negociacao", label: "Em negociação", short: "Negociação", color: "#FFB020" },
  { id: "ganho", label: "Ganho", short: "Ganho", color: "#35E39A" },
  { id: "perdido", label: "Perdido", short: "Perdido", color: "#FF3B5C" },
];

export const stageOf = (id: string) => STAGES.find((s) => s.id === id) ?? STAGES[0];

export type ProposalTypeId = "simples" | "completa" | "produtos_servicos";

export const PROPOSAL_TYPES: {
  id: ProposalTypeId;
  label: string;
  pages: string;
  blocks: number;
  description: string;
}[] = [
  {
    id: "simples",
    label: "Proposta simples",
    pages: "1–2 páginas",
    blocks: 5,
    description:
      "Uma página objetiva: objeto, escopo resumido, investimento e condições. Para visitas rápidas e decisão imediata.",
  },
  {
    id: "completa",
    label: "Proposta completa",
    pages: "6–10 páginas",
    blocks: 19,
    description:
      "Memorial técnico com 19 blocos: objeto, empresa, escopo, layout, normas, aterramento, matriz de responsabilidade, ART, garantia e confidencialidade.",
  },
  {
    id: "produtos_servicos",
    label: "Somente produtos / serviços",
    pages: "1 página",
    blocks: 1,
    description:
      "Orçamento enxuto de itens: quantidade, especificação, preço unitário e total. Ideal para reposição, avulsa ou venda de serviço.",
  },
];

export const typeLabel = (id: string) =>
  PROPOSAL_TYPES.find((t) => t.id === id)?.label ?? id;

export const SEGMENTS = [
  "Condomínio residencial",
  "Condomínio comercial",
  "Indústria",
  "Comércio e varejo",
  "Educação",
  "Saúde",
  "Logística",
  "Condomínio logístico",
  "Órgão público",
];

export const TAG_OPTIONS = [
  "CFTV IP",
  "Controle de acesso",
  "Cerca elétrica",
  "Redes estruturadas",
  "LGPD",
  "Interfonia",
  "Automação",
  "Monitoramento 24h",
  "Wi-Fi corporativo",
  "Firewall",
];

/* ------------------------------- blocos ------------------------------- */

export type BlockTemplate = { id: string; title: string };

export const COMPLETE_BLOCKS: BlockTemplate[] = [
  { id: "identificacao", title: "Identificação da proposta" },
  { id: "objeto", title: "Objeto" },
  { id: "empresa", title: "Apresentação da empresa" },
  { id: "escopo", title: "Escopo técnico proposto" },
  { id: "layout", title: "Layout e pontos de cobertura" },
  { id: "equipamentos", title: "Equipamentos e materiais" },
  { id: "servicos", title: "Serviços e mão de obra" },
  { id: "normas", title: "Normas técnicas aplicadas" },
  { id: "aterramento", title: "Aterramento e infraestrutura" },
  { id: "integracao", title: "Controle de acesso e integração" },
  { id: "investimento", title: "Investimento e condições de pagamento" },
  { id: "cronograma", title: "Prazo de execução e cronograma" },
  { id: "matriz", title: "Matriz de responsabilidade" },
  { id: "art", title: "ART / projeto executivo e memorial descritivo" },
  { id: "garantia", title: "Garantia e assistência técnica" },
  { id: "lgpd", title: "LGPD e confidencialidade" },
  { id: "validade", title: "Validade da proposta" },
  { id: "condicoes", title: "Condições comerciais gerais" },
  { id: "aceite", title: "Aceite" },
];

export const SIMPLE_BLOCKS: BlockTemplate[] = [
  { id: "objeto", title: "Objeto" },
  { id: "escopo", title: "Escopo resumido" },
  { id: "investimento", title: "Investimento" },
  { id: "condicoes", title: "Condições e prazo" },
  { id: "aceite", title: "Aceite" },
];

export const PRODUCTS_BLOCKS: BlockTemplate[] = [
  { id: "orcamento", title: "Orçamento de itens" },
];

export const blocksForType = (type: string): BlockTemplate[] => {
  if (type === "simples") return SIMPLE_BLOCKS;
  if (type === "produtos_servicos") return PRODUCTS_BLOCKS;
  return COMPLETE_BLOCKS;
};

export const blockTitles = (type: string) => blocksForType(type).map((b) => b.title);

/* ------------------------------ formatação ----------------------------- */

export const brl = (value: number | string | null | undefined) => {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);
};

export const num = (value: number | string | null | undefined, digits = 2) => {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(n) ? n : 0);
};

const toDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  const d = new Date(`${value.length <= 10 ? `${value}T12:00:00` : value}`);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const shortDate = (value: Date | string | null | undefined) => {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("pt-BR");
};

export const shortDateTime = (value: Date | string | null | undefined) => {
  const d = toDate(value);
  if (!d) return "—";
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${d
    .toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
};

export const longDate = (value: Date | string | null | undefined) => {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
};

export const addDays = (value: Date | string, days: number) => {
  const base = toDate(value) ?? new Date();
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
};

export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export const daysBetween = (a: Date | string, b: Date | string) => {
  const d1 = toDate(a)?.getTime() ?? 0;
  const d2 = toDate(b)?.getTime() ?? 0;
  return Math.round((d2 - d1) / 86_400_000);
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export const cnpjMask = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");

export const phoneMask = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d{1,4})$/, "$1-$2");

export const osNumber = (seq: number) => `OS-${new Date().getFullYear()}-${String(seq).padStart(4, "0")}`;
export const proposalNumber = (seq: number) =>
  `CTS-${new Date().getFullYear()}-${String(seq).padStart(4, "0")}`;
