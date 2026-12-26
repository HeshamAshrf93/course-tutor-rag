-- 0034 (Hesham, 26 Dec 2026): three totals for the public home page. Counts only: no names, no dates, nothing per person.
--   visitors  different browsers that ever opened the site (counted since 0027)
--   students  everyone who signed up, even if they never opened a lesson (same number as the dashboard)
--   lessons   lessons explained so far
create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'visitors', (select count(distinct visitor) from public.site_visits),
    'students', (select count(*) from auth.users),
    'lessons', (select count(*) from public.lessons));
$$;
revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
