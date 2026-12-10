-- The example module's table. Replace it with the challenge's own tables, keeping these habits:
-- constraints in the table, RLS on with no policy (only the server, which bypasses RLS, reads it), an index per filter.
create extension if not exists pg_trgm with schema extensions;

create table public.items (
  id integer generated always as identity primary key,
  name text not null check (length(name) between 1 and 200),
  category text not null check (length(category) between 1 and 50),
  rating numeric(3, 1) not null check (rating between 0 and 10),
  votes integer not null default 0 check (votes >= 0),
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

-- `name ilike '%...%'` and similarity() use this index.
create index items_name_trgm on public.items using gin (name extensions.gin_trgm_ops);
create index items_category on public.items (category);
