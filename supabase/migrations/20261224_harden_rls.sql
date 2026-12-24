-- Hardened RLS policies template for VT BuildOS before public launch.
-- Run this AFTER migrating frontend login to Supabase Auth (authenticated sessions).
-- Until then, keep existing policies active so the current anon-key client continues working.

-- 1. public.leads: public can INSERT demo requests; only authenticated users can read/manage
drop policy if exists "leads_select_all" on public.leads;
create policy "leads_select_authenticated" on public.leads
  for select
  to authenticated
  using (true);

drop policy if exists "leads_update_authenticated" on public.leads;
create policy "leads_update_authenticated" on public.leads
  for update
  to authenticated
  using (true)
  with check (true);

-- 2. public.site_tasks: restrict read/write to authenticated users once Auth is enforced
alter table if exists public.site_tasks enable row level security;
drop policy if exists "site_tasks_authenticated_all" on public.site_tasks;
create policy "site_tasks_authenticated_all" on public.site_tasks
  for all
  to authenticated
  using (true)
  with check (true);
