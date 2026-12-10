-- The model's analysis of a monthly report, kept per exact input: the same numbers are never paid for twice, and new
-- data (a new hash) gets a new analysis.
create table public.report_analyses (
  team_id uuid not null references public.teams (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  input_hash char(64) not null,
  text text not null,
  model text not null,
  created_at timestamptz not null default now(),
  primary key (team_id, month, input_hash)
);
alter table public.report_analyses enable row level security;
