-- Additive Lumadeck-only storage. Existing accounts, jobs and artifacts are untouched.
create table if not exists private.lumadeck_studio_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references private.lumadeck_accounts(id) on delete cascade,
  title text not null check (length(title) <= 200),
  spec jsonb,
  deck jsonb,
  request_key uuid,
  model text not null default '',
  generated boolean not null default false,
  status text not null default 'queued' check (status in ('queued','generating','ready','failed')),
  progress integer not null default 0 check (progress between 0 and 100),
  error_message text,
  error_code text,
  version integer not null default 0 check (version >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, request_key),
  check (status <> 'ready' or deck is not null),
  check (deck is null or jsonb_typeof(deck) = 'object'),
  check (spec is null or jsonb_typeof(spec) = 'object')
);
create index if not exists lumadeck_studio_owner_updated on private.lumadeck_studio_decks (user_id, updated_at desc);
alter table private.lumadeck_studio_decks enable row level security;
revoke all on private.lumadeck_studio_decks from public, anon, authenticated;
comment on table private.lumadeck_studio_decks is 'Lumadeck Studio. Backend-only access through the existing session verifier; never exposed to the Data API.';
