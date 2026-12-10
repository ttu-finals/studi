-- Resumable ingestion: chunk storage, leased batch embedding, Realtime status, pg_cron tick.
-- All functions here are for server-side code using the secret key (service_role) only.

-- ---------------------------------------------------------------------------
-- Write a document's chunks (in slices, so large documents fit in a request)
-- ---------------------------------------------------------------------------
create function public.write_document_chunks(p_document_id uuid, p_chunks text[], p_offset integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  select user_id into v_user_id from public.documents where id = p_document_id for update;
  if v_user_id is null then
    raise exception 'document % not found', p_document_id using errcode = 'P0002';
  end if;

  -- The first slice replaces anything left from an earlier attempt.
  if p_offset = 0 then
    delete from public.document_chunks where document_id = p_document_id;
  end if;

  insert into public.document_chunks (document_id, user_id, chunk_index, content)
  select p_document_id, v_user_id, p_offset + t.ord - 1, t.content
  from unnest(p_chunks) with ordinality as t(content, ord);
end;
$$;

-- Marks chunking finished: the document is queued for embedding.
create function public.queue_document(p_document_id uuid, p_model text, p_dims integer)
returns void
language sql
set search_path = ''
as $$
  update public.documents d
  set status = 'queued',
      chunk_count = (select count(*) from public.document_chunks c where c.document_id = d.id),
      embedded_count = 0,
      embedding_model = p_model,
      embedding_dims = p_dims,
      error = null,
      locked_until = null,
      processed_at = null
  where d.id = p_document_id;
$$;

-- ---------------------------------------------------------------------------
-- Leases: one runner per document at a time
-- ---------------------------------------------------------------------------
create function public.claim_document(p_document_id uuid default null, p_lease_seconds integer default 300)
returns table (id uuid, user_id uuid, title text, embedding_model text, embedding_dims integer)
language sql
set search_path = ''
as $$
  update public.documents d
  set status = 'processing',
      locked_until = now() + make_interval(secs => p_lease_seconds)
  where d.id = (
    select c.id
    from public.documents c
    where c.status in ('queued', 'processing')
      and (c.locked_until is null or c.locked_until < now())
      and (p_document_id is null or c.id = p_document_id)
    order by c.created_at
    limit 1
    for update skip locked
  )
  returning d.id, d.user_id, d.title, d.embedding_model, d.embedding_dims;
$$;

-- Saves a batch of embeddings, extends the lease, and marks the document ready when done.
-- p_rows: [{"id": 123, "embedding": [0.1, ...]}, ...]
create function public.save_chunk_embeddings(
  p_document_id uuid,
  p_rows jsonb,
  p_lease_seconds integer default 300
)
returns table (embedded_count integer, chunk_count integer, done boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_embedded integer;
  v_total integer;
begin
  update public.document_chunks c
  set embedding = (r.embedding::text)::extensions.halfvec
  from jsonb_to_recordset(p_rows) as r(id bigint, embedding jsonb)
  where c.id = r.id and c.document_id = p_document_id;

  select count(*) filter (where c.embedding is not null), count(*)
  into v_embedded, v_total
  from public.document_chunks c
  where c.document_id = p_document_id;

  update public.documents d
  set embedded_count = v_embedded,
      chunk_count = v_total,
      status = case when v_embedded = v_total then 'ready'::public.document_status else d.status end,
      processed_at = case when v_embedded = v_total then now() else d.processed_at end,
      locked_until = case when v_embedded = v_total then null else now() + make_interval(secs => p_lease_seconds) end
  where d.id = p_document_id;

  return query select v_embedded, v_total, v_embedded = v_total;
end;
$$;

-- Gives up the lease; the document is picked up again after p_delay_seconds.
create function public.release_document(p_document_id uuid, p_delay_seconds integer default 0)
returns void
language sql
set search_path = ''
as $$
  update public.documents
  set locked_until = case when p_delay_seconds > 0 then now() + make_interval(secs => p_delay_seconds) end
  where id = p_document_id and status = 'processing';
$$;

create function public.fail_document(p_document_id uuid, p_error text)
returns void
language sql
set search_path = ''
as $$
  update public.documents
  set status = 'failed', error = p_error, locked_until = null, processed_at = now()
  where id = p_document_id;
$$;

revoke execute on function
  public.write_document_chunks(uuid, text[], integer),
  public.queue_document(uuid, text, integer),
  public.claim_document(uuid, integer),
  public.save_chunk_embeddings(uuid, jsonb, integer),
  public.release_document(uuid, integer),
  public.fail_document(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.write_document_chunks(uuid, text[], integer),
  public.queue_document(uuid, text, integer),
  public.claim_document(uuid, integer),
  public.save_chunk_embeddings(uuid, jsonb, integer),
  public.release_document(uuid, integer),
  public.fail_document(uuid, text)
to service_role;

-- ---------------------------------------------------------------------------
-- Realtime: the documents page follows status and progress (RLS applies)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'documents'
  ) then
    alter publication supabase_realtime add table public.documents;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Every-minute tick: pg_cron → pg_net → POST {ingest_tick_url} with the cron secret.
-- Secrets live in Vault (set per environment, never in migrations):
--   select vault.create_secret('https://<app>/api/ingest/tick', 'ingest_tick_url');
--   select vault.create_secret('<CRON_SECRET>', 'cron_secret');
-- ---------------------------------------------------------------------------
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create function public.kick_ingestion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- Only call the app when there is work, so idle projects make no requests.
  if not exists (
    select 1 from public.documents
    where status in ('queued', 'processing')
      and (locked_until is null or locked_until < now())
  ) then
    return;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'ingest_tick_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    raise warning 'kick_ingestion: vault secrets ingest_tick_url / cron_secret are not set';
    return;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000
  );
end;
$$;

revoke execute on function public.kick_ingestion() from public, anon, authenticated;

select cron.schedule('ingest-tick', '* * * * *', 'select public.kick_ingestion()');
