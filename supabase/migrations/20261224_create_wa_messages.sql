-- Short-term conversation memory for WhatsApp AI Agent (last 5 turns per phone)
create table if not exists public.wa_messages (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_wa_messages_phone_created
  on public.wa_messages (phone, created_at desc);

alter table public.wa_messages enable row level security;

drop policy if exists "wa_messages_service_rw" on public.wa_messages;
create policy "wa_messages_service_rw" on public.wa_messages
  for all
  using (true)
  with check (true);
