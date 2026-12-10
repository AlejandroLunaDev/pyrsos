-- Web Push subscriptions: one per browser, so notifications reach a closed app. Only the API reads them.
create table public.push_subscriptions (
  endpoint text primary key check (length(endpoint) between 10 and 1000),
  user_id uuid not null references public.users (id) on delete cascade,
  p256dh text not null check (length(p256dh) between 10 and 200),
  auth text not null check (length(auth) between 8 and 100),
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create index push_subscriptions_user on public.push_subscriptions (user_id);
