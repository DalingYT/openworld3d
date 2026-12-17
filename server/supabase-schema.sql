-- Run this once in the Supabase SQL Editor for the OpenWorld3D project.
create table if not exists public.openworld_accounts (
  id text primary key,
  username text not null,
  username_key text not null unique,
  salt text not null,
  hash text not null
);

alter table public.openworld_accounts enable row level security;
grant select, insert, update on public.openworld_accounts to service_role;

-- The game server uses its server-side service role key; never expose that key in the browser.
