-- Quotations for the admin Finance desk (behind the finance password).
-- Run once in Supabase → SQL Editor. Safe to run again.
-- The public site cannot read or write any of these tables.

-- 1) Editable company settings shown on every quotation (one row)
create table if not exists public.quotation_settings (
  id               smallint primary key default 1 check (id = 1),
  trade_license_no text not null default '',
  bin_no           text not null default '',
  signatory_name   text not null default '',
  signatory_title  text not null default '',
  validity_days    integer not null default 30 check (validity_days between 1 and 365),
  terms            text not null default
    'Prices are quoted in Bangladeshi Taka (BDT) unless stated otherwise.' || chr(10) ||
    'VAT and AIT are applied as shown above, as per government regulations.' || chr(10) ||
    'Payment: 50% advance with the work order; the balance on delivery or completion.' || chr(10) ||
    'Delivery or completion time will be confirmed with the work order.' || chr(10) ||
    'Warranty as per the manufacturer''s terms, where applicable.' || chr(10) ||
    'Any work or items outside this quotation will be quoted separately.',
  footer_note      text not null default 'Thank you for considering Offspring Solutions.',
  updated_at       timestamptz not null default now()
);
insert into public.quotation_settings (id) values (1) on conflict (id) do nothing;

-- Which design the quotation document uses (see src/components/quotation/templates.ts)
alter table public.quotation_settings add column if not exists template text not null default 'classic';

-- 2) Automatic quotation numbers: OS-2026-0001, restarting each year (Dhaka time)
create table if not exists public.quotation_counters (
  year integer primary key,
  last integer not null default 0
);

create or replace function public.next_quotation_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  y integer := extract(year from (now() at time zone 'Asia/Dhaka'))::integer;
  n integer;
begin
  insert into public.quotation_counters (year, last) values (y, 1)
  on conflict (year) do update set last = public.quotation_counters.last + 1
  returning last into n;
  return 'OS-' || y || '-' || lpad(n::text, 4, '0');
end;
$$;

-- 3) Quotations (line items are stored as a JSON list on each quotation)
create table if not exists public.quotations (
  id              uuid primary key default gen_random_uuid(),
  number          text not null unique,
  status          text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'rejected')),
  issue_date      date not null default ((now() at time zone 'Asia/Dhaka')::date),
  valid_until     date,
  currency        text not null default 'BDT' check (currency in ('BDT', 'USD')),
  client_company  text not null default '',
  client_contact  text not null default '',
  client_phone    text not null default '',
  client_email    text not null default '',
  client_address  text not null default '',
  subject         text not null default '',
  items           jsonb not null default '[]'::jsonb,
  discount        numeric(14, 2) not null default 0 check (discount >= 0),
  vat_percent     numeric(5, 2) not null default 0 check (vat_percent between 0 and 100),
  ait_percent     numeric(5, 2) not null default 0 check (ait_percent between 0 and 100),
  terms           text not null default '',
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists quotations_created_idx on public.quotations (created_at desc);

-- 4) Lock everything down: only the server (secret key) can use these
alter table public.quotation_settings enable row level security;
alter table public.quotation_counters enable row level security;
alter table public.quotations enable row level security;

revoke all on table public.quotation_settings from anon, authenticated;
revoke all on table public.quotation_counters from anon, authenticated;
revoke all on table public.quotations from anon, authenticated;

revoke all on function public.next_quotation_number() from public, anon, authenticated;
grant execute on function public.next_quotation_number() to service_role;
