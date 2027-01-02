-- 0047: "say it in English" on a lesson step. It has its own quality test, and students see the button only while the latest one passed.
alter table public.eval_runs drop constraint if exists eval_runs_suite_check;
alter table public.eval_runs add constraint eval_runs_suite_check
  check (suite in ('grader', 'fraud', 'lesson', 'labgen', 'assistant', 'coach', 'summary', 'memory', 'slide', 'english'));

create or replace function public.english_ready() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or coalesce((select passed from public.eval_runs
    where suite = 'english' and engine = 'live' and status = 'done' and metrics->>'errors' = '0' order by created_at desc limit 1), false) $$;
revoke all on function public.english_ready() from public, anon;
grant execute on function public.english_ready() to authenticated;

-- Kept with the step, so the next press (or the next student of the same course) costs nothing. Only that one key changes,
-- and only if the step still says what was translated: the lesson may have been rebuilt meanwhile.
create or replace function public.save_step_english(p_section uuid, p_step int, p_say text, p_english jsonb) returns void
language sql security definer set search_path = public as $$
  update public.lessons set content = jsonb_set(content, array['steps', p_step::text, 'say_en'], p_english)
  where section_id = p_section and p_step >= 0 and content->'steps'->p_step->>'say' = p_say $$;
revoke all on function public.save_step_english(uuid, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_step_english(uuid, int, text, jsonb) to service_role;
