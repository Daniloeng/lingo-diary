-- Lingo Diary: atividade "Descrever imagens".
-- Rode este arquivo uma vez no Supabase: SQL Editor > New query > cole > Run.

-- Cada descrição de imagem conferida pela IA.
create table if not exists public.describe_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scene_id text not null,
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  answer text not null default '',
  score int check (score between 0 and 100),
  feedback jsonb,
  created_at timestamptz not null default now()
);

create index if not exists describe_attempts_user_created on public.describe_attempts (user_id, created_at desc);

alter table public.describe_attempts enable row level security;

drop policy if exists "describe_attempts_own" on public.describe_attempts;
create policy "describe_attempts_own" on public.describe_attempts
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- A descrição de imagem conta para a meta diária.
alter table public.study_log drop constraint if exists study_log_kind_check;
alter table public.study_log add constraint study_log_kind_check
  check (kind in ('diary', 'reading', 'listening', 'conversation', 'review', 'placement', 'describe'));
