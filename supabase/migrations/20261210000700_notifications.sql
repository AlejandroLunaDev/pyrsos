-- What happened that a person should know: written by every module through one service, pushed live over the
-- API's WebSocket and listed in the app. Only the API reads it: RLS on, no policy.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (length(kind) between 1 and 40),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 500),
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
alter table public.notifications enable row level security;
create index notifications_user on public.notifications (user_id, created_at desc);
create index notifications_unread on public.notifications (user_id) where read_at is null;
