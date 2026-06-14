-- Rode este arquivo no Supabase em: SQL Editor > New query > Run.
-- Ele NÃO altera sua tabela public."Modified Leads Status".

create table if not exists public.kommo_pipeline_status_cache (
  id uuid primary key default gen_random_uuid(),

  account_id text not null,

  pipeline_id text not null,
  pipeline_name text not null,
  pipeline_sort int null,
  pipeline_is_active boolean default true,

  status_id text not null,
  status_name text not null,
  status_sort int null,
  status_color text null,
  status_is_active boolean default true,

  synced_at timestamptz default now(),

  unique (account_id, pipeline_id, status_id)
);

create table if not exists public.kommo_status_transition_rules (
  id uuid primary key default gen_random_uuid(),

  account_id text not null,

  from_pipeline_id text not null,
  from_status_id text not null,

  to_pipeline_id text not null,
  to_status_id text not null,

  active boolean default true,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  unique (
    account_id,
    from_pipeline_id,
    from_status_id,
    to_pipeline_id,
    to_status_id
  )
);

create table if not exists public.kommo_status_blocked_attempts (
  id uuid primary key default gen_random_uuid(),

  account_id text not null,

  lead_id text null,
  lead_name text null,

  user_id text null,
  user_name text null,

  from_pipeline_id text null,
  from_status_id text null,

  attempted_pipeline_id text null,
  attempted_status_id text null,

  allowed_destinations jsonb null,

  source text null,
  reason text null,

  created_at timestamptz default now()
);

create table if not exists public.kommo_status_guard_settings (
  account_id text primary key,

  permissive_mode boolean default true,
  enforce_admins boolean default true,
  block_external_api boolean default false,

  last_sync_at timestamptz null,
  last_sync_error text null,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Para OAuth. Se você usar long-lived token, esta tabela pode ficar vazia.
create table if not exists public.kommo_oauth_tokens (
  account_id text primary key,

  access_token text not null,
  refresh_token text null,
  token_type text default 'Bearer',
  expires_at timestamptz null,
  raw_response jsonb null,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_kommo_cache_account on public.kommo_pipeline_status_cache (account_id);
create index if not exists idx_kommo_rules_from on public.kommo_status_transition_rules (account_id, from_pipeline_id, from_status_id);
create index if not exists idx_kommo_blocked_account_created on public.kommo_status_blocked_attempts (account_id, created_at desc);
