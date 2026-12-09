-- 0008: Study Coach agent — upcoming assessments (student's own or set by the professor), a day-by-day study plan,
-- and weak-spot analysis per lecture part.

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,  -- student, or the professor for course-wide ones
  subject_id uuid references public.subjects(id) on delete cascade,   -- a student's own
  course_id uuid references public.courses(id) on delete cascade,     -- set by the professor for all members
  kind text not null check (kind in ('quiz', 'midterm', 'final', 'practical', 'other')),
  title text not null check (char_length(title) between 2 and 120),
  due_date date not null,
  document_ids uuid[] not null default '{}' check (cardinality(document_ids) <= 40),  -- lectures in scope
  scope_note text not null default '' check (char_length(scope_note) <= 2000),       -- "what the professor said to focus on"
  created_at timestamptz not null default now(),
  check ((subject_id is null) <> (course_id is null))
);
create index on public.assessments (subject_id);
create index on public.assessments (course_id);

create table public.plan_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('study', 'practice', 'review', 'weakness', 'mock', 'rest')),
  title text not null check (char_length(title) between 2 and 160),
  detail text not null default '' check (char_length(detail) <= 600),
  document_id uuid references public.documents(id) on delete cascade,
  section_idx int,
  minutes int not null default 30 check (minutes between 5 and 240),
  status text not null default 'todo' check (status in ('todo', 'done', 'skipped')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.plan_tasks (user_id, day);
create index on public.plan_tasks (assessment_id);

-- The agent's summary for the student (focus areas, weak spots, strategy). One per student per assessment.
create table public.plan_summaries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  summary jsonb not null,
  minutes_per_day int not null,
  created_at timestamptz not null default now(),
  primary key (user_id, assessment_id)
);

alter table public.assessments enable row level security;
alter table public.plan_tasks enable row level security;
alter table public.plan_summaries enable row level security;

create or replace function public.can_read_assessment(a public.assessments) returns boolean
language sql stable security definer set search_path = public as $$
  select a.user_id = auth.uid() or (a.course_id is not null and public.can_read_course(a.course_id));
$$;

create policy "assessments read" on public.assessments for select using ((select public.is_active_session()) and public.can_read_assessment(assessments));
create policy "assessments insert" on public.assessments for insert with check (
  user_id = auth.uid() and (select public.is_active_session()) and (
    (subject_id is not null and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()))
    or (course_id is not null and exists (select 1 from public.courses c where c.id = course_id and c.owner_id = auth.uid()))));
create policy "assessments update" on public.assessments for update using (user_id = auth.uid() and (select public.is_active_session()))
  with check (user_id = auth.uid());
create policy "assessments delete" on public.assessments for delete using (user_id = auth.uid());

create policy "own tasks read" on public.plan_tasks for select using (user_id = auth.uid() and (select public.is_active_session()));
create policy "own tasks status" on public.plan_tasks for update using (user_id = auth.uid() and (select public.is_active_session()))
  with check (user_id = auth.uid());
create policy "own summary read" on public.plan_summaries for select using (user_id = auth.uid() and (select public.is_active_session()));

revoke all on public.assessments, public.plan_tasks, public.plan_summaries from anon, authenticated;
grant select, insert, delete on public.assessments to authenticated;
grant update (kind, title, due_date, document_ids, scope_note) on public.assessments to authenticated;
grant select on public.plan_tasks, public.plan_summaries to authenticated;
grant update (status) on public.plan_tasks to authenticated;    -- students only tick tasks; the agent writes plans server-side
grant all on public.assessments, public.plan_tasks, public.plan_summaries to service_role;

-- Weak spots for one student over given lectures: per lecture part, lessons done, check accuracy, last activity.
create or replace function public.weak_spots(p_user uuid, p_documents uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'doc_title'), (x->>'idx')::int), '[]'::jsonb) from (
    select jsonb_build_object(
      'document_id', d.id, 'doc_title', d.title, 'idx', s.idx, 'pages', s.page_from || '-' || s.page_to,
      'heading', left(regexp_replace(s.body, '\s+', ' ', 'g'), 70),
      'lesson_done', bool_or(e.kind = 'lesson_done'),
      'right', count(*) filter (where e.kind in ('check_right', 'review_right', 'predict_right')),
      'wrong', count(*) filter (where e.kind in ('check_wrong', 'review_wrong', 'predict_wrong')),
      'last_seen', max(e.created_at)) as x
    from public.documents d join public.sections s on s.document_id = d.id
    left join public.learning_events e on e.section_id = s.id and e.user_id = p_user
    where d.id = any(p_documents)
    group by d.id, d.title, s.id, s.idx, s.page_from, s.page_to, s.body
  ) q;
$$;
revoke all on function public.weak_spots(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.weak_spots(uuid, uuid[]) to service_role;
