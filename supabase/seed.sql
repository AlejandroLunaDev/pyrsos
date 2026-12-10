-- Example rows for the items module; `supabase db push --include-seed` loads them once.
insert into public.items (name, category, rating, votes, created_at) values
  ('Northern Lights', 'travel', 8.7, 1520, now() - interval '30 days'),
  ('Night Train', 'travel', 7.1, 340, now() - interval '12 days'),
  ('City Bikes', 'sport', 6.4, 89, now() - interval '3 days'),
  ('Mountain Trail', 'sport', 9.2, 2210, now() - interval '90 days'),
  ('Perfect Score', 'sport', 10.0, 2, now() - interval '1 day'),
  ('Coffee Lab', 'food', 8.1, 760, now() - interval '45 days'),
  ('Street Tacos', 'food', 7.8, 1210, now() - interval '20 days'),
  ('Night Market', 'food', 6.9, 95, now() - interval '7 days'),
  ('Jazz Cellar', 'music', 8.4, 410, now() - interval '60 days'),
  ('Open Air Festival', 'music', 7.3, 2890, now() - interval '200 days'),
  ('Vinyl Corner', 'music', 5.2, 18, now() - interval '2 days'),
  ('Old Town Walk', 'travel', 7.9, 640, now() - interval '15 days');
