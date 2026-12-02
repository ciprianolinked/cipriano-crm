import {
  pgTable,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export interface ProposalItem {
  id: string;
  catalogId?: string | null;
  kind: "equipamento" | "servico" | "material";
  scope?: string;
  auto?: "indirect" | "maintenance";
  desc: string;
  spec: string;
  unit: string;
  qty: number;
  cost?: number; // custo base unitário em BRL (ex: 309.25)
  markupPct?: number | null; // markup individual (%) opcional; null/undefined usa o da proposta
  bdiPct?: number | null; // BDI individual (%) opcional; null/undefined usa o da proposta
  price: number; // preço unitário de venda em BRL (ex: 448.41)
  imageUrl?: string | null; // imagem oficial do produto (fabricante/catálogo)
  showImage?: boolean; // exibir a imagem deste item no documento A4 da proposta
}

export interface MatrixRow {
  label: string;
  cipriano: string;
  client: string;
}

export interface ProposalSection {
  id: string;
  title: string;
  kind: "text" | "items" | "table" | "totals" | "terms";
  body: string;
  rows?: MatrixRow[];
  locked?: boolean;
  enabled: boolean;
}

export interface ProposalImage {
  id: string;
  url: string;
  caption: string;
}

export interface ServiceOrderItem {
  id: string;
  desc: string;
  unit: string;
  qty: number;
  priceCents: number;
}

export interface ContractReadjust {
  id: string;
  appliedAt: string;
  indexName: string;
  pct: number;
  previousCents: number;
  newCents: number;
  notes?: string;
}

export interface HandoverCheckItem {
  id: string;
  label: string;
  checked: boolean;
  note?: string;
}

export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("default"),
  companyName: text("company_name").notNull(),
  legalName: text("legal_name").notNull(),
  tagline: text("tagline").notNull(),
  director: text("director").notNull(),
  role: text("role").notNull(),
  phone: text("phone").notNull(),
  landline: text("landline").notNull(),
  email: text("email").notNull(),
  site: text("site").notNull(),
  address: text("address").notNull(),
  cnpj: text("cnpj").notNull(),
  crea: text("crea").notNull(),
  hours: text("hours").notNull(),
  defaultValidityDays: integer("default_validity_days").notNull().default(20),
  defaultPaymentTerms: text("default_payment_terms").notNull(),
  defaultDeliveryTime: text("default_delivery_time").notNull(),
  defaultWarranty: text("default_warranty").notNull(),
  proposalCounter: integer("proposal_counter").notNull().default(6),
  osCounter: integer("os_counter").notNull().default(1),
  termCounter: integer("term_counter").notNull().default(1),
  geminiApiKey: text("gemini_api_key"),
  geminiModels: jsonb("gemini_models").$type<string[]>().notNull().default([
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-2.5-flash-lite",
    "gemini-1.5-flash",
  ]),
  openaiApiKey: text("openai_api_key"),
  openaiBaseUrl: text("openai_base_url"),
  openaiModel: text("openai_model"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const clients = pgTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  company: text("company").notNull(),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  document: text("document"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  segment: text("segment"),
  source: text("source"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const catalogItems = pgTable("catalog_items", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  kind: text("kind").notNull().default("equipamento"),
  category: text("category").notNull().default("CFTV"),
  segment: text("segment").notNull().default("CFTV IP"),
  brand: text("brand"),
  model: text("model"),
  description: text("description").notNull(),
  spec: text("spec").notNull().default(""),
  unit: text("unit").notNull().default("un"),
  supplierPriceCents: integer("supplier_price_cents").notNull().default(0),
  marginPct: doublePrecision("margin_pct").notNull().default(35),
  priceCents: integer("price_cents").notNull().default(0),
  warranty: text("warranty"),
  leadTime: text("lead_time"),
  imageUrl: text("image_url"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const proposals = pgTable("proposals", {
  id: text("id").primaryKey(),
  number: text("number").notNull(),
  type: text("type").notNull().default("completa"), // simples | completa | produtos_servicos
  status: text("status").notNull().default("novo"), // novo | enviada | negociacao | ganho | perdido
  archived: boolean("archived").notNull().default(false),
  revision: integer("revision").notNull().default(1),
  parentProposalId: text("parent_proposal_id"),
  revisionGroupId: text("revision_group_id"),
  clientId: text("client_id"),
  clientName: text("client_name").notNull(),
  contact: text("contact").notNull().default(""),
  clientEmail: text("client_email").notNull().default(""),
  site: text("site").notNull().default(""),
  issuedAt: timestamp("issued_at").notNull().defaultNow(),
  validityDays: integer("validity_days").notNull().default(15),
  discountPct: doublePrecision("discount_pct").notNull().default(0),
  markupPct: doublePrecision("markup_pct").notNull().default(30),
  bdiPct: doublePrecision("bdi_pct").notNull().default(0),
  items: jsonb("items").$type<ProposalItem[]>().notNull().default([]),
  sections: jsonb("sections").$type<ProposalSection[]>().notNull().default([]),
  paymentTerms: text("payment_terms").notNull().default(""),
  entryPct: integer("entry_pct").notNull().default(40),
  installments: integer("installments").notNull().default(3),
  deliveryTime: text("delivery_time").notNull().default(""),
  warranty: text("warranty").notNull().default(""),
  artIncluded: boolean("art_included").notNull().default(false),
  images: jsonb("images").$type<ProposalImage[]>().notNull().default([]),
  subtotalCents: integer("subtotal_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull().default(0),
  briefing: text("briefing"),
  nextActionAt: timestamp("next_action_at"),
  nextActionNote: text("next_action_note"),
  sentAt: timestamp("sent_at"),
  closedAt: timestamp("closed_at"),
  lossReason: text("loss_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: text("id").primaryKey(),
  proposalId: text("proposal_id"),
  proposalNumber: text("proposal_number"),
  clientName: text("client_name").notNull(),
  title: text("title").notNull(),
  dueAt: timestamp("due_at").notNull(),
  done: boolean("done").notNull().default(false),
  doneAt: timestamp("done_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const serviceOrders = pgTable("service_orders", {
  id: text("id").primaryKey(),
  number: text("number").notNull(),
  kind: text("kind").notNull().default("corretiva"), // corretiva | preventiva | instalacao | vistoria | orcamento
  status: text("status").notNull().default("aberta"), // aberta | agendada | execucao | aguardando_orcamento | aguardando_aprovacao | concluida | cancelada
  priority: text("priority").notNull().default("normal"), // baixa | normal | alta | urgente
  clientId: text("client_id"),
  clientName: text("client_name").notNull(),
  contact: text("contact").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  site: text("site").notNull().default(""),
  description: text("description").notNull().default(""),
  diagnosis: text("diagnosis").notNull().default(""),
  solution: text("solution").notNull().default(""),
  technician: text("technician").notNull().default("Gabriel Cipriano"),
  scheduledAt: timestamp("scheduled_at"),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  laborCents: integer("labor_cents").notNull().default(0),
  items: jsonb("items").$type<ServiceOrderItem[]>().notNull().default([]),
  notes: text("notes").notNull().default(""),
  clientSignature: text("client_signature").notNull().default(""),
  originProposalId: text("origin_proposal_id"),
  originProposalNumber: text("origin_proposal_number"),
  budgetProposalId: text("budget_proposal_id"),
  budgetProposalNumber: text("budget_proposal_number"),
  budgetTotalCents: integer("budget_total_cents").notNull().default(0),
  budgetIssuedAt: timestamp("budget_issued_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const contracts = pgTable("contracts", {
  id: text("id").primaryKey(),
  clientId: text("client_id"),
  clientName: text("client_name").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  proposalId: text("proposal_id"),
  proposalNumber: text("proposal_number"),
  proposalRevision: integer("proposal_revision").notNull().default(1),
  documentRevision: integer("document_revision").notNull().default(1),
  hasDocument: boolean("has_document").notNull().default(true),
  documentBody: text("document_body").notNull().default(""),
  generationSource: text("generation_source").notNull().default("manual"),
  monthlyCents: integer("monthly_cents").notNull().default(0),
  contractKind: text("contract_kind").notNull().default("manutencao"), // manutencao | fornecimento
  contractValueCents: integer("contract_value_cents").notNull().default(0),
  startDate: timestamp("start_date").notNull().defaultNow(),
  cycleMonths: integer("cycle_months").notNull().default(12),
  indexName: text("index_name").notNull().default("IPCA"), // IPCA | IGP-M | INPC
  status: text("status").notNull().default("rascunho"), // rascunho | ativo | encerrado
  lastReadjustAt: timestamp("last_readjust_at"),
  nextReadjustAt: timestamp("next_readjust_at"),
  lastReadjustPct: doublePrecision("last_readjust_pct").notNull().default(0),
  readjusts: jsonb("readjusts").$type<ContractReadjust[]>().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const handoverTerms = pgTable("handover_terms", {
  id: text("id").primaryKey(),
  number: text("number").notNull(),
  proposalId: text("proposal_id"),
  proposalNumber: text("proposal_number"),
  clientId: text("client_id"),
  clientName: text("client_name").notNull(),
  contact: text("contact").notNull().default(""),
  site: text("site").notNull().default(""),
  deliveredAt: timestamp("delivered_at").notNull().defaultNow(),
  status: text("status").notNull().default("rascunho"), // rascunho | assinado
  checklist: jsonb("checklist").$type<HandoverCheckItem[]>().notNull().default([]),
  observations: text("observations").notNull().default(""),
  technicalResponsible: text("technical_responsible").notNull().default("Gabriel Cipriano"),
  clientSignature: text("client_signature").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
