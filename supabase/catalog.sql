-- Kumaş Dükkanı: mağaza kataloğu
-- Supabase SQL Editor'da bir kez çalıştırın.
-- Yazma yalnızca sunucudaki service role anahtarıyla yapılır.
-- Okuma herkese açıktır; böylece vitrin yönetici kaydını görür.

create table if not exists public.catalog_fabrics (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.catalog_sofas (
  id text primary key,
  name text not null,
  shape text not null default 'modern',
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.catalog_fabrics enable row level security;
alter table public.catalog_sofas enable row level security;

drop policy if exists "catalog fabrics read" on public.catalog_fabrics;
drop policy if exists "catalog sofas read" on public.catalog_sofas;

create policy "catalog fabrics read"
  on public.catalog_fabrics for select
  to anon, authenticated
  using (true);

create policy "catalog sofas read"
  on public.catalog_sofas for select
  to anon, authenticated
  using (true);

grant select on public.catalog_fabrics to anon, authenticated;
grant select on public.catalog_sofas to anon, authenticated;
