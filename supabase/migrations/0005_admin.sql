-- 0005_admin.sql
-- High Sodium Gaming: the changelog moves into the database and the GM gets an admin (/admin). Run once in the Supabase
-- SQL editor, after 0001 to 0004. Plain-words review: handoff/SQL-REVIEW-0005.md.
--
-- Rules this file follows (same as 0003):
--   * Row Level Security is on for both new tables, and nobody but service_role has a table grant. Everyone else reads
--     and writes through functions, so there is one place to check (the function) and no policy to get wrong.
--   * Reading is for signed-out visitors too, but only published entries come back. Drafts come back only when
--     private.is_gm() is true.
--   * Every GM function checks private.is_gm() first and refuses everyone else (error 42501).
--   * Every function has explicit grants. Nothing is relied on from default privileges.

-- ---------------------------------------------------------------- tables

-- One release note. The slug is the page anchor (/changelog#<slug>) and what ideas.changelog_slug points at, so it never changes.
create table public.changelog_entries (
  slug         text primary key check (char_length(slug) <= 100 and slug ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(-[a-z0-9]+)*$'),
  entry_date   date not null,
  title        text not null check (char_length(btrim(title)) between 1 and 140),
  version      text check (version is null or char_length(version) <= 40),
  summary      text not null check (char_length(btrim(summary)) between 1 and 600),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index changelog_entries_date_idx on public.changelog_entries (entry_date desc, slug desc);

-- The bullet points, grouped New / Improved / Fixed, in order within a group.
create table public.changelog_items (
  entry_slug text not null references public.changelog_entries(slug) on delete cascade on update cascade,
  kind       text not null check (kind in ('New', 'Improved', 'Fixed')),
  position   int  not null check (position >= 0),
  text       text not null check (char_length(btrim(text)) between 1 and 400),
  primary key (entry_slug, kind, position)
);

-- ---------------------------------------------------------------- grants and row level security

revoke all on public.changelog_entries, public.changelog_items from public, anon, authenticated;
grant all on public.changelog_entries, public.changelog_items to service_role;   -- RobBot's script

alter table public.changelog_entries enable row level security;   -- no policies: only the functions below and service_role
alter table public.changelog_items   enable row level security;

-- ---------------------------------------------------------------- reading (signed-out and signed-in)

-- Published entries, newest first, each with its items (sections) and the visible ideas linked to it.
-- p_include_drafts is honoured only for the GM; for anyone else it changes nothing.
-- Hidden ideas are left out unless the caller is the GM.
create function public.list_changelog(p_include_drafts boolean default false)
returns table (slug text, entry_date date, title text, version text, summary text, status text,
               published_at timestamptz, updated_at timestamptz, sections jsonb, ideas jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select private.is_gm() as gm)
  select e.slug, e.entry_date, e.title, e.version, e.summary, e.status, e.published_at, e.updated_at,
    coalesce((
      select jsonb_agg(jsonb_build_object('kind', k.kind, 'items', k.items) order by k.ord)
      from (
        select i.kind, case i.kind when 'New' then 1 when 'Improved' then 2 else 3 end as ord,
               jsonb_agg(jsonb_build_object('text', i.text, 'ideas', '[]'::jsonb) order by i.position) as items
        from public.changelog_items i where i.entry_slug = e.slug group by i.kind
      ) k
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'hidden', d.hidden) order by d.status_changed_at, d.id)
      from public.ideas d where d.changelog_slug = e.slug and (not d.hidden or me.gm)
    ), '[]'::jsonb)
  from public.changelog_entries e
  join me on true
  where e.status = 'published' or (p_include_drafts and me.gm)
  order by e.entry_date desc, e.slug desc
$$;

-- ---------------------------------------------------------------- GM powers (each checks private.is_gm())

-- Create (p_new = true) or replace (p_new = false) one entry with all its items, in one step.
-- p_sections looks like [{"kind":"New","items":["text", ...]}, ...]. The slug of an existing entry is never changed.
create function public.gm_save_changelog(
  p_slug text, p_new boolean, p_date date, p_title text, p_version text, p_summary text, p_status text, p_sections jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare sec jsonb; txt text; pos int; total int := 0;
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('draft', 'published') then raise exception 'unknown status' using errcode = 'check_violation'; end if;
  if p_sections is null or jsonb_typeof(p_sections) <> 'array' then raise exception 'sections must be a list' using errcode = 'check_violation'; end if;
  if p_new then
    if exists (select 1 from public.changelog_entries where slug = p_slug) then
      raise exception 'an entry with this address already exists' using errcode = 'unique_violation';
    end if;
    insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at)
    values (p_slug, p_date, btrim(p_title), nullif(btrim(p_version), ''), btrim(p_summary), p_status,
            case when p_status = 'published' then now() end);
  else
    update public.changelog_entries
       set entry_date = p_date, title = btrim(p_title), version = nullif(btrim(p_version), ''), summary = btrim(p_summary),
           status = p_status, published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end,
           updated_at = now()
     where slug = p_slug;
    if not found then raise exception 'no such entry' using errcode = 'no_data_found'; end if;
    delete from public.changelog_items where entry_slug = p_slug;
  end if;
  for sec in select * from jsonb_array_elements(p_sections) loop
    if sec->>'kind' not in ('New', 'Improved', 'Fixed') then raise exception 'section must be New, Improved or Fixed' using errcode = 'check_violation'; end if;
    pos := 0;
    for txt in select jsonb_array_elements_text(sec->'items') loop
      total := total + 1;
      if total > 60 then raise exception 'too many items' using errcode = 'check_violation'; end if;
      insert into public.changelog_items (entry_slug, kind, position, text) values (p_slug, sec->>'kind', pos, btrim(txt));
      pos := pos + 1;
    end loop;
  end loop;
end $$;

create function public.gm_publish_changelog(p_slug text, p_published boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.changelog_entries
     set status = case when p_published then 'published' else 'draft' end,
         published_at = case when p_published then coalesce(published_at, now()) else published_at end,
         updated_at = now()
   where slug = p_slug;
  if not found then raise exception 'no such entry' using errcode = 'no_data_found'; end if;
end $$;

-- Deleting an entry also clears the link on every idea that pointed at it.
create function public.gm_delete_changelog(p_slug text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.changelog_entries where slug = p_slug;
  if not found then raise exception 'no such entry' using errcode = 'no_data_found'; end if;
  update public.ideas set changelog_slug = null, updated_at = now() where changelog_slug = p_slug;
end $$;

-- Numbers for the /admin home: New ideas since a moment (the GM's last visit, kept in their browser), all New ideas, drafts, hidden ideas.
create function public.gm_admin_counts(p_since timestamptz default null)
returns table (new_since bigint, new_total bigint, drafts bigint, hidden bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select
    (select count(*) from public.ideas i where i.status = 'new' and not i.hidden and (p_since is null or i.created_at > p_since)),
    (select count(*) from public.ideas i where i.status = 'new' and not i.hidden),
    (select count(*) from public.changelog_entries e where e.status = 'draft'),
    (select count(*) from public.ideas i where i.hidden);
end $$;

-- 0003's link function, now checking that the entry exists (an empty slug still clears the link).
create or replace function public.gm_link_changelog(p_idea uuid, p_slug text)
returns void
language plpgsql security definer set search_path = '' as $$
declare s text := nullif(btrim(p_slug), '');
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  if s is not null and not exists (select 1 from public.changelog_entries where slug = s) then
    raise exception 'no such changelog entry' using errcode = 'no_data_found';
  end if;
  update public.ideas set changelog_slug = s, updated_at = now() where id = p_idea;
  if not found then raise exception 'no such idea' using errcode = 'no_data_found'; end if;
end $$;

-- ---------------------------------------------------------------- function grants

revoke all on function public.list_changelog(boolean) from public, anon, authenticated;
revoke all on function public.gm_save_changelog(text, boolean, date, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.gm_publish_changelog(text, boolean) from public, anon, authenticated;
revoke all on function public.gm_delete_changelog(text) from public, anon, authenticated;
revoke all on function public.gm_admin_counts(timestamptz) from public, anon, authenticated;

grant execute on function public.list_changelog(boolean) to anon, authenticated, service_role;
grant execute on function public.gm_save_changelog(text, boolean, date, text, text, text, text, jsonb) to authenticated;
grant execute on function public.gm_publish_changelog(text, boolean) to authenticated;
grant execute on function public.gm_delete_changelog(text) to authenticated;
grant execute on function public.gm_admin_counts(timestamptz) to authenticated;

-- ---------------------------------------------------------------- seed: the seven existing entries, same text
-- Generated from content/changelog/*.md by scripts/changelog-seed-sql.mjs. They go in as published.
insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-12-06-a-new-look-for-the-builder$cl$, '2026-12-06', $cl$A new look for the builder, and a lot more in it$cl$, $cl$Builder 1.1$cl$, $cl$The builder gets its final design, new options for armor, traits and connections, longer text fields, and links that share your character from the address bar.$cl$, 'published', '2026-12-06T12:00:00Z', '2026-12-06T12:00:00Z', '2026-12-06T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 0, $cl$A fresh look: gold and violet, cut-corner cards, a "Sheet so far" panel that updates as you choose, and a sheet with a proper title page.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 1, $cl$Transformations, suggested traits for each class and community adjectives to start from.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 2, $cl$Bare Bones armor for Valor classes.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 3, $cl$Connections are now entries you add and remove yourself (up to 24), each with a character, a question and an answer.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 4, $cl$Experiences take a name and an optional description.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 5, $cl$A small book icon next to a choice opens the rulebook page it comes from.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 6, $cl$Open takes you to the sheet. If a character is not finished, the sheet says how many choices are left and offers Finish building.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'New', 7, $cl$Copy the sheet's address and you share a copy of the character.$cl$);
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'Improved', 0, $cl$Longer names, descriptions and answers fit, on the sheet and in print.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'Improved', 1, $cl$Printing keeps connections and Experience descriptions on the two-page sheet.$cl$),
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'Improved', 2, $cl$The Preview button on the home page works in more browsers, including Opera GX.$cl$);
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-06-a-new-look-for-the-builder$cl$, 'Fixed', 0, $cl$Old links and saved characters with a single-line Experience or the old three connections open correctly.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-12-05-character-builder$cl$, '2026-12-05', $cl$The Daggerheart character builder$cl$, $cl$Builder 1.0$cl$, $cl$Build a Daggerheart character step by step, with every choice linked to its page in the rulebook, then open it as a printable sheet.$cl$, 'published', '2026-12-05T12:00:00Z', '2026-12-05T12:00:00Z', '2026-12-05T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-05-character-builder$cl$, 'New', 0, $cl$The Character Builder, in the menu at the top of every page. Pick an ancestry, community, class and domain cards and the sheet fills in as you go.$cl$),
  ($cl$2026-12-05-character-builder$cl$, 'New', 1, $cl$Every choice links to the page in the book that explains it.$cl$),
  ($cl$2026-12-05-character-builder$cl$, 'New', 2, $cl$Your characters stay in your browser. No account needed.$cl$),
  ($cl$2026-12-05-character-builder$cl$, 'New', 3, $cl$Share a character with a link, or print the sheet.$cl$);
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-05-character-builder$cl$, 'Improved', 0, $cl$Behind-the-scenes updates to keep the site secure and fast.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-12-04-smoother-reading$cl$, '2026-12-04', $cl$Smoother reading in the books$cl$, null, $cl$Pages in the book reader now scroll one after another, like a long document.$cl$, 'published', '2026-12-04T12:00:00Z', '2026-12-04T12:00:00Z', '2026-12-04T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-12-04-smoother-reading$cl$, 'Improved', 0, $cl$Scroll down through a book continuously instead of flipping page by page. Arrow keys still step to the next page.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-11-21-skeletal-harvester$cl$, '2026-11-21', $cl$The Skeletal Harvester arrives$cl$, null, $cl$A new monster, the Skeletal Harvester, takes a seat at the table.$cl$, 'published', '2026-11-21T12:00:00Z', '2026-11-21T12:00:00Z', '2026-11-21T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-11-21-skeletal-harvester$cl$, 'New', 0, $cl$The Skeletal Harvester (Difficulty 18) is on the table, with its own attack card.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-11-20-table-pieces$cl$, '2026-11-20', $cl$Pieces on the table, and a sharper picture$cl$, null, $cl$Character pieces join the table scene, and everything on it is drawn more crisply.$cl$, 'published', '2026-11-20T12:00:00Z', '2026-11-20T12:00:00Z', '2026-11-20T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-11-20-table-pieces$cl$, 'New', 0, $cl$Character pieces now stand on the table.$cl$);
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-11-20-table-pieces$cl$, 'Improved', 0, $cl$The table scene looks sharper, especially on large and high-resolution screens.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-11-18-table-dice-and-attacks$cl$, '2026-11-18', $cl$The table gets dice and an attack card$cl$, null, $cl$The /table scene now has dice you can roll and an attack card for the monster on the table.$cl$, 'published', '2026-11-18T12:00:00Z', '2026-11-18T12:00:00Z', '2026-11-18T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-11-18-table-dice-and-attacks$cl$, 'New', 0, $cl$Roll Hope and Fear dice on the table.$cl$),
  ($cl$2026-11-18-table-dice-and-attacks$cl$, 'New', 1, $cl$An attack card sits beside the monster so you can see what it does at a glance.$cl$);

insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values ($cl$2026-11-15-the-books-go-live$cl$, '2026-11-15', $cl$Both books, every page, searchable$cl$, null, $cl$The site opens with the Daggerheart Core Rulebook and Hope & Fear, readable in the browser, with search across every page.$cl$, 'published', '2026-11-15T12:00:00Z', '2026-11-15T12:00:00Z', '2026-11-15T12:00:00Z');
insert into public.changelog_items (entry_slug, kind, position, text) values
  ($cl$2026-11-15-the-books-go-live$cl$, 'New', 0, $cl$Read the Daggerheart Core Rulebook and the Hope & Fear book page by page in your browser.$cl$),
  ($cl$2026-11-15-the-books-go-live$cl$, 'New', 1, $cl$Search either book and jump straight to the page that matches.$cl$),
  ($cl$2026-11-15-the-books-go-live$cl$, 'New', 2, $cl$Page thumbnails on the side so you can find your place quickly.$cl$);

