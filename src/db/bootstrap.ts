import { pool } from "./index";

export const NEON_SETUP_SQL = `-- Cipriano Tech & Security · SQL idempotente de preparação (PostgreSQL / Neon)
-- Seguro para executar múltiplas vezes: cria tabelas e adiciona campos faltantes sem apagar registros.

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  company_name TEXT NOT NULL DEFAULT 'Cipriano Tech & Security',
  legal_name TEXT NOT NULL DEFAULT 'Cipriano Tecnologia e Segurança Eletrônica LTDA',
  tagline TEXT NOT NULL DEFAULT 'Segurança eletrônica IP · Projetos, instalação e manutenção',
  director TEXT NOT NULL DEFAULT 'Gabriel Cipriano',
  role TEXT NOT NULL DEFAULT 'Diretor Técnico',
  phone TEXT NOT NULL DEFAULT '+55 (12) 99701-1890',
  landline TEXT NOT NULL DEFAULT '+55 (12) 99701-1890',
  email TEXT NOT NULL DEFAULT 'gabriel.ciprianotech@gmail.com',
  site TEXT NOT NULL DEFAULT 'ciprianotech.com.br',
  address TEXT NOT NULL DEFAULT 'Alameda Raul Roldão da Costa, 183 - Vila Betania, São José dos Campos - SP, 12245-484',
  cnpj TEXT NOT NULL DEFAULT '69.978.603/0001-69',
  crea TEXT NOT NULL DEFAULT 'CREA-SP 5071138295-SP',
  hours TEXT NOT NULL DEFAULT 'Comercial seg–sex 8h–18h · Suporte técnico sob contrato',
  default_validity_days INTEGER NOT NULL DEFAULT 20,
  default_payment_terms TEXT NOT NULL DEFAULT '50% de entrada na assinatura · 50% na entrega técnica (ou 03× no cartão corporativo)',
  default_delivery_time TEXT NOT NULL DEFAULT '15 dias úteis após aceite e liberação da obra',
  default_warranty TEXT NOT NULL DEFAULT '12 meses equipamentos · 03 meses mão de obra',
  proposal_counter INTEGER NOT NULL DEFAULT 6,
  os_counter INTEGER NOT NULL DEFAULT 1,
  term_counter INTEGER NOT NULL DEFAULT 1,
  gemini_api_key TEXT,
  gemini_models JSONB NOT NULL DEFAULT '["gemini-2.5-flash","gemini-2.5-pro","gemini-2.0-flash","gemini-2.5-flash-lite","gemini-1.5-flash"]'::jsonb,
  openai_api_key TEXT,
  openai_base_url TEXT,
  openai_model TEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE settings ADD COLUMN IF NOT EXISTS os_counter INTEGER NOT NULL DEFAULT 1;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS term_counter INTEGER NOT NULL DEFAULT 1;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS gemini_api_key TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS gemini_models JSONB NOT NULL DEFAULT '["gemini-2.5-flash","gemini-2.5-pro","gemini-2.0-flash","gemini-2.5-flash-lite","gemini-1.5-flash"]'::jsonb;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS openai_api_key TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS openai_base_url TEXT;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS openai_model TEXT;

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  document TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  segment TEXT,
  source TEXT,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catalog_items (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'equipamento',
  category TEXT NOT NULL DEFAULT 'CFTV',
  segment TEXT NOT NULL DEFAULT 'CFTV IP',
  brand TEXT,
  model TEXT,
  description TEXT NOT NULL,
  spec TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'un',
  supplier_price_cents INTEGER NOT NULL DEFAULT 0,
  margin_pct DOUBLE PRECISION NOT NULL DEFAULT 35,
  price_cents INTEGER NOT NULL DEFAULT 0,
  warranty TEXT,
  lead_time TEXT,
  image_url TEXT,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS segment TEXT NOT NULL DEFAULT 'CFTV IP';
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS warranty TEXT;
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS lead_time TEXT;
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'completa',
  status TEXT NOT NULL DEFAULT 'novo',
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  revision INTEGER NOT NULL DEFAULT 1,
  parent_proposal_id TEXT,
  revision_group_id TEXT,
  client_id TEXT,
  client_name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  client_email TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  issued_at TIMESTAMP NOT NULL DEFAULT NOW(),
  validity_days INTEGER NOT NULL DEFAULT 15,
  discount_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  payment_terms TEXT NOT NULL DEFAULT '',
  delivery_time TEXT NOT NULL DEFAULT '',
  warranty TEXT NOT NULL DEFAULT '',
  art_included BOOLEAN NOT NULL DEFAULT FALSE,
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  briefing TEXT,
  next_action_at TIMESTAMP,
  next_action_note TEXT,
  sent_at TIMESTAMP,
  closed_at TIMESTAMP,
  loss_reason TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE proposals ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS parent_proposal_id TEXT;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS revision_group_id TEXT;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS entry_pct INTEGER NOT NULL DEFAULT 40;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS installments INTEGER NOT NULL DEFAULT 3;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS markup_pct DOUBLE PRECISION NOT NULL DEFAULT 30;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS bdi_pct DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  proposal_id TEXT,
  proposal_number TEXT,
  client_name TEXT NOT NULL,
  title TEXT NOT NULL,
  due_at TIMESTAMP NOT NULL,
  done BOOLEAN NOT NULL DEFAULT FALSE,
  done_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_orders (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'corretiva',
  status TEXT NOT NULL DEFAULT 'aberta',
  priority TEXT NOT NULL DEFAULT 'normal',
  client_id TEXT,
  client_name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '',
  solution TEXT NOT NULL DEFAULT '',
  technician TEXT NOT NULL DEFAULT 'Gabriel Cipriano',
  scheduled_at TIMESTAMP,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  labor_cents INTEGER NOT NULL DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  client_signature TEXT NOT NULL DEFAULT '',
  origin_proposal_id TEXT,
  origin_proposal_number TEXT,
  budget_proposal_id TEXT,
  budget_proposal_number TEXT,
  budget_total_cents INTEGER NOT NULL DEFAULT 0,
  budget_issued_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  client_id TEXT,
  client_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  proposal_id TEXT,
  proposal_number TEXT,
  proposal_revision INTEGER NOT NULL DEFAULT 1,
  document_revision INTEGER NOT NULL DEFAULT 1,
  has_document BOOLEAN NOT NULL DEFAULT TRUE,
  document_body TEXT NOT NULL DEFAULT '',
  generation_source TEXT NOT NULL DEFAULT 'manual',
  monthly_cents INTEGER NOT NULL DEFAULT 0,
  contract_kind TEXT NOT NULL DEFAULT 'manutencao',
  contract_value_cents INTEGER NOT NULL DEFAULT 0,
  start_date TIMESTAMP NOT NULL DEFAULT NOW(),
  cycle_months INTEGER NOT NULL DEFAULT 12,
  index_name TEXT NOT NULL DEFAULT 'IPCA',
  status TEXT NOT NULL DEFAULT 'rascunho',
  last_readjust_at TIMESTAMP,
  next_readjust_at TIMESTAMP,
  last_readjust_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  readjusts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS handover_terms (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL,
  proposal_id TEXT,
  proposal_number TEXT,
  client_id TEXT,
  client_name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  delivered_at TIMESTAMP NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'rascunho',
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  observations TEXT NOT NULL DEFAULT '',
  technical_responsible TEXT NOT NULL DEFAULT 'Gabriel Cipriano',
  client_signature TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`;

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = runSchemaBootstrap().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

export function resetSchemaCache(): void {
  schemaReadyPromise = null;
}

async function runSchemaBootstrap(): Promise<void> {
  const statements = NEON_SETUP_SQL.split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"));

  for (const stmt of statements) {
    await pool.query(stmt);
  }
}
