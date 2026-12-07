-- 0006: a new idea status, 'next', between Planned and In progress.
-- Only the two status checks and gm_set_status's list change. Tables, policies, other functions and grants are untouched.
-- The checks were created inline in 0003, so Postgres named them ideas_status_check and idea_status_events_status_check.

alter table public.ideas drop constraint ideas_status_check;
alter table public.ideas add constraint ideas_status_check
  check (status in ('new', 'planned', 'next', 'in_progress', 'shipped', 'not_planned'));

alter table public.idea_status_events drop constraint idea_status_events_status_check;
alter table public.idea_status_events add constraint idea_status_events_status_check
  check (status in ('new', 'planned', 'next', 'in_progress', 'shipped', 'not_planned'));

-- Same body as 0003; only the list of allowed statuses gains 'next'.
-- create or replace keeps the existing owner and grants (execute for authenticated only), so no grant changes here.
create or replace function public.gm_set_status(p_idea uuid, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_gm() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('new', 'planned', 'next', 'in_progress', 'shipped', 'not_planned') then
    raise exception 'unknown status' using errcode = 'check_violation';
  end if;
  update public.ideas set status = p_status, status_changed_at = now(), updated_at = now() where id = p_idea;
  if not found then raise exception 'no such idea' using errcode = 'no_data_found'; end if;
  insert into public.idea_status_events (idea_id, status, note) values (p_idea, p_status, nullif(btrim(p_note), ''));
end $$;
