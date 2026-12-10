-- Fogo à Vista: IBGE municipalities and INPE heat spots (focos de calor). Only the API reads them: RLS on, no policy.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

create table public.municipalities (
  -- IBGE 7-digit code, the same as INPE's municipio_id.
  id integer primary key check (id between 1000000 and 9999999),
  name text not null check (length(name) between 1 and 100),
  uf char(2) not null,
  -- lower(unaccent(name)), set by the loader: "pocone" finds Poconé (unaccent is not immutable, so no generated column).
  search_name text not null
);
alter table public.municipalities enable row level security;
create index municipalities_search_trgm on public.municipalities using gin (search_name extensions.gin_trgm_ops);

create table public.fires (
  -- INPE's own id: re-ingesting a file updates the row instead of duplicating it.
  id text primary key check (length(id) between 1 and 64),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  -- data_hora_gmt as an instant; shown in the state's local time (`timezone`).
  detected_at timestamptz not null,
  timezone text not null,
  satellite text not null,
  municipality_id integer not null,
  municipality text not null,
  state text not null,
  biome text,
  -- INPE's negative sentinels (-999) and blanks are stored as null: "sem dado".
  days_without_rain integer check (days_without_rain >= 0),
  precipitation real check (precipitation >= 0),
  fire_risk real check (fire_risk between 0 and 1),
  frp real check (frp >= 0),
  ingested_at timestamptz not null default now()
);
alter table public.fires enable row level security;
create index fires_municipality_detected on public.fires (municipality_id, detected_at desc);
create index fires_detected on public.fires (detected_at desc);
