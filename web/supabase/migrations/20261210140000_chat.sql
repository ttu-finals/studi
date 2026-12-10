-- Retrieval and chat: vector search under RLS, and a per-user chat quota.

-- ---------------------------------------------------------------------------
-- match_chunks: nearest passages to a query embedding, among the caller's own documents.
-- SECURITY INVOKER, so RLS on document_chunks/documents limits results to the signed-in user.
-- iterative_scan keeps the HNSW index returning enough rows when RLS filters most of them
-- out (otherwise a 40-row index scan can come back nearly empty for a user with few chunks).
-- relaxed_order can return rows slightly out of order, so the outer query re-sorts.
-- ---------------------------------------------------------------------------

-- Load pgvector's library in this session so its hnsw.* settings are defined; otherwise
-- "set hnsw.iterative_scan" below is an unknown parameter the postgres role may not set.
select '[1]'::extensions.halfvec;

create function public.match_chunks(
  query_embedding extensions.halfvec(768),
  match_count integer default 8,
  document_ids uuid[] default null
)
returns table (
  id bigint,
  document_id uuid,
  chunk_index integer,
  content text,
  title text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
set hnsw.iterative_scan = 'relaxed_order'
as $$
  with nearest as materialized (
    select c.id, c.document_id, c.chunk_index, c.content,
           c.embedding operator(extensions.<=>) query_embedding as distance
    from public.document_chunks c
    where c.embedding is not null
      and (document_ids is null or c.document_id = any (document_ids))
    order by c.embedding operator(extensions.<=>) query_embedding
    limit least(greatest(match_count, 1), 50)
  )
  select n.id, n.document_id, n.chunk_index, n.content, d.title, 1 - n.distance
  from nearest n
  join public.documents d on d.id = n.document_id
  order by n.distance;
$$;

revoke execute on function public.match_chunks(extensions.halfvec, integer, uuid[]) from public, anon;
grant execute on function public.match_chunks(extensions.halfvec, integer, uuid[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Chat quota: 20 questions per user per 10 minutes.
-- Counted in its own table (not messages), because users can delete their messages.
-- ---------------------------------------------------------------------------
create table public.chat_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index chat_requests_user_created_idx on public.chat_requests (user_id, created_at desc);

alter table public.chat_requests enable row level security;
-- No policies: only the function below touches this table.
revoke all on public.chat_requests from anon, authenticated;

-- Records one question for the caller if they are under the limit. Limits are fixed here,
-- not parameters, because users can call this function directly.
create function public.consume_chat_quota()
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_limit constant integer := 20;
  v_window constant interval := interval '10 minutes';
  v_count integer;
  v_oldest timestamptz;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Serialize per user so parallel requests can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended('chat_quota:' || v_user::text, 0));

  select count(*), min(r.created_at) into v_count, v_oldest
  from (
    select q.created_at from public.chat_requests q
    where q.user_id = v_user and q.created_at > now() - v_window
    order by q.created_at desc
    limit v_limit
  ) r;

  if v_count >= v_limit then
    return query select false, greatest(1, ceil(extract(epoch from (v_oldest + v_window - now()))))::integer;
    return;
  end if;

  insert into public.chat_requests (user_id) values (v_user);
  delete from public.chat_requests where user_id = v_user and created_at < now() - interval '1 day';
  return query select true, 0;
end;
$$;

revoke execute on function public.consume_chat_quota() from public, anon;
grant execute on function public.consume_chat_quota() to authenticated;
