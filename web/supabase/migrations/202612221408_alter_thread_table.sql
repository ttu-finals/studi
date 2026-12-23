alter table public.threads enable row level security;
alter table public.thread_sources enable row level security;
alter table public.thread_messages enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.threads to authenticated;
grant select, insert, update, delete on public.thread_sources to authenticated;
grant select, insert, update, delete on public.thread_messages to authenticated;

-- threads policies
create policy "threads_select_own"
on public.threads for select to authenticated
using (auth.uid() = user_id);

create policy "threads_insert_own"
on public.threads for insert to authenticated
with check (auth.uid() = user_id);

create policy "threads_update_own"
on public.threads for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "threads_delete_own"
on public.threads for delete to authenticated
using (auth.uid() = user_id);

-- thread_sources policies
create policy "thread_sources_select_own"
on public.thread_sources for select to authenticated
using (auth.uid() = user_id);

create policy "thread_sources_insert_own"
on public.thread_sources for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.threads t
    where t.id = thread_id and t.user_id = auth.uid()
  )
);

create policy "thread_sources_update_own"
on public.thread_sources for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "thread_sources_delete_own"
on public.thread_sources for delete to authenticated
using (auth.uid() = user_id);

-- thread_messages policies
create policy "thread_messages_select_own"
on public.thread_messages for select to authenticated
using (auth.uid() = user_id);

create policy "thread_messages_insert_own"
on public.thread_messages for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.threads t
    where t.id = thread_id and t.user_id = auth.uid()
  )
);

create policy "thread_messages_delete_own"
on public.thread_messages for delete to authenticated
using (auth.uid() = user_id);

-- Safe read-only RPC for /s/[slug] (no user_id or storage_path leaked)
create or replace function public.get_shared_thread(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread record;
  v_sources jsonb;
  v_messages jsonb;
begin
  select id, title, created_at, updated_at
    into v_thread
    from public.threads
   where share_slug = p_slug
     and is_public = true
     and share_revoked_at is null;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'kind', s.kind,
    'title', s.title,
    'source_url', s.source_url,
    'source_domain', s.source_domain,
    'mime_type', s.mime_type,
    'extract_status', s.extract_status
  ) order by s.created_at asc), '[]'::jsonb)
    into v_sources
    from public.thread_sources s
   where s.thread_id = v_thread.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'role', m.role,
    'content', m.content,
    'citations', m.citations,
    'created_at', m.created_at
  ) order by m.created_at asc), '[]'::jsonb)
    into v_messages
    from public.thread_messages m
   where m.thread_id = v_thread.id;

  return jsonb_build_object(
    'id', v_thread.id,
    'title', v_thread.title,
    'created_at', v_thread.created_at,
    'updated_at', v_thread.updated_at,
    'sources', v_sources,
    'messages', v_messages
  );
end;
$$;

grant execute on function public.get_shared_thread(text) to anon, authenticated;