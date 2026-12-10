-- Add Ghana's technical universities to the school list.
insert into public.schools (name, short_name) values
  ('Takoradi Technical University', 'TTU'),
  ('Accra Technical University', 'ATU'),
  ('Kumasi Technical University', 'KsTU'),
  ('Ho Technical University', 'HTU'),
  ('Cape Coast Technical University', 'CCTU'),
  ('Koforidua Technical University', 'KTU'),
  ('Sunyani Technical University', 'STU'),
  ('Tamale Technical University', 'TaTU'),
  ('Bolgatanga Technical University', 'BTU'),
  ('Dr. Hilla Limann Technical University', 'DHLTU')
on conflict do nothing;
