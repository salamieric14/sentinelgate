-- SentinelGate Production PostgreSQL / Supabase Schema with Row-Level Security (RLS)
-- Apply this migration when deploying with Supabase / PostgreSQL.

create type public.app_role as enum ('ADMIN', 'MANAGER', 'MEMBER');
create type public.project_status as enum ('ACTIVE', 'IN_REVIEW', 'COMPLETED', 'ON_HOLD');
create type public.invoice_status as enum ('PAID', 'PENDING', 'OVERDUE');
create type public.audit_severity as enum ('INFO', 'WARN', 'HIGH');

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role public.app_role not null default 'MEMBER',
  workspace_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  name text not null,
  client_name text not null,
  status public.project_status not null default 'ACTIVE',
  budget_usd integer not null check (budget_usd >= 0),
  owner_email text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  invoice_number text not null unique,
  client_name text not null,
  amount_usd integer not null check (amount_usd >= 0),
  status public.invoice_status not null default 'PENDING',
  due_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  resource text not null,
  severity public.audit_severity not null default 'INFO',
  ip_address text not null,
  details text not null,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security on every tenant table
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.invoices enable row level security;
alter table public.audit_logs enable row level security;

-- Workspace-scoped read policies
create policy "workspace members can read projects"
  on public.projects for select
  using (workspace_id = (select workspace_id from public.profiles where id = auth.uid()));

create policy "admins and managers can mutate projects"
  on public.projects for all
  using (
    workspace_id = (select workspace_id from public.profiles where id = auth.uid())
    and (select role from public.profiles where id = auth.uid()) in ('ADMIN', 'MANAGER')
  );

-- Immutable audit logs: insert allowed, updates/deletes denied
create policy "workspace members can read audit logs"
  on public.audit_logs for select
  using (workspace_id = (select workspace_id from public.profiles where id = auth.uid()));

create policy "authenticated actors can append audit logs"
  on public.audit_logs for insert
  with check (workspace_id = (select workspace_id from public.profiles where id = auth.uid()));
