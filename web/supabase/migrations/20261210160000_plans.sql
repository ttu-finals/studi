-- Free and Premium plans (pitch deck slide 8). Everyone starts on Free.
-- The plan is changed only by the service role (manual upgrades for now); users can't set it.

create type public.plan_tier as enum ('free', 'premium');

alter table public.profiles
  add column plan public.plan_tier not null default 'free',
  add column premium_waitlist_at timestamptz;
-- The column grant on profiles still allows users to update only display_name and school_id.

-- ---------------------------------------------------------------------------
-- Limits per plan. lib/plans.ts mirrors these numbers for display only.
-- ---------------------------------------------------------------------------
create function public.plan_limits(p_plan public.plan_tier)
returns table (max_documents integer, max_pdf_bytes bigint, daily_questions integer)
language sql
immutable
set search_path = ''
as $$
  select
    case p_plan when 'premium' then 100 else 5 end,
    case p_plan when 'premium' then 50::bigint * 1024 * 1024 else 20::bigint * 1024 * 1024 end,
    case p_plan when 'premium' then 200 else 15 end;
$$;

revoke execute on function public.plan_limits(public.plan_tier) from public, anon;
grant execute on function public.plan_limits(public.plan_tier) to authenticated, service_role;

create function public.user_plan(p_user uuid)
returns public.plan_tier
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.plan from public.profiles p where p.id = p_user), 'free'::public.plan_tier);
$$;

revoke execute on function public.user_plan(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Document cap: enforced on insert, so no client path can get around it.
-- Existing documents above the cap (e.g. after a downgrade) are kept.
-- ---------------------------------------------------------------------------
create function public.enforce_document_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('document_limit:' || new.user_id::text, 0));
  select l.max_documents into v_max from public.plan_limits(public.user_plan(new.user_id)) l;
  select count(*) into v_count from public.documents d where d.user_id = new.user_id;
  if v_count >= v_max then
    raise exception 'document limit reached (%)', v_max using errcode = 'P0001', hint = 'plan_document_limit';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_document_limit() from public, anon, authenticated;

create trigger documents_enforce_limit
  before insert on public.documents
  for each row execute function public.enforce_document_limit();

-- ---------------------------------------------------------------------------
-- Chat quota: the 10-minute burst guard plus a rolling 24-hour limit by plan.
-- The return type gains `reason`, so the function is recreated.
-- ---------------------------------------------------------------------------
drop function public.consume_chat_quota();

create function public.consume_chat_quota()
returns table (allowed boolean, retry_after_seconds integer, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_burst constant integer := 20;
  v_burst_window constant interval := interval '10 minutes';
  v_day constant interval := interval '1 day';
  v_daily integer;
  v_count integer;
  v_oldest timestamptz;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Serialize per user so parallel requests can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended('chat_quota:' || v_user::text, 0));

  select l.daily_questions into v_daily from public.plan_limits(public.user_plan(v_user)) l;

  select count(*), min(r.created_at) into v_count, v_oldest
  from (
    select q.created_at from public.chat_requests q
    where q.user_id = v_user and q.created_at > now() - v_day
    order by q.created_at desc
    limit v_daily
  ) r;
  if v_count >= v_daily then
    return query select false, greatest(1, ceil(extract(epoch from (v_oldest + v_day - now()))))::integer, 'daily'::text;
    return;
  end if;

  select count(*), min(r.created_at) into v_count, v_oldest
  from (
    select q.created_at from public.chat_requests q
    where q.user_id = v_user and q.created_at > now() - v_burst_window
    order by q.created_at desc
    limit v_burst
  ) r;
  if v_count >= v_burst then
    return query select false, greatest(1, ceil(extract(epoch from (v_oldest + v_burst_window - now()))))::integer, 'burst'::text;
    return;
  end if;

  insert into public.chat_requests (user_id) values (v_user);
  delete from public.chat_requests where user_id = v_user and created_at < now() - v_day;
  return query select true, 0, null::text;
end;
$$;

revoke execute on function public.consume_chat_quota() from public, anon;
grant execute on function public.consume_chat_quota() to authenticated;

-- ---------------------------------------------------------------------------
-- The caller's plan and usage, for the Account page and upload checks.
-- ---------------------------------------------------------------------------
create function public.my_plan()
returns table (
  plan public.plan_tier,
  max_documents integer,
  max_pdf_bytes bigint,
  daily_questions integer,
  documents_used integer,
  questions_used_today integer,
  on_waitlist boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_plan public.plan_tier;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  v_plan := public.user_plan(v_user);
  return query
  select
    v_plan,
    l.max_documents,
    l.max_pdf_bytes,
    l.daily_questions,
    (select count(*)::integer from public.documents d where d.user_id = v_user),
    (select count(*)::integer from public.chat_requests q where q.user_id = v_user and q.created_at > now() - interval '1 day'),
    (select p.premium_waitlist_at is not null from public.profiles p where p.id = v_user)
  from public.plan_limits(v_plan) l;
end;
$$;

revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- ---------------------------------------------------------------------------
-- Premium waitlist: records interest until payments exist. Idempotent.
-- ---------------------------------------------------------------------------
create function public.join_premium_waitlist()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  update public.profiles
  set premium_waitlist_at = coalesce(premium_waitlist_at, now())
  where id = auth.uid();
end;
$$;

revoke execute on function public.join_premium_waitlist() from public, anon;
grant execute on function public.join_premium_waitlist() to authenticated;
