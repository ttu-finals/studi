-- Review quizzes: built from questions a student missed (no AI call), alongside the
-- AI-written quizzes made from a document.

alter table public.quizzes
  add column kind text not null default 'document' check (kind in ('document', 'review'));

grant insert (kind) on public.quizzes to authenticated;

-- Premium only, as before. The 20-a-day cap bounds AI cost, so it counts document quizzes
-- only; review quizzes (no AI) get their own generous cap against runaway inserts.
create or replace function public.enforce_quiz_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_daily constant integer := case when new.kind = 'review' then 100 else 20 end;
  v_count integer;
begin
  if public.user_plan(new.user_id) <> 'premium' then
    raise exception 'quizzes need Premium' using errcode = 'P0001', hint = 'plan_quizzes_premium';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('quiz_limit:' || new.user_id::text, 0));
  select count(*) into v_count from public.quizzes q
  where q.user_id = new.user_id and q.kind = new.kind and q.created_at > now() - interval '1 day';
  if v_count >= v_daily then
    raise exception 'daily quiz limit reached (%)', v_daily using errcode = 'P0001', hint = 'plan_quiz_daily_limit';
  end if;
  return new;
end;
$$;
