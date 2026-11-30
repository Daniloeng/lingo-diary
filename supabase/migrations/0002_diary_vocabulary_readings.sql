-- Lingo Diary, Fase 2: diário, vocabulário pessoal e leituras geradas pela IA.
-- Rode este arquivo uma vez no Supabase: SQL Editor > New query > cole > Run.

-- Uma página de diário por pessoa e por dia.
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  content text not null default '',
  feedback jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

-- Palavras salvas no Diário e nas Leituras.
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term text not null check (char_length(term) between 1 and 80),
  translation text,
  meaning text,
  ipa text,
  example text,
  source text not null default 'reading' check (source in ('diary', 'reading', 'manual')),
  created_at timestamptz not null default now(),
  unique (user_id, term)
);

-- Textos que a IA gerou para cada pessoa.
create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  kind text not null check (kind in ('text', 'article', 'book')),
  title text not null,
  body text not null,
  questions jsonb not null default '[]'::jsonb,
  topic text,
  created_at timestamptz not null default now()
);

create index if not exists diary_entries_user_date on public.diary_entries (user_id, entry_date desc);
create index if not exists vocabulary_user_created on public.vocabulary (user_id, created_at desc);
create index if not exists readings_user_level on public.readings (user_id, level, created_at desc);

alter table public.diary_entries enable row level security;
alter table public.vocabulary enable row level security;
alter table public.readings enable row level security;

-- Cada pessoa só vê e altera o que é dela.
drop policy if exists "diary_own" on public.diary_entries;
create policy "diary_own" on public.diary_entries
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "vocabulary_own" on public.vocabulary;
create policy "vocabulary_own" on public.vocabulary
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "readings_own" on public.readings;
create policy "readings_own" on public.readings
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop trigger if exists diary_touch_updated_at on public.diary_entries;
create trigger diary_touch_updated_at
  before update on public.diary_entries
  for each row execute function public.touch_updated_at();
