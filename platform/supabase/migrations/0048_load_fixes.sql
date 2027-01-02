-- 0048: found by the load test of 2 Jan 2027 with 3,000 made-up students.
-- The home page asks for the coming exams. The old rule called a function on every exam of every student (45 ms with 15,000
-- exams, and growing with each student). Same rule, but the database now goes straight to the student's own rows.
create or replace function public.my_course_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.courses where owner_id = auth.uid()
  union select course_id from public.course_members where user_id = auth.uid() $$;
revoke all on function public.my_course_ids() from public, anon;
grant execute on function public.my_course_ids() to authenticated;

create index if not exists assessments_user_due on public.assessments (user_id, due_date);
drop policy "assessments read" on public.assessments;
create policy "assessments read" on public.assessments for select using (
  (select public.is_active_session()) and (user_id = auth.uid() or course_id = any (array(select public.my_course_ids()))));

-- Search always looks inside one lecture (a handful of parts), so this index was never used. It took about an eighth of the database.
drop index if exists public.sections_fts;
