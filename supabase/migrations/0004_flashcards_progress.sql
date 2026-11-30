-- Lingo Diary, Fase 4: flashcards com repetição espaçada, progresso e meta diária.
-- Rode este arquivo uma vez no Supabase: SQL Editor > New query > cole > Run.

-- Agenda de revisão de cada palavra do vocabulário (repetição espaçada).
alter table public.vocabulary
  add column if not exists due_at timestamptz not null default now(),
  add column if not exists interval_days real not null default 0,
  add column if not exists ease real not null default 2.5,
  add column if not exists reps int not null default 0,
  add column if not exists lapses int not null default 0,
  add column if not exists last_reviewed_at timestamptz;

create index if not exists vocabulary_user_due on public.vocabulary (user_id, due_at);

-- Meta diária: quantas atividades por dia.
alter table public.profiles
  add column if not exists daily_goal int check (daily_goal between 1 and 20);

-- Uma linha por atividade feita no dia (no fuso da pessoa), sem repetir.
create table if not exists public.study_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('diary', 'reading', 'listening', 'conversation', 'review', 'placement')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, day, kind, ref)
);

create index if not exists study_log_user_day on public.study_log (user_id, day desc);

alter table public.study_log enable row level security;

drop policy if exists "study_log_own" on public.study_log;
create policy "study_log_own" on public.study_log
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
