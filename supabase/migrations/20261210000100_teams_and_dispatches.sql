-- Brigades (teams), their members and roles, invitations, dispatches to a fire, their messages and the members' last
-- known location. A person's data references public.users on delete cascade. Only the API reads them: RLS on, no policy.

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  -- The one municipality the brigade covers: its map opens there. The coordinator can change it.
  municipality_id integer not null references public.municipalities (id),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;

-- One row per role: a person can be both coordenador and brigadista of a team, and belong to several teams.
create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null check (role in ('coordenador', 'brigadista')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id, role)
);
alter table public.team_members enable row level security;
create index team_members_user on public.team_members (user_id);

-- A link (only its SHA-256 is stored, like refresh tokens) or a pre-registered email, claimed when that Google
-- account lists its teams. Nothing is ever sent. Deleted once used up, accepted or expired (cron below).
create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  role text not null check (role in ('coordenador', 'brigadista')),
  token_hash text unique,
  -- lower(trim(email)): compared with users.email the same way.
  email text check (email is null or (length(email) between 3 and 254 and email = lower(email))),
  max_uses integer check (max_uses is null or max_uses between 1 and 100),
  uses integer not null default 0 check (uses >= 0),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check ((token_hash is null) <> (email is null))
);
alter table public.team_invites enable row level security;
create index team_invites_team on public.team_invites (team_id);
create unique index team_invites_team_email on public.team_invites (team_id, email) where email is not null;
create index team_invites_email on public.team_invites (email) where email is not null;

-- The fire's place is copied: fires are pruned after some days, a dispatch stays for the monthly report.
create table public.dispatches (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  fire_id text,
  municipality_id integer,
  target_lat double precision not null check (target_lat between -90 and 90),
  target_lon double precision not null check (target_lon between -180 and 180),
  status text not null default 'enviado'
    check (status in ('enviado', 'a_caminho', 'no_local', 'concluido', 'falso_alarme')),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
alter table public.dispatches enable row level security;
create index dispatches_team on public.dispatches (team_id, created_at desc);

create table public.dispatch_assignees (
  dispatch_id uuid not null references public.dispatches (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  primary key (dispatch_id, user_id)
);
alter table public.dispatch_assignees enable row level security;
create index dispatch_assignees_user on public.dispatch_assignees (user_id);

-- kind: text (a person wrote it), status and destination (the API wrote it when they changed): the dispatch's trail.
create table public.dispatch_messages (
  id bigint generated always as identity primary key,
  dispatch_id uuid not null references public.dispatches (id) on delete cascade,
  author_id uuid references public.users (id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'status', 'destination')),
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.dispatch_messages enable row level security;
create index dispatch_messages_dispatch on public.dispatch_messages (dispatch_id, id);

-- Only the last position, only while the person has an open dispatch: no history of where anyone has been.
create table public.member_locations (
  user_id uuid primary key references public.users (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  accuracy real check (accuracy is null or accuracy >= 0),
  updated_at timestamptz not null default now()
);
alter table public.member_locations enable row level security;

-- Expired invitations hold a third party's email: gone every hour.
select cron.schedule(
  'delete-expired-team-invites',
  '17 * * * *',
  $$delete from public.team_invites where expires_at < now()$$
);
