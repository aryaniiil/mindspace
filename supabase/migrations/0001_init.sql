-- MINDSPACE initial schema. Run with `supabase db push` or paste into the SQL editor.
create extension if not exists pgcrypto;

/* ---------------------------------------------------------------- profiles */
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  theme text not null default 'dark' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

/* ----------------------------------------------------------- conversations */
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  module text,
  mastery integer not null default 0 check (mastery between 0 and 100),
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

/* ---------------------------------------------------------------- messages */
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

/* ------------------------------------------------------------- user_memory */
create table if not exists public.user_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('preference', 'strength', 'weakness', 'topic', 'goal')),
  key text not null,
  value text not null,
  importance integer not null default 5 check (importance between 1 and 10),
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'rejected')),
  source text,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);

/* ------------------------------------------------------- learning_progress */
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  event_type text not null check (event_type in ('mcq', 'flashcard', 'topic_complete', 'lesson_view')),
  correct boolean,
  score numeric check (score between 0 and 100),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

/* ------------------------------------------------------------- assessments */
create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  headline text not null,
  understanding text not null default '',
  strengths jsonb not null default '[]'::jsonb,
  weaknesses jsonb not null default '[]'::jsonb,
  next_steps jsonb not null default '[]'::jsonb,
  mastery jsonb not null default '[]'::jsonb,
  proposed_updates jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

/* ----------------------------------------------------------------- indexes */
create index if not exists conversations_user_updated_idx on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index if not exists messages_user_idx on public.messages (user_id);
create index if not exists user_memory_user_idx on public.user_memory (user_id);
create index if not exists learning_progress_user_created_idx on public.learning_progress (user_id, created_at);
create index if not exists assessments_user_created_idx on public.assessments (user_id, created_at desc);

/* ---------------------------------------------------------- updated_at now */
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists conversations_touch on public.conversations;
create trigger conversations_touch before update on public.conversations
  for each row execute function public.touch_updated_at();
drop trigger if exists user_memory_touch on public.user_memory;
create trigger user_memory_touch before update on public.user_memory
  for each row execute function public.touch_updated_at();

/* ------------------------------------------------------- row level security */
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.user_memory enable row level security;
alter table public.learning_progress enable row level security;
alter table public.assessments enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare
  t text;
begin
  foreach t in array array['conversations', 'messages', 'user_memory', 'learning_progress', 'assessments'] loop
    execute format('drop policy if exists %I on public.%I', 'own_data_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      'own_data_all', t
    );
  end loop;
end $$;
