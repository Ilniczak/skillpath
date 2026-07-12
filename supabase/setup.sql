-- SkillPath — konfiguracja bazy pod konta użytkowników.
-- Uruchom CAŁOŚĆ w Supabase: Dashboard → SQL Editor → New query → wklej → Run.

-- Zapisane kursy: pełny JSON ścieżki + postęp, przypięte do użytkownika.
create table if not exists public.saved_paths (
  id       text        not null,
  user_id  uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  skill    text        not null,
  summary  text        not null default '',
  data     jsonb       not null,
  watched  jsonb       not null default '[]'::jsonb,
  saved_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- RLS: każdy użytkownik widzi i modyfikuje wyłącznie własne wiersze.
alter table public.saved_paths enable row level security;

drop policy if exists "saved_paths_select_own" on public.saved_paths;
create policy "saved_paths_select_own"
  on public.saved_paths for select
  using (auth.uid() = user_id);

drop policy if exists "saved_paths_insert_own" on public.saved_paths;
create policy "saved_paths_insert_own"
  on public.saved_paths for insert
  with check (auth.uid() = user_id);

drop policy if exists "saved_paths_update_own" on public.saved_paths;
create policy "saved_paths_update_own"
  on public.saved_paths for update
  using (auth.uid() = user_id);

drop policy if exists "saved_paths_delete_own" on public.saved_paths;
create policy "saved_paths_delete_own"
  on public.saved_paths for delete
  using (auth.uid() = user_id);
