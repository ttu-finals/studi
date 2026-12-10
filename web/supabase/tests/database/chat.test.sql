-- match_chunks isolation and recall under RLS; chat quota.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

-- Pseudo-random 768-dim vector (deterministic per seed) leaning towards dimension 1 by `lean`.
-- Distinct vectors matter: HNSW graphs built from many exact duplicates leave nodes unreachable.
create function pg_temp.vec(seed integer, lean real default 0)
returns extensions.halfvec language sql immutable as $$
  select ('[' || string_agg((sin(seed * 7919 + i * 104729) * 0.1 + case when i = 1 then lean else 0 end)::text, ',' order by i) || ']')::extensions.halfvec
  from generate_series(1, 768) i
$$;

-- The query: strongly along dimension 1.
create function pg_temp.q() returns extensions.halfvec language sql immutable as $$ select pg_temp.vec(0, 5) $$;

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@test.local', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@test.local', 'authenticated', 'authenticated');

insert into public.documents (id, user_id, title, type, original_file_name, status) values
  ('aaaaaaaa-1111-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 'A notes', 'handout', 'a.pdf', 'ready'),
  ('aaaaaaaa-2222-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 'A other', 'handout', 'a2.pdf', 'ready'),
  ('bbbbbbbb-1111-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', 'B notes', 'handout', 'b.pdf', 'ready');

-- A: one passage near the query direction (dim 1) but not as near as B's, one elsewhere, one unembedded.
insert into public.document_chunks (document_id, user_id, chunk_index, content, embedding) values
  ('aaaaaaaa-1111-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 0, 'A relevant', pg_temp.vec(1, 0.5)),
  ('aaaaaaaa-2222-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 0, 'A unrelated', pg_temp.vec(2, 0)),
  ('aaaaaaaa-2222-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 1, 'A pending', null);

-- B: 300 passages, all closer to the query than A's, so an index scan without iterative
-- scanning would return only B rows, which RLS then hides from A.
insert into public.document_chunks (document_id, user_id, chunk_index, content, embedding)
select 'bbbbbbbb-1111-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', i, 'B secret ' || i, pg_temp.vec(100 + i, 3)
from generate_series(0, 299) i;

analyze public.document_chunks;
-- With a user_id index the planner filters first and never touches HNSW on a table this small.
-- Drop it (rolled back with the test) so these tests exercise the HNSW + iterative scan path.
drop index public.document_chunks_user_idx;

select ok(
  (select proconfig @> array['hnsw.iterative_scan=relaxed_order'] from pg_proc where proname = 'match_chunks'),
  'match_chunks enables HNSW iterative scan'
);

-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local enable_seqscan = off; -- force the HNSW index path

select is(
  (select array_agg(content order by similarity desc) from public.match_chunks(pg_temp.q(), 8)),
  array['A relevant', 'A unrelated'],
  'A gets only their own embedded passages, best first, even when B''s are nearer'
);
select is(
  (select count(*)::int from public.match_chunks(pg_temp.q(), 50) where content like 'B secret%'),
  0, 'B''s passages never appear for A'
);
select is(
  (select title from public.match_chunks(pg_temp.q(), 1)),
  'A notes', 'results carry the document title'
);
select is(
  (select array_agg(content) from public.match_chunks(pg_temp.q(), 8, array['aaaaaaaa-2222-0000-0000-00000000000a'::uuid])),
  array['A unrelated'], 'document_ids narrows the search'
);
select is(
  (select count(*)::int from public.match_chunks(pg_temp.q(), 8, array['bbbbbbbb-1111-0000-0000-00000000000b'::uuid])),
  0, 'asking for B''s document by id returns nothing'
);
select ok(
  (select abs(m.similarity - (1 - (pg_temp.vec(1, 0.5) operator(extensions.<=>) pg_temp.q()))) < 1e-3
   from public.match_chunks(pg_temp.q(), 1) m),
  'similarity is 1 - cosine distance'
);

-- Quota: 20 per 10 minutes.
select is(
  -- In the select list the function runs once per row (in FROM it would run once and be replayed).
  (select count(*)::int from (select public.consume_chat_quota() as q from generate_series(1, 20) offset 0) s where (s.q).allowed),
  20, 'first 20 questions are allowed'
);
select results_eq(
  $$ select allowed, retry_after_seconds between 1 and 600 from public.consume_chat_quota() $$,
  $$ values (false, true) $$,
  'the 21st is refused with a retry time'
);
select throws_ok($$ select * from public.chat_requests $$, '42501', null, 'users cannot read or reset the quota table');

reset role;
select is((select count(*)::int from public.chat_requests where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 20,
  'refused questions are not counted');

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select * from public.match_chunks(pg_temp.q(), 8) $$, '42501', null, 'anon cannot search');

select * from finish();
rollback;
