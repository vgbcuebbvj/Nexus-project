-- NEXUS Workspace Hub: Supabase Auth + user_id + RLS migration
-- Выполните этот скрипт целиком в Supabase Dashboard -> SQL Editor -> New query.
-- Внимание: скрипт безопасен для повторного запуска (идемпотентен).

-- ---------------------------------------------------------------------------
-- 1. Таблица workspace_notes (личные заметки каждого пользователя)
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_notes (
  id text primary key,
  workspace_key text not null default 'default',
  user_id uuid references auth.users(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.workspace_notes
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists idx_workspace_notes_user_id
  on public.workspace_notes (user_id);

create index if not exists idx_workspace_notes_user_created
  on public.workspace_notes (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 2. Таблица workspace_settings (виджеты, порядок, пресеты, размеры, карты, звук)
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_settings (
  workspace_key text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  selected_apps text[] not null default array['timer'::text, 'calc'::text, 'links'::text],
  widget_order text[] not null default array['timer'::text, 'calc'::text, 'links'::text, 'converter'::text, 'snippets'::text],
  ui_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workspace_settings
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.workspace_settings
  add column if not exists widget_order text[] not null default array['timer'::text, 'calc'::text, 'links'::text, 'converter'::text, 'snippets'::text];

alter table public.workspace_settings
  add column if not exists ui_config jsonb not null default '{}'::jsonb;

create index if not exists idx_workspace_settings_user_id
  on public.workspace_settings (user_id);

-- ---------------------------------------------------------------------------
-- 3. Таблица workspace_playlists (плейлисты Яндекс Музыки и Spotify)
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('yandex', 'spotify')),
  title text not null,
  embed_url text not null,
  content_type text not null default 'playlist',
  parsed_height integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_workspace_playlists_user_provider
  on public.workspace_playlists (user_id, provider, created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Триггер создания профиля в public.profiles при регистрации
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text,
  avatar_url text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  role text not null default 'user' check (role in ('user', 'admin')),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Права Data API (гости anon работают только с localStorage)
-- ---------------------------------------------------------------------------
revoke all on table public.workspace_notes from anon;
revoke all on table public.workspace_settings from anon;
revoke all on table public.workspace_playlists from anon;

grant select, insert, update, delete on table public.workspace_notes to authenticated;
grant select, insert, update, delete on table public.workspace_settings to authenticated;
grant select, insert, update, delete on table public.workspace_playlists to authenticated;
grant select, update on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Включение Row Level Security (RLS) и политики владения (auth.uid() = user_id)
-- ---------------------------------------------------------------------------
alter table public.workspace_notes enable row level security;
alter table public.workspace_settings enable row level security;
alter table public.workspace_playlists enable row level security;
alter table public.profiles enable row level security;

-- workspace_notes
drop policy if exists "workspace_notes_select_own" on public.workspace_notes;
create policy "workspace_notes_select_own" on public.workspace_notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "workspace_notes_insert_own" on public.workspace_notes;
create policy "workspace_notes_insert_own" on public.workspace_notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_notes_update_own" on public.workspace_notes;
create policy "workspace_notes_update_own" on public.workspace_notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_notes_delete_own" on public.workspace_notes;
create policy "workspace_notes_delete_own" on public.workspace_notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- workspace_settings
drop policy if exists "workspace_settings_select_own" on public.workspace_settings;
create policy "workspace_settings_select_own" on public.workspace_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "workspace_settings_insert_own" on public.workspace_settings;
create policy "workspace_settings_insert_own" on public.workspace_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_settings_update_own" on public.workspace_settings;
create policy "workspace_settings_update_own" on public.workspace_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_settings_delete_own" on public.workspace_settings;
create policy "workspace_settings_delete_own" on public.workspace_settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- workspace_playlists
drop policy if exists "workspace_playlists_select_own" on public.workspace_playlists;
create policy "workspace_playlists_select_own" on public.workspace_playlists
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "workspace_playlists_insert_own" on public.workspace_playlists;
create policy "workspace_playlists_insert_own" on public.workspace_playlists
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_playlists_update_own" on public.workspace_playlists;
create policy "workspace_playlists_update_own" on public.workspace_playlists
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "workspace_playlists_delete_own" on public.workspace_playlists;
create policy "workspace_playlists_delete_own" on public.workspace_playlists
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- profiles (пользователь читает и обновляет только свой профиль; plan/role/is_blocked не меняем с клиента)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- 7. Опционально: старые тестовые строки без user_id
-- ---------------------------------------------------------------------------
-- После включения RLS старые строки с user_id IS NULL станут недоступны с клиента.
-- При желании удалить их вручную:
--   delete from public.workspace_notes where user_id is null;
--   delete from public.workspace_settings where user_id is null;
