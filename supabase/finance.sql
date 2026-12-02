-- Private finance ledger for the admin desk.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- The public site cannot read or write these tables.

create table if not exists public.finance_projects (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create unique index if not exists finance_projects_name_idx on public.finance_projects (lower(name));

create table if not exists public.finance_entries (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references public.finance_projects (id) on delete cascade,
  kind        text not null check (kind in ('income', 'expense')),
  amount      numeric(14, 2) not null check (amount > 0),
  occurred_on date not null,
  project     text not null default '',
  category    text not null default '',
  note        text not null default '',
  created_at  timestamptz not null default now()
);

alter table public.finance_entries
  add column if not exists project_id uuid references public.finance_projects (id) on delete cascade;

create index if not exists finance_entries_project_idx on public.finance_entries (project_id, occurred_on desc);

alter table public.finance_projects enable row level security;
alter table public.finance_entries enable row level security;

revoke all on table public.finance_projects from anon, authenticated;
revoke all on table public.finance_entries from anon, authenticated;

create table if not exists public.finance_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(trim(name)) between 1 and 80),
  amount     numeric(14, 2) not null check (amount > 0),
  started_on date not null,
  ended_on   date,
  note       text not null default '',
  created_at timestamptz not null default now()
);

alter table public.finance_subscriptions enable row level security;
revoke all on table public.finance_subscriptions from anon, authenticated;
