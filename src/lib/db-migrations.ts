import { sql } from "drizzle-orm";
import { db } from "@/db";

type SchemaState = { at: number; ok: boolean; promise: Promise<boolean> | null };

const globalForSchema = globalThis as typeof globalThis & {
  __ciprianoSchema?: SchemaState;
};
const state: SchemaState = (globalForSchema.__ciprianoSchema ??= {
  at: 0,
  ok: false,
  promise: null,
});

const TTL_MS = 5 * 60 * 1000;

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS catalog_price_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    item_id uuid NOT NULL,
    item_description text NOT NULL,
    old_supplier_cents integer NOT NULL DEFAULT 0,
    new_supplier_cents integer NOT NULL DEFAULT 0,
    old_sale_cents integer NOT NULL DEFAULT 0,
    new_sale_cents integer NOT NULL DEFAULT 0,
    margin_pct integer NOT NULL DEFAULT 0,
    note text,
    created_at timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS maintenance_contracts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid,
    client_name text NOT NULL,
    title text NOT NULL,
    description text,
    contract_kind text NOT NULL DEFAULT 'manutencao',
    contract_value_cents integer NOT NULL DEFAULT 0,
    proposal_id uuid,
    proposal_number text,
    proposal_revision integer,
    proposal_snapshot jsonb,
    contract_text text NOT NULL DEFAULT '',
    document_revision integer NOT NULL DEFAULT 1,
    generation_source text NOT NULL DEFAULT 'modelo',
    monthly_cents integer NOT NULL DEFAULT 0,
    start_date timestamptz DEFAULT now() NOT NULL,
    cycle_months integer NOT NULL DEFAULT 12,
    index_name text NOT NULL DEFAULT 'IPCA',
    status text NOT NULL DEFAULT 'ativo',
    last_readjust_at timestamptz,
    next_readjust_at timestamptz,
    last_readjust_pct integer NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS maintenance_readjusts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    contract_id uuid NOT NULL,
    readjust_at timestamptz DEFAULT now() NOT NULL,
    old_monthly_cents integer NOT NULL DEFAULT 0,
    new_monthly_cents integer NOT NULL DEFAULT 0,
    ipca_pct integer NOT NULL DEFAULT 0,
    percent_milli integer,
    index_name text NOT NULL DEFAULT 'IPCA',
    period_start text,
    period_end text,
    source text NOT NULL DEFAULT 'ipca',
    note text,
    created_at timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS maintenance_document_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    contract_id uuid NOT NULL,
    revision integer NOT NULL,
    body text NOT NULL,
    note text NOT NULL DEFAULT '',
    created_at timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS reference_files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    file_name text NOT NULL,
    mime_type text NOT NULL,
    size_bytes integer NOT NULL,
    data bytea NOT NULL,
    extracted_text text,
    manual_text text,
    layout_rows jsonb,
    analysis jsonb,
    note text,
    created_at timestamptz DEFAULT now() NOT NULL
  )`,
  `ALTER TABLE reference_files ADD COLUMN IF NOT EXISTS manual_text text`,
  `ALTER TABLE reference_files ADD COLUMN IF NOT EXISTS layout_rows jsonb`,
  `ALTER TABLE maintenance_contracts ADD COLUMN IF NOT EXISTS contract_kind text DEFAULT 'manutencao' NOT NULL`,
  `ALTER TABLE maintenance_contracts ADD COLUMN IF NOT EXISTS contract_value_cents integer DEFAULT 0 NOT NULL`,
  `CREATE TABLE IF NOT EXISTS delivery_terms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    proposal_id uuid,
    term_number text NOT NULL,
    client_name text NOT NULL,
    site text,
    delivery_date timestamptz,
    technician text NOT NULL DEFAULT '',
    receiver_name text NOT NULL DEFAULT '',
    receiver_doc text NOT NULL DEFAULT '',
    items jsonb NOT NULL DEFAULT '[]'::jsonb,
    intro text NOT NULL DEFAULT '',
    scope_summary text NOT NULL DEFAULT '',
    tests text NOT NULL DEFAULT '',
    pendencies text NOT NULL DEFAULT '',
    warranty text NOT NULL DEFAULT '',
    observations text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'rascunho',
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
  )`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS code text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS model text`,
  `ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS gemini_api_key text`,
  `ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS gemini_models jsonb DEFAULT '["gemini-2.5-flash","gemini-2.5-pro","gemini-2.0-flash","gemini-2.5-flash-lite","gemini-1.5-flash"]'::jsonb`,
  `ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS openai_api_key text`,
  `ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS openai_base_url text`,
  `ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS openai_model text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS brand text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS segment text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS tags text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS image_url text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS warranty text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS lead_time text`,
  `ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now() NOT NULL`,
  `CREATE TABLE IF NOT EXISTS proposal_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    proposal_id uuid NOT NULL,
    data bytea NOT NULL,
    mime_type text NOT NULL,
    file_name text NOT NULL,
    size_bytes integer NOT NULL,
    x integer NOT NULL DEFAULT 0,
    y integer NOT NULL DEFAULT 0,
    width integer NOT NULL DEFAULT 420,
    height integer NOT NULL DEFAULT 260,
    rotation integer NOT NULL DEFAULT 0,
    opacity integer NOT NULL DEFAULT 100,
    z_index integer NOT NULL DEFAULT 1,
    caption text NOT NULL DEFAULT '',
    scope text NOT NULL DEFAULT 'Geral',
    include_in_pdf boolean NOT NULL DEFAULT true,
    link_to_scope_section boolean NOT NULL DEFAULT false,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS proposal_images_proposal_idx ON proposal_images (proposal_id)`,
  `CREATE TABLE IF NOT EXISTS service_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    number text NOT NULL,
    kind text NOT NULL DEFAULT 'corretiva',
    status text NOT NULL DEFAULT 'aberta',
    priority text NOT NULL DEFAULT 'normal',
    client_id uuid,
    client_name text NOT NULL,
    contact text,
    phone text,
    email text,
    site text,
    description text NOT NULL DEFAULT '',
    diagnosis text NOT NULL DEFAULT '',
    solution text NOT NULL DEFAULT '',
    technician text NOT NULL DEFAULT '',
    scheduled_at timestamptz,
    started_at timestamptz,
    finished_at timestamptz,
    labor_cents integer NOT NULL DEFAULT 0,
    items jsonb NOT NULL DEFAULT '[]'::jsonb,
    notes text NOT NULL DEFAULT '',
    client_signature text NOT NULL DEFAULT '',
    origin_proposal_id uuid,
    origin_proposal_number text,
    budget_proposal_id uuid,
    budget_proposal_number text,
    budget_total_cents integer NOT NULL DEFAULT 0,
    budget_issued_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
  )`,
];

/**
 * Cria as novas tabelas de forma idempotente, caso o deploy chegue antes da
 * execução manual do SQL. Nunca apaga dados.
 */
async function migrate(): Promise<boolean> {
  try {
    for (const sqlStatement of MIGRATIONS) {
      await db.execute(sql.raw(sqlStatement));
    }
    return true;
  } catch (error) {
    console.error("[schema] Não foi possível preparar as tabelas:", (error as Error)?.message);
    return false;
  }
}

export function ensureSchema(force = false): Promise<boolean> {
  const fresh = state.ok && Date.now() - state.at < TTL_MS;
  if (!force && fresh) return Promise.resolve(true);
  if (!state.promise) {
    state.promise = migrate()
      .then((ok) => {
        state.ok = ok;
        state.at = Date.now();
        state.promise = null;
        return ok;
      })
      .catch(() => {
        state.promise = null;
        return false;
      });
  }
  return state.promise;
}
