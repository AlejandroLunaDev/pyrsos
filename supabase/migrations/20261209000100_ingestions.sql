-- One row per INPE file each ingestion run touched: "atualizado há X min" on screen, and proof of what was loaded.
create table public.ingestions (
  id bigint generated always as identity primary key,
  file text not null,
  -- ok: loaded; missing: INPE has no such file yet (404); failed: download or format error, see `error`.
  status text not null check (status in ('ok', 'missing', 'failed')),
  rows integer not null default 0 check (rows >= 0),
  inserted integer not null default 0 check (inserted >= 0),
  updated integer not null default 0 check (updated >= 0),
  skipped integer not null default 0 check (skipped >= 0),
  error text,
  finished_at timestamptz not null default now()
);
alter table public.ingestions enable row level security;
create index ingestions_finished on public.ingestions (finished_at desc);
