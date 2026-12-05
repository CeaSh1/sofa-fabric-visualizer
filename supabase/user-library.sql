-- Kumaş Dükkanı: kullanıcının kendi kumaşları ve koltuk görselleri
-- supabase/designs.sql dosyasından sonra, SQL Editor'da bir kez çalıştırın.
-- Ek ortam değişkeni yok. Giriş yapan kullanıcı yalnız kendi satırını görür.
-- Görseller küçültülmüş data URL olarak satırda durur. Ayrı Storage kovası gerekmez.

create table if not exists public.user_fabrics (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_sofas (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  image text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists user_fabrics_user_updated
  on public.user_fabrics (user_id, updated_at desc);

create index if not exists user_sofas_user_updated
  on public.user_sofas (user_id, updated_at desc);

alter table public.user_fabrics enable row level security;
alter table public.user_sofas enable row level security;

drop policy if exists "user fabrics select own" on public.user_fabrics;
drop policy if exists "user fabrics insert own" on public.user_fabrics;
drop policy if exists "user fabrics update own" on public.user_fabrics;
drop policy if exists "user fabrics delete own" on public.user_fabrics;

create policy "user fabrics select own"
  on public.user_fabrics for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user fabrics insert own"
  on public.user_fabrics for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user fabrics update own"
  on public.user_fabrics for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user fabrics delete own"
  on public.user_fabrics for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user sofas select own" on public.user_sofas;
drop policy if exists "user sofas insert own" on public.user_sofas;
drop policy if exists "user sofas update own" on public.user_sofas;
drop policy if exists "user sofas delete own" on public.user_sofas;

create policy "user sofas select own"
  on public.user_sofas for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user sofas insert own"
  on public.user_sofas for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user sofas update own"
  on public.user_sofas for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user sofas delete own"
  on public.user_sofas for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_fabrics to authenticated;
grant select, insert, update, delete on public.user_sofas to authenticated;
