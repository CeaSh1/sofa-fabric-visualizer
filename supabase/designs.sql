-- Kumaş Dükkanı: kayıtlı tasarımlar
-- Supabase SQL Editor'da bir kez çalıştırın.
-- Google sağlayıcısını Authentication > Providers > Google üzerinden açın.
-- Authentication > URL Configuration içine site adresini ekleyin:
--   http://localhost:3000
--   https://siteniz.vercel.app
--   https://localhost
--   capacitor://localhost

create table if not exists public.designs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  fabric_id text not null default '',
  scene jsonb not null,
  image text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists designs_user_updated
  on public.designs (user_id, updated_at desc);

alter table public.designs enable row level security;

drop policy if exists "designs select own" on public.designs;
drop policy if exists "designs insert own" on public.designs;
drop policy if exists "designs update own" on public.designs;
drop policy if exists "designs delete own" on public.designs;

create policy "designs select own"
  on public.designs for select
  to authenticated
  using (auth.uid() = user_id);

create policy "designs insert own"
  on public.designs for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "designs update own"
  on public.designs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "designs delete own"
  on public.designs for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.designs to authenticated;
