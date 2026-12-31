-- 0043: "select a part of the slide". It has its own quality test, and students see the button only while the latest one passed.
alter table public.eval_runs drop constraint if exists eval_runs_suite_check;
alter table public.eval_runs add constraint eval_runs_suite_check
  check (suite in ('grader', 'fraud', 'lesson', 'labgen', 'assistant', 'coach', 'summary', 'memory', 'slide'));

-- A run where the model was busy proves nothing either way, so it is skipped. Admins always see the feature, to try it first.
create or replace function public.slide_ready() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or coalesce((select passed from public.eval_runs
    where suite = 'slide' and status = 'done' and metrics->>'errors' = '0' order by created_at desc limit 1), false) $$;
revoke all on function public.slide_ready() from public, anon;
grant execute on function public.slide_ready() to authenticated;
