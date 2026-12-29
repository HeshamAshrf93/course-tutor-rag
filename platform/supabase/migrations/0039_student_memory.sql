-- 0039: student memory (Hesham, 29 Dec 2026). Requirements: platform/evals/memory_spec.md
-- One row per student and lecture part: the last question they got wrong there, what they picked, and the right answer.
-- The browser sends only the number of the option. The text always comes from the saved lesson.

create table public.student_mistakes (
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  heading text not null default '',
  question text not null,
  picked text not null,
  right_answer text not null,
  times int not null default 1,
  last_wrong_at timestamptz not null default now(),
  fixed_at timestamptz,                                  -- null = still open
  primary key (user_id, section_id)
);
create index student_mistakes_open on public.student_mistakes (user_id, subject_id, last_wrong_at desc) where fixed_at is null;
create index student_mistakes_section on public.student_mistakes (section_id);
create index student_mistakes_subject on public.student_mistakes (subject_id);

-- Only the student reads or erases their own rows. Nobody writes them directly: not the student, not a doctor, not an admin.
alter table public.student_mistakes enable row level security;
create policy "own mistakes read" on public.student_mistakes for select using (user_id = auth.uid() and (select public.is_active_session()));
create policy "own mistakes erase" on public.student_mistakes for delete using (user_id = auth.uid() and (select public.is_active_session()));
revoke all on public.student_mistakes from anon, authenticated;
grant select, delete on public.student_mistakes to authenticated;
grant all on public.student_mistakes to service_role;

-- The caller's own subject that a lecture part belongs to (their upload, or the course they joined). Null for anyone else.
create or replace function public.my_subject_of(p_section uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select su.id from public.subjects su where su.id = d.subject_id and su.user_id = auth.uid()),
    (select m.subject_id from public.course_members m where m.course_id = d.course_id and m.user_id = auth.uid()))
  from public.sections s join public.documents d on d.id = s.document_id where s.id = p_section;
$$;

-- A right answer later in the same part closes the mistake, wherever that answer came from (lesson, review or lab).
create or replace function public.close_mistake() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.student_mistakes set fixed_at = new.created_at
    where user_id = new.user_id and section_id = new.section_id and fixed_at is null;
  return null;
end $$;
create trigger close_mistake after insert on public.learning_events
  for each row when (new.kind in ('check_right', 'review_right')) execute function public.close_mistake();

-- One answer to a part's check question. The server decides right or wrong, records it as before (level, next review),
-- and remembers a wrong one. The guess before the explanation is not sent here: it is not a mistake.
create or replace function public.record_answer(p_section uuid, p_kind text, p_picked int) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_title text; v_check jsonb; v_right boolean; v_subject uuid;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'unauthorized'; end if;
  if p_kind is null or p_kind not in ('check', 'review') then raise exception 'bad_kind'; end if;
  select content->>'title', content->'check' into v_title, v_check from public.lessons where section_id = p_section;
  if v_check is null or jsonb_typeof(v_check->'options') is distinct from 'array' then raise exception 'not_found'; end if;
  if p_picked is null or p_picked < 0 or p_picked >= jsonb_array_length(v_check->'options') then raise exception 'bad_option'; end if;
  v_right := p_picked = (v_check->>'answer_index')::int;
  -- Checks that this student can read the part, and the daily limit.
  perform public.record_learning(p_section, p_kind || case when v_right then '_right' else '_wrong' end);
  if v_right then return true; end if;

  v_subject := public.my_subject_of(p_section);
  if v_subject is null then return false; end if;       -- a doctor trying their own lecture
  insert into public.student_mistakes as m (user_id, section_id, subject_id, heading, question, picked, right_answer)
    values (auth.uid(), p_section, v_subject, coalesce(v_title, ''), v_check->>'question',
            v_check->'options'->>p_picked, v_check->'options'->>((v_check->>'answer_index')::int))
    on conflict (user_id, section_id) do update set
      subject_id = excluded.subject_id, heading = excluded.heading, question = excluded.question,
      picked = excluded.picked, right_answer = excluded.right_answer,
      times = case when m.question = excluded.question then m.times + 1 else 1 end,
      last_wrong_at = now(), fixed_at = null;
  return false;
end $$;

-- The caller's open mistakes in the same subject as this part, newest first. RLS applies (security invoker).
-- p_others: leave out this part itself, so the hint before a lesson never gives away the lesson's own question.
create or replace function public.my_open_mistakes(p_section uuid, p_limit int, p_others boolean default false)
returns table (section_id uuid, heading text, question text, picked text, right_answer text, times int, last_wrong_at timestamptz)
language sql stable set search_path = public as $$
  select m.section_id, m.heading, m.question, m.picked, m.right_answer, m.times, m.last_wrong_at
  from public.student_mistakes m
  where m.user_id = auth.uid() and m.fixed_at is null and m.subject_id = public.my_subject_of(p_section)
    and not (p_others and m.section_id = p_section)
  order by m.last_wrong_at desc limit least(greatest(p_limit, 0), 10);
$$;

-- The success measure, for the dashboard. Totals only, no names.
-- Of the parts a student got wrong (once per part per day), how many did they get right the next time they were asked,
-- within 14 days. "Next time" starts an hour later, so trying again on the spot does not count.
insert into public.app_settings (key, value) values ('memory_started', to_jsonb(now())) on conflict (key) do nothing;
create or replace function public.admin_memory_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_start timestamptz; r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select (value #>> '{}')::timestamptz into v_start from public.app_settings where key = 'memory_started';
  with wrong as (
    select e.user_id, e.section_id, max(e.created_at) as at from public.learning_events e
    where e.kind in ('check_wrong', 'review_wrong')
    group by e.user_id, e.section_id, (e.created_at at time zone 'Africa/Cairo')::date
  ), again as (
    select w.at, n.kind from wrong w cross join lateral (
      select e.kind from public.learning_events e
      where e.user_id = w.user_id and e.section_id = w.section_id
        and e.kind in ('check_right', 'check_wrong', 'review_right', 'review_wrong')
        and e.created_at > w.at + interval '1 hour' and e.created_at <= w.at + interval '14 days'
      order by e.created_at limit 1) n
  )
  select jsonb_build_object('target', 70, 'started', v_start,
    'before', jsonb_build_object('wrong', (select count(*) from wrong where at < v_start), 'asked', count(*) filter (where at < v_start),
      'right', count(*) filter (where at < v_start and kind like '%\_right')),
    'after', jsonb_build_object('wrong', (select count(*) from wrong where at >= v_start), 'asked', count(*) filter (where at >= v_start),
      'right', count(*) filter (where at >= v_start and kind like '%\_right')))
  into r from again;
  return r;
end $$;

revoke all on function public.my_subject_of(uuid), public.close_mistake(), public.record_answer(uuid, text, int),
  public.my_open_mistakes(uuid, int, boolean), public.admin_memory_stats() from public, anon, authenticated;
grant execute on function public.my_subject_of(uuid), public.record_answer(uuid, text, int),
  public.my_open_mistakes(uuid, int, boolean), public.admin_memory_stats() to authenticated;

-- The new eval suite.
alter table public.eval_runs drop constraint if exists eval_runs_suite_check;
alter table public.eval_runs add constraint eval_runs_suite_check
  check (suite in ('grader', 'fraud', 'lesson', 'labgen', 'assistant', 'coach', 'summary', 'memory'));
