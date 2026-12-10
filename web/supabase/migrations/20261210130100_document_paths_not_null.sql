-- Storage paths are generated from non-null ids, so they are never null; say so for typed clients.
alter table public.documents
  alter column pdf_path set not null,
  alter column text_path set not null;
