-- 0004_feedback_policy_fix.sql
-- Fix for 0003: the vote and comment insert policies checked the idea with a subquery that runs under the caller's
-- row level security, and players can only select their own ideas, so nobody could vote or comment on someone else's
-- request. The check now goes through a security-definer function that returns only true/false (no row data).

create function public.idea_is_open(p_idea uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ideas i where i.id = p_idea and not i.hidden)
$$;
revoke all on function public.idea_is_open(uuid) from public, anon, authenticated;
grant execute on function public.idea_is_open(uuid) to authenticated, service_role;

drop policy votes_insert on public.idea_votes;
create policy votes_insert on public.idea_votes for insert to authenticated
  with check ((select auth.uid()) = user_id and public.idea_is_open(idea_id));

drop policy comments_insert on public.idea_comments;
create policy comments_insert on public.idea_comments for insert to authenticated
  with check ((select auth.uid()) = user_id and not hidden and public.idea_is_open(idea_id));
