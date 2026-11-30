-- Lingo Diary, Fase 3: listening e conversa com a IA.
-- Rode este arquivo uma vez no Supabase: SQL Editor > New query > cole > Run.

-- Cada vez que a pessoa confere um exercício de listening.
create table if not exists public.listening_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null,
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  mode text not null check (mode in ('dictation', 'comprehension')),
  answer text not null default '',
  score int check (score between 0 and 100),
  created_at timestamptz not null default now()
);

-- Conversas terminadas, com o resumo de correções da IA.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic text not null,
  level text check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  messages jsonb not null default '[]'::jsonb,
  summary jsonb,
  created_at timestamptz not null default now()
);

create index if not exists listening_attempts_user_created on public.listening_attempts (user_id, created_at desc);
create index if not exists conversations_user_created on public.conversations (user_id, created_at desc);

alter table public.listening_attempts enable row level security;
alter table public.conversations enable row level security;

-- Cada pessoa só vê e altera o que é dela.
drop policy if exists "listening_own" on public.listening_attempts;
create policy "listening_own" on public.listening_attempts
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "conversations_own" on public.conversations;
create policy "conversations_own" on public.conversations
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
