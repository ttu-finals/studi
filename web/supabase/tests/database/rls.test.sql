-- RLS isolation tests: user A must never see or change user B's data.
-- Run with: pnpm db test db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(38);

-- ---------------------------------------------------------------------------
-- Fixtures (as the postgres superuser, bypassing RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local',
   '{"full_name": "Alice A", "avatar_url": "https://example.com/a.png"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local',
   '{"name": "Bob B", "picture": "https://example.com/b.png"}', 'authenticated', 'authenticated');

insert into public.documents (id, user_id, title, type, original_file_name)
values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'A doc', 'handout', 'a.pdf'),
  ('bbbbbbbb-1111-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'B doc', 'pasco', 'b.pdf');

insert into public.document_chunks (document_id, user_id, chunk_index, content)
values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 0, 'A chunk'),
  ('bbbbbbbb-1111-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 0, 'B chunk');

insert into public.conversations (id, user_id, title)
values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'A chat'),
  ('bbbbbbbb-2222-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'B chat');

insert into public.messages (conversation_id, user_id, role, content)
values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'user', 'A question'),
  ('bbbbbbbb-2222-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'user', 'B question');

insert into storage.objects (bucket_id, name, owner_id)
values
  ('documents', 'aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-1111-0000-0000-000000000001.pdf', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('documents', 'bbbbbbbb-0000-0000-0000-000000000002/bbbbbbbb-1111-0000-0000-000000000002.pdf', 'bbbbbbbb-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------------------
-- Schema basics
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.schools), 15, 'all 15 schools are seeded');

select results_eq(
  $$ select display_name, avatar_url from public.profiles order by display_name $$,
  $$ values ('Alice A', 'https://example.com/a.png'), ('Bob B', 'https://example.com/b.png') $$,
  'sign-up trigger creates profiles from Google metadata (full_name/name, avatar_url/picture)'
);

select is(
  (select pdf_path from public.documents where id = 'aaaaaaaa-1111-0000-0000-000000000001'),
  'aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-1111-0000-0000-000000000001.pdf',
  'pdf_path is derived from user and document ids'
);

select ok(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.schools'::regclass, 'public.profiles'::regclass, 'public.documents'::regclass,
                 'public.document_chunks'::regclass, 'public.conversations'::regclass, 'public.messages'::regclass)),
  'RLS is enabled on every public table'
);

-- ---------------------------------------------------------------------------
-- Anonymous visitors
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

select is((select count(*)::int from public.schools), 15, 'anon can read schools');
select throws_ok($$ select * from public.documents $$, '42501', null, 'anon cannot read documents');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select is((select count(*)::int from storage.objects where bucket_id = 'documents'), 0, 'anon sees no stored files');

-- ---------------------------------------------------------------------------
-- Signed in as user A
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "aaaaaaaa-0000-0000-0000-000000000001", "role": "authenticated"}', true);

-- profiles
select results_eq($$ select display_name from public.profiles $$, $$ values ('Alice A') $$,
  'A sees only their own profile');
select lives_ok(
  $$ update public.profiles set school_id = (select id from public.schools where short_name = 'UG')
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'A can set their school');
select throws_ok(
  $$ update public.profiles set avatar_url = 'x' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'A cannot change columns outside display_name/school_id');
select throws_ok(
  $$ insert into public.profiles (id) values (gen_random_uuid()) $$,
  '42501', null, 'A cannot insert profiles');
select throws_ok($$ insert into public.schools (name, short_name) values ('X', 'X') $$,
  '42501', null, 'A cannot add schools');

-- documents
select results_eq($$ select title from public.documents $$, $$ values ('A doc') $$,
  'A sees only their own documents');
select lives_ok(
  $$ insert into public.documents (title, type, original_file_name) values ('A new', 'manual', 'n.pdf') $$,
  'A can create a document (user_id defaults to A)');
select is(
  (select user_id from public.documents where title = 'A new'),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid,
  'new document belongs to A');
select throws_ok(
  $$ insert into public.documents (user_id, title, type, original_file_name)
     values ('bbbbbbbb-0000-0000-0000-000000000002', 'spoof', 'manual', 's.pdf') $$,
  '42501', null, 'A cannot create a document for B');
select throws_ok(
  $$ update public.documents set status = 'ready' where id = 'aaaaaaaa-1111-0000-0000-000000000001' $$,
  '42501', null, 'A cannot change document status (server-only)');

update public.documents set title = 'hacked' where id = 'bbbbbbbb-1111-0000-0000-000000000002';
delete from public.documents where id = 'bbbbbbbb-1111-0000-0000-000000000002';

-- chunks
select results_eq($$ select content from public.document_chunks $$, $$ values ('A chunk') $$,
  'A sees only their own chunks');
select throws_ok(
  $$ insert into public.document_chunks (document_id, user_id, chunk_index, content)
     values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'x') $$,
  '42501', null, 'A cannot insert chunks (service role only)');
select throws_ok(
  $$ update public.document_chunks set content = 'x' $$,
  '42501', null, 'A cannot update chunks');

-- conversations & messages
select results_eq($$ select title from public.conversations $$, $$ values ('A chat') $$,
  'A sees only their own conversations');
select results_eq($$ select content from public.messages $$, $$ values ('A question') $$,
  'A sees only their own messages');
select lives_ok(
  $$ insert into public.messages (conversation_id, role, content)
     values ('aaaaaaaa-2222-0000-0000-000000000001', 'user', 'follow-up') $$,
  'A can add a message to their own conversation');
select throws_ok(
  $$ insert into public.messages (conversation_id, role, content)
     values ('bbbbbbbb-2222-0000-0000-000000000002', 'user', 'intrusion') $$,
  '23503', null, 'A cannot add a message to B''s conversation');
select lives_ok(
  $$ update public.conversations set title = 'Renamed', title_is_auto = false
     where id = 'aaaaaaaa-2222-0000-0000-000000000001' $$,
  'A can rename their own conversation');

update public.conversations set title = 'hacked' where id = 'bbbbbbbb-2222-0000-0000-000000000002';
delete from public.conversations where id = 'bbbbbbbb-2222-0000-0000-000000000002';
delete from public.messages where conversation_id = 'bbbbbbbb-2222-0000-0000-000000000002';

-- storage
select results_eq(
  $$ select name from storage.objects where bucket_id = 'documents' $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-1111-0000-0000-000000000001.pdf') $$,
  'A sees only files in their own folder');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('documents', 'aaaaaaaa-0000-0000-0000-000000000001/new.pdf') $$,
  'A can upload into their own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('documents', 'bbbbbbbb-0000-0000-0000-000000000002/planted.pdf') $$,
  '42501', null, 'A cannot upload into B''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', 'loose.pdf') $$,
  '42501', null, 'A cannot upload outside any user folder');

-- The Storage API sets this guard before deleting; set it here so only RLS decides.
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name like 'bbbbbbbb-0000-0000-0000-000000000002/%';

-- ---------------------------------------------------------------------------
-- Back to superuser: B's data must be untouched by A's attempts
-- ---------------------------------------------------------------------------
reset role;

select is((select title from public.documents where id = 'bbbbbbbb-1111-0000-0000-000000000002'), 'B doc',
  'A''s update did not change B''s document');
select is((select count(*)::int from public.document_chunks where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'), 1,
  'A''s delete did not remove B''s document or chunks');
select is((select title from public.conversations where id = 'bbbbbbbb-2222-0000-0000-000000000002'), 'B chat',
  'B''s conversation is untouched');
select is((select count(*)::int from public.messages where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'), 1,
  'B''s messages are untouched');
select is((select count(*)::int from storage.objects where name like 'bbbbbbbb-0000-0000-0000-000000000002/%'), 1,
  'B''s files are untouched');
select is((select title_is_auto from public.conversations where id = 'aaaaaaaa-2222-0000-0000-000000000001'), false,
  'renaming records title_is_auto = false');

-- ---------------------------------------------------------------------------
-- Cascades
-- ---------------------------------------------------------------------------
delete from public.documents where id = 'aaaaaaaa-1111-0000-0000-000000000001';
select is((select count(*)::int from public.document_chunks where document_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 0,
  'deleting a document removes its chunks');

delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'deleting a user removes their profile');

select * from finish();
rollback;
