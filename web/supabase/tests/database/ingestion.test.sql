-- Ingestion functions are callable only by the service role.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(9);

insert into auth.users (id, email, aud, role)
values ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', 'authenticated', 'authenticated');
insert into public.documents (id, user_id, title, type, original_file_name)
values ('cccccccc-1111-0000-0000-000000000003', 'cccccccc-0000-0000-0000-000000000003', 'C doc', 'handout', 'c.pdf');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "cccccccc-0000-0000-0000-000000000003", "role": "authenticated"}', true);

select throws_ok($$ select public.write_document_chunks('cccccccc-1111-0000-0000-000000000003', array['x'], 0) $$,
  '42501', null, 'users cannot write chunks via RPC');
select throws_ok($$ select public.queue_document('cccccccc-1111-0000-0000-000000000003', 'm', 768) $$,
  '42501', null, 'users cannot queue documents');
select throws_ok($$ select * from public.claim_document() $$, '42501', null, 'users cannot claim documents');
select throws_ok($$ select * from public.save_chunk_embeddings('cccccccc-1111-0000-0000-000000000003', '[]') $$,
  '42501', null, 'users cannot save embeddings');
select throws_ok($$ select public.release_document('cccccccc-1111-0000-0000-000000000003') $$,
  '42501', null, 'users cannot release leases');
select throws_ok($$ select public.fail_document('cccccccc-1111-0000-0000-000000000003', 'x') $$,
  '42501', null, 'users cannot fail documents');
select throws_ok($$ select public.kick_ingestion() $$, '42501', null, 'users cannot trigger the tick');

reset role;
select ok(exists(select 1 from cron.job where jobname = 'ingest-tick' and schedule = '* * * * *'),
  'the ingest tick runs every minute');
select ok(exists(select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'documents'),
  'documents changes are published to Realtime');

select * from finish();
rollback;
