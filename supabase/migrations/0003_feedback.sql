-- 0003_feedback.sql
-- High Sodium Gaming: the feature board (/ideas). Run once in the Supabase SQL editor, after 0001 and 0002.
-- Plain-words review: handoff/SQL-REVIEW-0003.md.
--
-- Rules this file follows (same as 0001):
--   * Every new table and function gets explicit grants. Nothing is relied on from default privileges.
--   * Row Level Security is on for every table.
--   * Signed-out visitors (anon) have no table grant at all. They read through security-definer functions that return
--     visible rows and a display name only: never an email, never another player's user id.
--   * Players write only through table policies pinned to their own user id. The GM's powers (status, hidden flags, the
--     changelog link) exist only as functions that check private.is_gm() first: no column grant lets anyone else touch them.

-- ---------------------------------------------------------------- who is the GM

-- True when the caller's profile has role = 'gm'. Lives in private (not reachable through the API); only the
-- security-definer functions below call it, running with their owner's rights.
create function private.is_gm() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'gm')
$$;
revoke all on function private.is_gm() from public, anon, authenticated;

-- ---------------------------------------------------------------- tables

-- One request. status and hidden change only through the GM functions (or the service key).
create table public.ideas (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title             text not null check (char_length(btrim(title)) between 1 and 120),
  body              text not null check (char_length(btrim(body)) between 1 and 4000),
  status            text not null default 'new' check (status in ('new', 'planned', 'in_progress', 'shipped', 'not_planned')),
  hidden            boolean not null default false,
  changelog_slug    text check (changelog_slug is null or (char_length(changelog_slug) <= 100 and changelog_slug ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(-[a-z0-9]+)*$')),
  status_changed_at timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index ideas_user_created_idx on public.ideas (user_id, created_at);
create index ideas_status_idx on public.ideas (status, created_at desc);

-- One upvote per player per idea.
create table public.idea_votes (
  idea_id    uuid not null references public.ideas(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create index idea_votes_user_idx on public.idea_votes (user_id, created_at);

create table public.idea_comments (
  id         uuid primary key default gen_random_uuid(),
  idea_id    uuid not null references public.ideas(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create index idea_comments_idea_idx on public.idea_comments (idea_id, created_at);
create index idea_comments_user_idx on public.idea_comments (user_id, created_at);

-- The history shown on an idea: when it became New, Planned, and so on, with the GM's optional note.
-- No author column: the page never says who moved it.
create table public.idea_status_events (
  id         bigint generated always as identity primary key,
  idea_id    uuid not null references public.ideas(id) on delete cascade,
  status     text not null check (status in ('new', 'planned', 'in_progress', 'shipped', 'not_planned')),
  note       text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index idea_status_events_idea_idx on public.idea_status_events (idea_id, created_at);

-- ---------------------------------------------------------------- grants (explicit, per table)

revoke all on public.ideas, public.idea_votes, public.idea_comments, public.idea_status_events from public, anon, authenticated;

-- ideas: read your own rows (so an insert can return its row); insert title and body only; edit title and body only.
-- status, hidden and changelog_slug are not in any grant for players.
grant select on public.ideas to authenticated;
grant insert (title, body) on public.ideas to authenticated;
grant update (title, body) on public.ideas to authenticated;

-- votes: read, add and remove your own
grant select, insert, delete on public.idea_votes to authenticated;

-- comments: read your own, add, delete your own. No update: a comment is not edited.
grant select, delete on public.idea_comments to authenticated;
grant insert (idea_id, body) on public.idea_comments to authenticated;

-- status events: no player access to the table (they read the history through a function)

-- service_role (RobBot's script) may do everything
grant all on public.ideas, public.idea_votes, public.idea_comments, public.idea_status_events to service_role;
grant usage, select on sequence public.idea_status_events_id_seq to service_role;

-- ---------------------------------------------------------------- row level security

alter table public.ideas              enable row level security;
alter table public.idea_votes         enable row level security;
alter table public.idea_comments      enable row level security;
alter table public.idea_status_events enable row level security;   -- no policies: only functions and service_role

create policy ideas_select_own on public.ideas for select to authenticated
  using ((select auth.uid()) = user_id);
create policy ideas_insert on public.ideas for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'new' and not hidden and changelog_slug is null);
-- your own text, while the idea is still New and not hidden; the check pins the row to you and to New
create policy ideas_update_own on public.ideas for update to authenticated
  using ((select auth.uid()) = user_id and status = 'new' and not hidden)
  with check ((select auth.uid()) = user_id and status = 'new' and not hidden);

create policy votes_select_own on public.idea_votes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy votes_insert on public.idea_votes for insert to authenticated
  with check ((select auth.uid()) = user_id
              and exists (select 1 from public.ideas i where i.id = idea_id and not i.hidden));
create policy votes_delete_own on public.idea_votes for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy comments_select_own on public.idea_comments for select to authenticated
  using ((select auth.uid()) = user_id);
create policy comments_insert on public.idea_comments for insert to authenticated
  with check ((select auth.uid()) = user_id and not hidden
              and exists (select 1 from public.ideas i where i.id = idea_id and not i.hidden));
create policy comments_delete_own on public.idea_comments for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- triggers

-- Posting needs a display name (profiles.display_name), so posts never show an email.
create function private.require_display_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p
                 where p.id = new.user_id and p.display_name is not null and char_length(btrim(p.display_name)) > 0) then
    raise exception 'set a display name first' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function private.require_display_name() from public, anon, authenticated;
create trigger ideas_need_name before insert on public.ideas
  for each row execute function private.require_display_name();
create trigger comments_need_name before insert on public.idea_comments
  for each row execute function private.require_display_name();

-- Per-account daily caps: 10 ideas, 50 comments, 200 votes in any 24 hours.
create function private.limit_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if tg_table_name = 'ideas' then
    select count(*) into n from public.ideas where user_id = new.user_id and created_at > now() - interval '24 hours';
    if n >= 10 then raise exception 'idea limit reached for today' using errcode = 'check_violation'; end if;
  elsif tg_table_name = 'idea_comments' then
    select count(*) into n from public.idea_comments where user_id = new.user_id and created_at > now() - interval '24 hours';
    if n >= 50 then raise exception 'comment limit reached for today' using errcode = 'check_violation'; end if;
  else
    select count(*) into n from public.idea_votes where user_id = new.user_id and created_at > now() - interval '24 hours';
    if n >= 200 then raise exception 'vote limit reached for today' using errcode = 'check_violation'; end if;
  end if;
  return new;
end $$;
revoke all on function private.limit_feedback() from public, anon, authenticated;
create trigger ideas_limit before insert on public.ideas for each row execute function private.limit_feedback();
create trigger comments_limit before insert on public.idea_comments for each row execute function private.limit_feedback();
create trigger votes_limit before insert on public.idea_votes for each row execute function private.limit_feedback();

-- updated_at follows a text edit; a new idea starts its history with a "New" event
create function private.idea_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.idea_status_events (idea_id, status) values (new.id, new.status);
  else
    new.updated_at := now();
  end if;
  return new;
end $$;
revoke all on function private.idea_changed() from public, anon, authenticated;
create trigger ideas_touch before update on public.ideas for each row execute function private.idea_changed();
create trigger ideas_first_event after insert on public.ideas for each row execute function private.idea_changed();

-- ---------------------------------------------------------------- reading (anon and signed-in)
-- Each function returns visible rows only (hidden ones excluded; the GM may ask for them) and the author's display name.
-- `mine` and `i_voted` are about the caller and are false for signed-out visitors.

create function public.list_ideas(
  p_search text default null, p_statuses text[] default null, p_sort text default 'votes',
  p_limit int default 50, p_offset int default 0, p_include_hidden boolean default false)
returns table (id uuid, title text, excerpt text, status text, status_changed_at timestamptz, changelog_slug text,
               author_name text, created_at timestamptz, vote_count bigint, comment_count bigint,
               i_voted boolean, mine boolean, hidden boolean, total bigint)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as uid, private.is_gm() as gm),
  q as (select nullif(btrim(replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_')), '') as s)
  select i.id, i.title, left(i.body, 240), i.status, i.status_changed_at, i.changelog_slug,
         coalesce(nullif(btrim(pr.display_name), ''), 'Player'), i.created_at,
         (select count(*) from public.idea_votes v where v.idea_id = i.id),
         (select count(*) from public.idea_comments c where c.idea_id = i.id and not c.hidden),
         exists (select 1 from public.idea_votes v where v.idea_id = i.id and v.user_id = me.uid),
         coalesce(i.user_id = me.uid, false),
         i.hidden,
         count(*) over ()
  from public.ideas i
  join me on true
  join q on true
  left join public.profiles pr on pr.id = i.user_id
  where (not i.hidden or (p_include_hidden and me.gm))
    and (p_statuses is null or i.status = any (p_statuses))
    and (q.s is null or i.title ilike '%' || left(q.s, 100) || '%' escape '\' or i.body ilike '%' || left(q.s, 100) || '%' escape '\')
  order by
    case when p_sort = 'newest' then i.created_at end desc nulls last,
    case when p_sort = 'updated' then i.status_changed_at end desc nulls last,
    (select count(*) from public.idea_votes v where v.idea_id = i.id) desc,
    i.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100)) offset greatest(0, coalesce(p_offset, 0))
$$;

create function public.get_idea(p_id uuid)
returns table (id uuid, title text, body text, status text, status_changed_at timestamptz, changelog_slug text,
               author_name text, created_at timestamptz, vote_count bigint, comment_count bigint,
               i_voted boolean, mine boolean, hidden boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as uid, private.is_gm() as gm)
  select i.id, i.title, i.body, i.status, i.status_changed_at, i.changelog_slug,
         coalesce(nullif(btrim(pr.display_name), ''), 'Player'), i.created_at,
         (select count(*) from public.idea_votes v where v.idea_id = i.id),
         (select count(*) from public.idea_comments c where c.idea_id = i.id and not c.hidden),
         exists (select 1 from public.idea_votes v where v.idea_id = i.id and v.user_id = me.uid),
         coalesce(i.user_id = me.uid, false),
         i.hidden
  from public.ideas i
  join me on true
  left join public.profiles pr on pr.id = i.user_id
  where i.id = p_id and (not i.hidden or me.gm)
$$;

create function public.list_idea_comments(p_idea uuid)
returns table (id uuid, author_name text, body text, created_at timestamptz, mine boolean, hidden boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as uid, private.is_gm() as gm)
  select c.id, coalesce(nullif(btrim(pr.display_name), ''), 'Player'), c.body, c.created_at, coalesce(c.user_id = me.uid, false), c.hidden
  from public.idea_comments c
  join public.ideas i on i.id = c.idea_id
  join me on true
  left join public.profiles pr on pr.id = c.user_id
  where c.idea_id = p_idea and (not i.hidden or me.gm) and (not c.hidden or me.gm)
  order by c.created_at
  limit 500
$$;

create function public.list_idea_events(p_idea uuid)
returns table (status text, note text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.status, e.note, e.created_at
  from public.idea_status_events e
  join public.ideas i on i.id = e.idea_id
  where e.idea_id = p_idea and (not i.hidden or private.is_gm())
  order by e.created_at, e.id
$$;

-- ---------------------------------------------------------------- GM powers (each checks private.is_gm())

create function public.gm_set_status(p_idea uuid, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('new', 'planned', 'in_progress', 'shipped', 'not_planned') then
    raise exception 'unknown status' using errcode = 'check_violation';
  end if;
  update public.ideas set status = p_status, status_changed_at = now(), updated_at = now() where id = p_idea;
  if not found then raise exception 'no such idea' using errcode = 'no_data_found'; end if;
  insert into public.idea_status_events (idea_id, status, note) values (p_idea, p_status, nullif(btrim(p_note), ''));
end $$;

create function public.gm_set_idea_hidden(p_idea uuid, p_hidden boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.ideas set hidden = p_hidden, updated_at = now() where id = p_idea;
  if not found then raise exception 'no such idea' using errcode = 'no_data_found'; end if;
end $$;

create function public.gm_set_comment_hidden(p_comment uuid, p_hidden boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.idea_comments set hidden = p_hidden where id = p_comment;
  if not found then raise exception 'no such comment' using errcode = 'no_data_found'; end if;
end $$;

-- An empty slug clears the link
create function public.gm_link_changelog(p_idea uuid, p_slug text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.ideas set changelog_slug = nullif(btrim(p_slug), ''), updated_at = now() where id = p_idea;
  if not found then raise exception 'no such idea' using errcode = 'no_data_found'; end if;
end $$;

-- ---------------------------------------------------------------- function grants
-- Readers: signed-out visitors and signed-in players. GM functions: signed-in only (they refuse non-GMs themselves).

revoke all on function public.list_ideas(text, text[], text, int, int, boolean) from public, anon, authenticated;
revoke all on function public.get_idea(uuid) from public, anon, authenticated;
revoke all on function public.list_idea_comments(uuid) from public, anon, authenticated;
revoke all on function public.list_idea_events(uuid) from public, anon, authenticated;
revoke all on function public.gm_set_status(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gm_set_idea_hidden(uuid, boolean) from public, anon, authenticated;
revoke all on function public.gm_set_comment_hidden(uuid, boolean) from public, anon, authenticated;
revoke all on function public.gm_link_changelog(uuid, text) from public, anon, authenticated;

grant execute on function public.list_ideas(text, text[], text, int, int, boolean) to anon, authenticated, service_role;
grant execute on function public.get_idea(uuid) to anon, authenticated, service_role;
grant execute on function public.list_idea_comments(uuid) to anon, authenticated, service_role;
grant execute on function public.list_idea_events(uuid) to anon, authenticated, service_role;
grant execute on function public.gm_set_status(uuid, text, text) to authenticated;
grant execute on function public.gm_set_idea_hidden(uuid, boolean) to authenticated;
grant execute on function public.gm_set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.gm_link_changelog(uuid, text) to authenticated;
