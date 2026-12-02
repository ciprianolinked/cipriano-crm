import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Identidade / papel timbrado + padrões comerciais + chaves de IA      */
/* ------------------------------------------------------------------ */

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  brandName: text("brand_name").notNull().default("Cipriano Tech & Security"),
  legalName: text("legal_name").notNull().default("CIPRIANO TECNOLOGIA E SEGURANCA LTDA"),
  tagline: text("tagline").notNull().default("Projetos, instalação e manutenção de sistemas eletrônicos de segurança"),
  technicalManager: text("technical_manager").notNull().default("Gabriel Cipriano"),
  managerRole: text("manager_role").notNull().default("Diretor Técnico"),
  crea: text("crea").notNull().default("CREA-SP"),
  cnpj: text("cnpj").notNull().default("00.000.000/0001-00"),
  whatsapp: text("whatsapp").notNull().default("(12) 99999-9999"),
  phone: text("phone").notNull().default("(12) 3206-7623"),
  email: text("email").notNull().default("contato@ciprianotech.com.br"),
  site: text("site").notNull().default("www.ciprianotech.com.br"),
  address: text("address").notNull().default("São José dos Campos · SP"),
  businessHours: text("business_hours")
    .notNull()
    .default("Comercial seg–sex 8h–18h · Suporte técnico sob contrato"),
  defaultValidityDays: integer("default_validity_days").notNull().default(15),
  paymentTerms: text("payment_terms")
    .notNull()
    .default("Entrada na assinatura e parcelamento no cartão (1 a 60×). O restante é pago na entrega técnica."),
  deliveryTerm: text("delivery_term").notNull().default("Até 15 dias corridos após a assinatura e liberação de acesso."),
  warranty: text("warranty")
    .notNull()
    .default("12 meses contra defeitos de fabricação e instalação, conforme cláusula de garantia."),
  geminiApiKey: text("gemini_api_key"),
  geminiModels: jsonb("gemini_models").$type<string[]>().notNull().default([
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-2.5-flash-lite",
  ]),
  openaiKey: text("openai_key"),
  openaiBaseUrl: text("openai_base_url"),
  openaiModel: text("openai_model"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Clientes                                                            */
/* ------------------------------------------------------------------ */

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  legalName: text("legal_name"),
  cnpj: text("cnpj"),
  contactName: text("contact_name"),
  phone: text("phone"),
  email: text("email"),
  city: text("city"),
  state: text("state"),
  address: text("address"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Catálogo de equipamentos e serviços                                 */
/* ------------------------------------------------------------------ */

export const catalogItems = pgTable("catalog_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  description: text("description").notNull(),
  brand: text("brand"),
  segment: text("segment"),
  category: text("category"),
  unit: text("unit").notNull().default("UN"),
  supplier: text("supplier"),
  bdi: numeric("bdi", { mode: "number" }).notNull().default(0),
  costPrice: numeric("cost_price", { mode: "number" }).notNull().default(0),
  salePrice: numeric("sale_price", { mode: "number" }).notNull().default(0),
  imageUrl: text("image_url"),
  spec: text("spec"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Propostas                                                           */
/* ------------------------------------------------------------------ */

export const proposals = pgTable("proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: text("number").notNull().unique(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id, { onDelete: "cascade" }),
  clientName: text("client_name").notNull(),
  contactName: text("contact_name"),
  clientSegment: text("client_segment"),
  type: text("type").notNull().default("completa"), // simples | completa | produtos_servicos
  stage: text("stage").notNull().default("novo"), // novo | proposta | negociacao | ganho | perdido
  status: text("status").notNull().default("ativo"), // ativo | arquivada
  lostReason: text("lost_reason"),
  value: numeric("value", { mode: "number" }).notNull().default(0),
  monthlyValue: numeric("monthly_value", { mode: "number" }).notNull().default(0),
  discount: numeric("discount", { mode: "number" }).notNull().default(0),
  equipmentTotal: numeric("equipment_total", { mode: "number" }).notNull().default(0),
  issueDate: date("issue_date").notNull(),
  validUntil: date("valid_until").notNull(),
  validityDays: integer("validity_days").notNull().default(15),
  nextAction: text("next_action"),
  nextActionDue: timestamp("next_action_due"),
  lastActivityAt: timestamp("last_activity_at"),
  location: text("location"),
  priority: text("priority").notNull().default("normal"),
  briefing: text("briefing"),
  includeArt: boolean("include_art").notNull().default(false),
  includeComodato: boolean("include_comodato").notNull().default(false),
  paymentEntryPercent: integer("payment_entry_percent").notNull().default(40),
  installments: integer("installments").notNull().default(12),
  miscPercent: numeric("misc_percent", { mode: "number" }).notNull().default(6),
  infraPercent: numeric("infra_percent", { mode: "number" }).notNull().default(8),
  marginPercent: numeric("margin_percent", { mode: "number" }).notNull().default(18),
  laborValue: numeric("labor_value", { mode: "number" }).notNull().default(0),
  cameras: integer("cameras").notNull().default(0),
  doors: integer("doors").notNull().default(0),
  perimeter: numeric("perimeter", { mode: "number" }).notNull().default(0),
  segment: text("segment"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  items: jsonb("items").$type<ProposalItem[]>().notNull().default([]),
  blocks: jsonb("blocks").$type<ProposalBlock[]>().notNull().default([]),
  revision: text("revision").notNull().default("R01"),
  duplicatedFromId: uuid("duplicated_from_id"),
  osId: uuid("os_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type ProposalItem = {
  id: string;
  catalogId?: string | null;
  description: string;
  spec?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
  group?: string;
};

export type ProposalBlock = {
  id: string;
  title: string;
  body: string;
};

/* ------------------------------------------------------------------ */
/* Follow-ups / atividades do funil                                    */
/* ------------------------------------------------------------------ */

export const followUps = pgTable("follow_ups", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id")
    .notNull()
    .references(() => proposals.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  detail: text("detail"),
  dueAt: timestamp("due_at").notNull(),
  doneAt: timestamp("done_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Contratos (formalização das propostas)                              */
/* ------------------------------------------------------------------ */

export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").references(() => proposals.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  kind: text("kind").notNull().default("fornecimento"), // fornecimento | servicos | manutencao
  title: text("title").notNull(),
  object: text("object"),
  monthlyValue: numeric("monthly_value", { mode: "number" }).notNull().default(0),
  indexCode: text("index_code").notNull().default("IPCA"),
  startDate: date("start_date"),
  nextAdjustment: date("next_adjustment"),
  status: text("status").notNull().default("rascunho"), // rascunho | ativo | encerrado
  document: jsonb("document").$type<{ title: string; body: string }[]>().notNull().default([]),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Ordens de serviço                                                   */
/* ------------------------------------------------------------------ */

export const serviceOrders = pgTable("service_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: text("number").notNull().unique(),
  proposalId: uuid("proposal_id").references(() => proposals.id, { onDelete: "set null" }),
  budgetProposalId: uuid("budget_proposal_id"),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  clientName: text("client_name").notNull(),
  contactName: text("contact_name"),
  phone: text("phone"),
  email: text("email"),
  location: text("location"),
  technician: text("technician"),
  kind: text("kind").notNull().default("instalacao"),
  priority: text("priority").notNull().default("normal"),
  status: text("status").notNull().default("aberta"),
  scheduledAt: timestamp("scheduled_at"),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  request: text("request"),
  diagnosis: text("diagnosis"),
  solution: text("solution"),
  laborValue: numeric("labor_value", { mode: "number" }).notNull().default(0),
  partsValue: numeric("parts_value", { mode: "number" }).notNull().default(0),
  items: jsonb("items")
    .$type<{ id: string; description: string; quantity: number; unit: string; unitPrice: number; total: number }[]>()
    .notNull()
    .default([]),
  checklist: jsonb("checklist").$type<{ id: string; label: string; done: boolean }[]>().notNull().default([]),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Índices de reajuste (IPCA, IGP-M, ...) · fontes IBGE/FGV via BCB    */
/* ------------------------------------------------------------------ */

export const indexObservations = pgTable("index_observations", {
  id: serial("id").primaryKey(),
  indexCode: text("index_code").notNull(), // IPCA | IPC | IGP-M | IGP-DI | IPCA-15
  referenceMonth: text("reference_month").notNull(), // 2026-09
  value: numeric("value", { mode: "number" }).notNull(),
  source: text("source").notNull().default("BCB/SGS"),
  preview: boolean("preview").notNull().default(false),
  savedAt: timestamp("saved_at").notNull().defaultNow(),
});

export type Settings = typeof settings.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type CatalogItem = typeof catalogItems.$inferSelect;
export type Proposal = typeof proposals.$inferSelect;
export type FollowUp = typeof followUps.$inferSelect;
export type Contract = typeof contracts.$inferSelect;
export type ServiceOrder = typeof serviceOrders.$inferSelect;
export type IndexObservation = typeof indexObservations.$inferSelect;
