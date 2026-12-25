-- Extensions
create extension if not exists pgcrypto;

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. Threads (conversations)
create table if not exists public.threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  school_id uuid references public.schools (id) on delete set null,
  title text not null default 'Untitled thread' check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  share_slug text unique check (share_slug ~ '^[A-Za-z0-9_-]{12,64}$'),
  is_public boolean not null default false,
  share_revoked_at timestamptz,
  offline_pinned boolean not null default false,
  last_synced_at timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists threads_user_updated_idx
  on public.threads (user_id, updated_at desc);

create index if not exists threads_public_slug_idx
  on public.threads (share_slug)
  where is_public = true and share_revoked_at is null;

create trigger trg_threads_updated_at
before update on public.threads
for each row
execute function public.set_updated_at();

-- 2. Sources attached to a thread (uploads: pdf/docs/slides/images, or links: web/articles/social)
create table if not exists public.thread_sources (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('file', 'link')),
  title text not null check (char_length(trim(title)) > 0),
  storage_bucket text,
  storage_path text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  source_url text,
  source_domain text,
  extract_status text not null default 'queued' check (extract_status in ('queued', 'processing', 'ready', 'failed')),
  extract_error text,
  extracted_excerpt text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint thread_sources_payload_check check (
    (kind = 'file' and storage_path is not null and source_url is null)
    or
    (kind = 'link' and source_url is not null and storage_path is null)
  )
);

create index if not exists thread_sources_thread_idx
  on public.thread_sources (thread_id, created_at desc);

create trigger trg_thread_sources_updated_at
before update on public.thread_sources
for each row
execute function public.set_updated_at();

-- 3. Messages inside a thread
create table if not exists public.thread_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  client_mutation_id text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (thread_id, client_mutation_id)
);

create index if not exists thread_messages_thread_created_idx
  on public.thread_messages (thread_id, created_at asc);

-- Keep thread.updated_at fresh whenever a message is inserted
create or replace function public.touch_thread_on_message()
returns trigger
language plpgsql
as $$
begin
  update public.threads
     set updated_at = timezone('utc', now())
   where id = new.thread_id;
  return new;
end;
$$;

create trigger trg_thread_messages_touch_thread
after insert on public.thread_messages
for each row
execute function public.touch_thread_on_message();