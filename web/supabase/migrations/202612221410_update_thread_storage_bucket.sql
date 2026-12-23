insert into storage.buckets (id, name, public)
values ('thread-uploads', 'thread-uploads', false)
on conflict (id) do nothing;

create policy "thread_uploads_own_objects"
on storage.objects for all to authenticated
using (
  bucket_id = 'thread-uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'thread-uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
);