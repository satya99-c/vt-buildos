-- Create public.leads table so "Book a Demo" requests persist across devices
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null,
  location text default 'Inbound Web Enquiry',
  building_type text default 'VT BuildOS Demo',
  budget numeric default 0,
  stage text default '1. New Enquiries',
  source text default 'Book a Demo',
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;

-- Allow public demo submission inserts
drop policy if exists "leads_insert_public" on public.leads;
create policy "leads_insert_public" on public.leads
  for insert
  with check (true);

-- Allow reading leads (tighten to authenticated admins before public launch)
drop policy if exists "leads_select_all" on public.leads;
create policy "leads_select_all" on public.leads
  for select
  using (true);
