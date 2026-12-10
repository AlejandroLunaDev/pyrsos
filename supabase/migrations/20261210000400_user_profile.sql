-- The person's profile. `name` stays the shown name: Google's until the person edits it (name_edited), then theirs.
alter table public.users
  add column name_edited boolean not null default false,
  -- Google's photo, refreshed on every sign-in; shown when no avatar is chosen.
  add column picture_url text,
  -- One of the app's fixed llama avatars (the API checks the list); null: the Google photo, or the default.
  add column avatar text,
  -- Optional; shown only to the coordinators of the person's teams.
  add column phone text check (phone is null or phone ~ '^\+?[0-9]{8,15}$'),
  -- Only which onboarding path to show: permissions stay per team.
  add column intent text check (intent in ('coordenador', 'brigadista')),
  add column home_municipality_id integer references public.municipalities (id),
  add column onboarded_at timestamptz;
