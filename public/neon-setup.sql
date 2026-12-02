-- =====================================================================
--  Cipriano Tech & Security · Propostas & CRM
--  Script de preparação do PostgreSQL (Neon / Vercel)
--  Idempotente: cria tabelas e campos sem apagar registros.
-- =====================================================================

create table if not exists settings (
  id serial primary key,
  brand_name text not null default 'Cipriano Tech & Security',
  legal_name text not null default 'CIPRIANO TECNOLOGIA E SEGURANCA LTDA',
  tagline text not null default 'Projetos, instalação e manutenção de sistemas eletrônicos de segurança',
  technical_manager text not null default 'Gabriel Cipriano',
  manager_role text not null default 'Diretor Técnico',
  crea text not null default 'CREA-SP',
  cnpj text not null default '00.000.000/0001-00',
  whatsapp text not null default '(12) 99999-9999',
  phone text not null default '(12) 3206-7623',
  email text not null default 'contato@ciprianotech.com.br',
  site text not null default 'www.ciprianotech.com.br',
  address text not null default 'São José dos Campos · SP',
  business_hours text not null default 'Comercial seg–sex 8h–18h · Suporte técnico sob contrato',
  default_validity_days integer not null default 15,
  payment_terms text not null default 'Entrada na assinatura e parcelamento no cartão (1 a 60×). O restante é pago na entrega técnica.',
  delivery_term text not null default 'Até 15 dias corridos após a assinatura e liberação de acesso.',
  warranty text not null default '12 meses contra defeitos de fabricação e instalação, conforme cláusula de garantia.',
  gemini_api_key text,
  gemini_models jsonb not null default '["gemini-2.5-flash","gemini-2.5-pro","gemini-2.0-flash","gemini-1.5-flash","gemini-2.5-flash-lite"]'::jsonb,
  openai_key text,
  openai_base_url text,
  openai_model text,
  updated_at timestamp not null default now()
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  cnpj text,
  contact_name text,
  phone text,
  email text,
  city text,
  state text,
  address text,
  notes text,
  created_at timestamp not null default now()
);

create table if not exists catalog_items (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  description text not null,
  brand text,
  segment text,
  category text,
  unit text not null default 'UN',
  supplier text,
  spec text,
  bdi numeric not null default 0,
  cost_price numeric not null default 0,
  sale_price numeric not null default 0,
  image_url text,
  active boolean not null default true,
  created_at timestamp not null default now()
);

create table if not exists proposals (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  client_id uuid not null references clients(id) on delete cascade,
  client_name text not null,
  contact_name text,
  client_segment text,
  type text not null default 'completa',
  stage text not null default 'novo',
  status text not null default 'ativo',
  lost_reason text,
  value numeric not null default 0,
  monthly_value numeric not null default 0,
  discount numeric not null default 0,
  equipment_total numeric not null default 0,
  issue_date date not null,
  valid_until date not null,
  validity_days integer not null default 15,
  next_action text,
  next_action_due timestamp,
  last_activity_at timestamp,
  location text,
  priority text not null default 'normal',
  briefing text,
  include_art boolean not null default false,
  include_comodato boolean not null default false,
  payment_entry_percent integer not null default 40,
  installments integer not null default 12,
  misc_percent numeric not null default 6,
  infra_percent numeric not null default 8,
  margin_percent numeric not null default 18,
  labor_value numeric not null default 0,
  cameras integer not null default 0,
  doors integer not null default 0,
  perimeter numeric not null default 0,
  segment text,
  tags jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  blocks jsonb not null default '[]'::jsonb,
  revision text not null default 'R01',
  duplicated_from_id uuid,
  os_id uuid,
  created_at timestamp not null default now(),
  updated_at timestamp not null default now()
);

create table if not exists follow_ups (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals(id) on delete cascade,
  title text not null,
  detail text,
  due_at timestamp not null,
  done_at timestamp,
  created_at timestamp not null default now()
);

create table if not exists contracts (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid references proposals(id) on delete set null,
  client_id uuid references clients(id) on delete set null,
  kind text not null default 'fornecimento',
  title text not null,
  object text,
  monthly_value numeric not null default 0,
  index_code text not null default 'IPCA',
  start_date date,
  next_adjustment date,
  status text not null default 'rascunho',
  document jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamp not null default now()
);

create table if not exists service_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  proposal_id uuid references proposals(id) on delete set null,
  budget_proposal_id uuid,
  client_id uuid references clients(id) on delete set null,
  client_name text not null,
  contact_name text,
  phone text,
  email text,
  location text,
  technician text,
  kind text not null default 'instalacao',
  priority text not null default 'normal',
  status text not null default 'aberta',
  scheduled_at timestamp,
  started_at timestamp,
  finished_at timestamp,
  request text,
  diagnosis text,
  solution text,
  labor_value numeric not null default 0,
  parts_value numeric not null default 0,
  items jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamp not null default now(),
  updated_at timestamp not null default now()
);

create table if not exists index_observations (
  id serial primary key,
  index_code text not null,
  reference_month text not null,
  value numeric not null,
  source text not null default 'BCB/SGS',
  preview boolean not null default false,
  saved_at timestamp not null default now()
);

create index if not exists proposals_stage_idx on proposals (stage);
create index if not exists proposals_client_idx on proposals (client_id);
create index if not exists follow_ups_proposal_idx on follow_ups (proposal_id);
create index if not exists index_obs_code_month_idx on index_observations (index_code, reference_month);

-- Garante a linha de identidade mesmo em bancos já existentes.
insert into settings (id) select 1 where not exists (select 1 from settings);
