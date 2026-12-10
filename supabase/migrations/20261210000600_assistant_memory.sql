-- The assistant's conversations and the person's long-term memory. Only the API reads them: RLS on, no policy.
create extension if not exists vector with schema extensions;

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  title text not null default 'Nova conversa',
  -- Working memory beyond the recent messages: the model's running summary of what came before.
  summary text,
  summarized_until bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.conversations enable row level security;
create index conversations_user on public.conversations (user_id, updated_at desc);

create table public.conversation_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);
alter table public.conversation_messages enable row level security;
create index conversation_messages_conversation on public.conversation_messages (conversation_id, id);

-- Long-term memory. fact: a lasting thing about the person ("coordena a brigada de Poconé"), kept deduplicated.
-- episode: what one conversation was about, one per conversation, rewritten as it goes on.
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('fact', 'episode')),
  text text not null check (length(text) between 1 and 500),
  embedding extensions.halfvec(1024) not null,
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.memories enable row level security;
create index memories_user on public.memories (user_id, kind, updated_at desc);
create unique index memories_episode on public.memories (conversation_id) where kind = 'episode';
create index memories_embedding on public.memories using hnsw (embedding extensions.halfvec_cosine_ops);
create index memories_text on public.memories using gin (text extensions.gin_trgm_ops);
