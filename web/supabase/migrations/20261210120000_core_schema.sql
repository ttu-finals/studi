-- Studi core schema: schools, profiles, documents, chunks, conversations, messages.
-- Every user-owned table has RLS keyed on (select auth.uid()).

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.document_type as enum ('pasco', 'handout', 'onepager', 'manual');
create type public.document_status as enum ('uploading', 'queued', 'processing', 'ready', 'failed');
create type public.message_role as enum ('user', 'assistant');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- schools (reference data, readable by everyone)
-- ---------------------------------------------------------------------------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text not null unique
);

alter table public.schools enable row level security;

create policy "Schools are readable by everyone"
  on public.schools for select
  to anon, authenticated
  using (true);

revoke insert, update, delete, truncate on public.schools from anon, authenticated;

insert into public.schools (name, short_name) values
  ('University of Ghana', 'UG'),
  ('Kwame Nkrumah University of Science and Technology', 'KNUST'),
  ('University of Cape Coast', 'UCC'),
  ('University of Education, Winneba', 'UEW'),
  ('Ashesi University', 'Ashesi'),
  ('Ghana Institute of Management and Public Administration', 'GIMPA'),
  ('University for Development Studies', 'UDS'),
  ('University of Mines and Technology', 'UMaT'),
  ('University of Energy and Natural Resources', 'UENR'),
  ('University of Health and Allied Sciences', 'UHAS'),
  ('C. K. Tedam University of Technology and Applied Sciences', 'CKT-UTAS'),
  ('Pentecost University', 'PU'),
  ('Central University', 'CU'),
  ('Akenten Appiah-Menka University', 'AAMUSTED'),
  ('Ghana Communication Technology University', 'GCTU')
on conflict (short_name) do nothing;

-- ---------------------------------------------------------------------------
-- profiles (one per auth user, created by trigger)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  school_id uuid references public.schools (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Rows come only from the sign-up trigger; users may change only these columns.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, school_id) on public.profiles to authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- documents
-- ---------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  type public.document_type not null,
  original_file_name text not null check (char_length(original_file_name) between 1 and 255),
  -- Storage paths are derived, so a client can never point a document at someone else's file.
  pdf_path text generated always as (user_id::text || '/' || id::text || '.pdf') stored,
  text_path text generated always as (user_id::text || '/' || id::text || '.txt') stored,
  status public.document_status not null default 'uploading',
  error text,
  chunk_count integer not null default 0 check (chunk_count >= 0),
  embedded_count integer not null default 0 check (embedded_count >= 0),
  embedding_model text,
  embedding_dims integer,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (id, user_id)
);

create index documents_user_created_idx on public.documents (user_id, created_at desc);
create index documents_pending_idx on public.documents (locked_until) where status = 'processing';

alter table public.documents enable row level security;

create policy "Users read their own documents"
  on public.documents for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create their own documents"
  on public.documents for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users rename their own documents"
  on public.documents for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users delete their own documents"
  on public.documents for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Status, counts and leases are written only by server-side ingestion (service role).
revoke all on public.documents from anon, authenticated;
grant select, delete on public.documents to authenticated;
grant insert (title, type, original_file_name) on public.documents to authenticated;
grant update (title) on public.documents to authenticated;

-- ---------------------------------------------------------------------------
-- document_chunks (written only by the service role)
-- ---------------------------------------------------------------------------
create table public.document_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  user_id uuid not null,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null,
  embedding extensions.halfvec(768),
  unique (document_id, chunk_index),
  foreign key (document_id, user_id) references public.documents (id, user_id) on delete cascade
);

create index document_chunks_embedding_idx
  on public.document_chunks
  using hnsw (embedding extensions.halfvec_cosine_ops);

create index document_chunks_pending_idx
  on public.document_chunks (document_id, chunk_index)
  where embedding is null;

create index document_chunks_user_idx on public.document_chunks (user_id);

alter table public.document_chunks enable row level security;

create policy "Users read their own chunks"
  on public.document_chunks for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.document_chunks from anon, authenticated;
grant select on public.document_chunks to authenticated;

-- ---------------------------------------------------------------------------
-- conversations
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) between 1 and 200),
  -- False once the user renames it, so auto-titling never overwrites their title.
  title_is_auto boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index conversations_user_updated_idx on public.conversations (user_id, updated_at desc);

alter table public.conversations enable row level security;

create policy "Users read their own conversations"
  on public.conversations for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create their own conversations"
  on public.conversations for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users update their own conversations"
  on public.conversations for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users delete their own conversations"
  on public.conversations for delete
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.conversations from anon, authenticated;
grant select, delete on public.conversations to authenticated;
grant insert (title, title_is_auto) on public.conversations to authenticated;
grant update (title, title_is_auto, updated_at) on public.conversations to authenticated;

create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------------
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null,
  user_id uuid not null default auth.uid(),
  role public.message_role not null,
  content text not null,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  -- A message can only belong to a conversation owned by the same user.
  foreign key (conversation_id, user_id) references public.conversations (id, user_id) on delete cascade
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index messages_user_created_idx on public.messages (user_id, created_at desc);

alter table public.messages enable row level security;

create policy "Users read their own messages"
  on public.messages for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create messages in their own conversations"
  on public.messages for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users delete their own messages"
  on public.messages for delete
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.messages from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (conversation_id, role, content, sources) on public.messages to authenticated;
