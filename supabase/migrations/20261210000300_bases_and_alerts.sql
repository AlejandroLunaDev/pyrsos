-- Brigade bases: places a person measures fire distances from ("a 12 km da base"). Per person, at most 10 (API).
create table public.brigade_bases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  created_at timestamptz not null default now()
);
alter table public.brigade_bases enable row level security;
create index brigade_bases_user on public.brigade_bases (user_id, created_at);

-- A team alert: what the fires were when it was sent, frozen, so the shared link shows that moment even after the next
-- ingestion. Public by its unguessable id (the /aviso page); it never holds the base's coordinates, only its name.
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  municipality_id integer not null references public.municipalities (id),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  period text not null check (period in ('24h', '48h', '7d')),
  base_name text,
  -- The Fire[] of the contract (distances from the base), the period's summary and the data's update time.
  fires jsonb not null,
  summary jsonb not null,
  data_updated_at timestamptz,
  message text not null
);
alter table public.alerts enable row level security;
create index alerts_team on public.alerts (team_id, created_at desc);
