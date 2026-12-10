-- Revision quizzes (Premium) and self-serve plan switching during the pilot.

-- ---------------------------------------------------------------------------
-- Pilot: users switch plans themselves until payments exist. Replace this with a
-- payment webhook (service role) when billing goes live.
-- ---------------------------------------------------------------------------
drop function public.join_premium_waitlist();

create function public.set_my_plan(p_plan public.plan_tier)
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
  set plan = p_plan,
      -- Keep a record of who asked for Premium, for pricing research.
      premium_waitlist_at = case when p_plan = 'premium' then coalesce(premium_waitlist_at, now()) else premium_waitlist_at end
  where id = auth.uid();
end;
$$;

revoke execute on function public.set_my_plan(public.plan_tier) from public, anon;
grant execute on function public.set_my_plan(public.plan_tier) to authenticated;

-- ---------------------------------------------------------------------------
-- quizzes: questions are stored whole, so a quiz survives its document being deleted.
-- ---------------------------------------------------------------------------
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 20),
  created_at timestamptz not null default now()
);

create index quizzes_user_created_idx on public.quizzes (user_id, created_at desc);

alter table public.quizzes enable row level security;

create policy "Users read their own quizzes"
  on public.quizzes for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create their own quizzes"
  on public.quizzes for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users delete their own quizzes"
  on public.quizzes for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.quizzes from anon, authenticated;
grant select, delete on public.quizzes to authenticated;
grant insert (document_id, title, questions) on public.quizzes to authenticated;

-- Creating quizzes is a Premium feature, with a daily cap to bound AI cost.
create function public.enforce_quiz_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_daily constant integer := 20;
  v_count integer;
begin
  if public.user_plan(new.user_id) <> 'premium' then
    raise exception 'quizzes need Premium' using errcode = 'P0001', hint = 'plan_quizzes_premium';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('quiz_limit:' || new.user_id::text, 0));
  select count(*) into v_count from public.quizzes q
  where q.user_id = new.user_id and q.created_at > now() - interval '1 day';
  if v_count >= v_daily then
    raise exception 'daily quiz limit reached (%)', v_daily using errcode = 'P0001', hint = 'plan_quiz_daily_limit';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_quiz_limit() from public, anon, authenticated;

create trigger quizzes_enforce_limit
  before insert on public.quizzes
  for each row execute function public.enforce_quiz_limit();

-- ---------------------------------------------------------------------------
-- quiz_attempts: written only by submit_quiz_attempt, which scores on the server.
-- ---------------------------------------------------------------------------
create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answers integer[] not null,
  score integer not null check (score >= 0),
  total integer not null check (total > 0 and score <= total),
  created_at timestamptz not null default now()
);

create index quiz_attempts_user_created_idx on public.quiz_attempts (user_id, created_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);

alter table public.quiz_attempts enable row level security;

create policy "Users read their own attempts"
  on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.quiz_attempts from anon, authenticated;
grant select on public.quiz_attempts to authenticated;

create function public.submit_quiz_attempt(p_quiz_id uuid, p_answers integer[])
returns table (score integer, total integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_questions jsonb;
  v_total integer;
  v_score integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select q.questions into v_questions from public.quizzes q where q.id = p_quiz_id and q.user_id = v_user;
  if v_questions is null then
    raise exception 'quiz not found' using errcode = 'P0002';
  end if;
  v_total := jsonb_array_length(v_questions);
  if coalesce(array_length(p_answers, 1), 0) <> v_total then
    raise exception 'expected % answers', v_total using errcode = '22023';
  end if;

  select count(*)::integer into v_score
  from jsonb_array_elements(v_questions) with ordinality as e(q, i)
  where (e.q ->> 'answer')::integer = p_answers[e.i];

  insert into public.quiz_attempts (quiz_id, user_id, answers, score, total)
  values (p_quiz_id, v_user, p_answers, v_score, v_total);

  return query select v_score, v_total;
end;
$$;

revoke execute on function public.submit_quiz_attempt(uuid, integer[]) from public, anon;
grant execute on function public.submit_quiz_attempt(uuid, integer[]) to authenticated;
