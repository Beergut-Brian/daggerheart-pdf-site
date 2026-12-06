-- 0001_builder_accounts.sql
-- Daggerheart character builder v1.5: accounts base.
-- Run once in the Supabase SQL editor (project ryjxshfvwkewlzxzbqxm), before 0002_storage.sql.
-- Plain-words review: handoff/SQL-REVIEW.md.
--
-- Rules this file follows:
--   * Every new table and function gets explicit grants. Nothing is relied on from default privileges.
--   * `anon` (signed out) gets nothing on any table. Its only door is public.get_shared_character().
--   * Row Level Security is on for every table, one policy per operation.

create schema if not exists private;                 -- not exposed through the Data API
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- ---------------------------------------------------------------- tables

-- One row per account, created by a trigger when a player signs up.
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 60),
  role         text not null default 'player' check (role in ('player', 'gm')),
  created_at   timestamptz not null default now()
);

-- A character: the builder's Character object as JSON, under the same id the browser uses.
create table public.characters (
  id             uuid primary key,                   -- crypto.randomUUID() from the browser
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  schema         smallint not null,                  -- Character.schema
  data_version   text not null check (char_length(data_version) <= 20),
  name           text not null default '' check (char_length(name) <= 90),
  class_id       text check (class_id is null or char_length(class_id) <= 40),
  data           jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 262144),
  portrait_path  text check (portrait_path is null
                   or portrait_path ~ ('^' || user_id::text || '/' || id::text || '/[a-z0-9]{8,32}\.webp$')),
  client_updated timestamptz not null,               -- Character.updated, used to merge devices
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz                         -- soft delete; purged later
);
create index characters_user_id_idx on public.characters (user_id);

-- Short share links. At most one live link per character.
create table public.shares (
  slug         text primary key check (slug ~ '^[a-z0-9]{10}$'),
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  revoked_at   timestamptz
);
create index shares_user_id_idx on public.shares (user_id);
create index shares_character_id_idx on public.shares (character_id);
create unique index shares_one_live_per_character on public.shares (character_id) where revoked_at is null;

-- Server-only: one row the keepalive cron updates so the free project is not paused for low activity.
create table private.keepalive (
  id        int primary key default 1 check (id = 1),
  pinged_at timestamptz
);
insert into private.keepalive (id, pinged_at) values (1, null);

-- ---------------------------------------------------------------- grants (explicit, per table)

revoke all on public.profiles, public.characters, public.shares from public, anon, authenticated;
revoke all on private.keepalive from public, anon, authenticated;

-- profiles: read your own row; change only display_name (role stays under the project owner's control)
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- characters: your own rows. created_at is never writable; updated_at is set by a trigger. id and user_id are updatable
-- only because a PostgREST upsert lists every column it sends in its UPDATE; the policy's WITH CHECK still pins user_id to you.
grant select, delete on public.characters to authenticated;
grant insert (id, user_id, schema, data_version, name, class_id, data, portrait_path, client_updated, deleted_at)
  on public.characters to authenticated;
grant update (id, user_id, schema, data_version, name, class_id, data, portrait_path, client_updated, deleted_at)
  on public.characters to authenticated;

-- shares: create, read and delete your own; the only column that changes later is revoked_at
grant select, delete on public.shares to authenticated;
grant insert (slug, character_id, user_id) on public.shares to authenticated;
grant update (revoked_at) on public.shares to authenticated;

-- service_role (the server's secret key) for account delete, keepalive and maintenance
grant all on public.profiles, public.characters, public.shares to service_role;
grant all on private.keepalive to service_role;

-- ---------------------------------------------------------------- row level security

alter table public.profiles   enable row level security;
alter table public.characters enable row level security;
alter table public.shares     enable row level security;
alter table private.keepalive enable row level security;   -- no policies: only service_role (bypasses RLS) touches it

create policy profiles_select on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy characters_select on public.characters for select to authenticated
  using ((select auth.uid()) = user_id);
create policy characters_insert on public.characters for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy characters_update on public.characters for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy characters_delete on public.characters for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy shares_select on public.shares for select to authenticated
  using ((select auth.uid()) = user_id);
create policy shares_insert on public.shares for insert to authenticated
  with check ((select auth.uid()) = user_id
              and exists (select 1 from public.characters c where c.id = character_id and c.user_id = (select auth.uid())));
create policy shares_update on public.shares for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy shares_delete on public.shares for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- functions and triggers
-- All trigger functions live in the private schema, have a fixed search_path, and are executable by nobody
-- through the API (a trigger runs with its owner's rights and needs no EXECUTE grant to fire).

-- updated_at follows every change to a character
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function private.touch_updated_at() from public, anon, authenticated;
create trigger characters_touch before update on public.characters
  for each row execute function private.touch_updated_at();

-- A profile row appears when an account does
create function private.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
revoke all on function private.new_profile() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.new_profile();

-- Sign-up is open, so each account is capped: 100 characters (deleted ones included until purged), 100 share links
create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if tg_table_name = 'characters' then
    -- an upsert of a character that already exists is an update, not a new row
    if exists (select 1 from public.characters where id = new.id) then return new; end if;
    select count(*) into n from public.characters where user_id = new.user_id;
    if n >= 100 then raise exception 'character limit reached' using errcode = 'check_violation'; end if;
  else
    select count(*) into n from public.shares where user_id = new.user_id;
    if n >= 100 then raise exception 'share link limit reached' using errcode = 'check_violation'; end if;
  end if;
  return new;
end $$;
revoke all on function private.limit_rows() from public, anon, authenticated;
create trigger characters_limit before insert on public.characters
  for each row execute function private.limit_rows();
create trigger shares_limit before insert on public.shares
  for each row execute function private.limit_rows();

-- The one thing a signed-out visitor may call: read a character by its short link.
-- No anon policy exists on any table, so links cannot be listed or guessed at table level.
create function public.get_shared_character(p_slug text)
returns table (data jsonb, portrait_path text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.data, c.portrait_path, c.updated_at
  from public.shares s join public.characters c on c.id = s.character_id
  where s.slug = p_slug and s.revoked_at is null and c.deleted_at is null
$$;
revoke all on function public.get_shared_character(text) from public, anon, authenticated;
grant execute on function public.get_shared_character(text) to anon, authenticated, service_role;
