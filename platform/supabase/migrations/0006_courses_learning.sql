-- 0006: doctor courses (shared lectures + join code), university revenue share,
-- learning events (reports), spaced review, past exams, admin device tools.

-- ---------- teachers & courses ----------
create table public.teachers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  university text not null check (char_length(university) between 2 and 120),
  faculty text not null check (char_length(faculty) between 2 and 120),
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  university_share int not null default 100 check (university_share between 0 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.courses (owner_id);

alter table public.subjects add column course_id uuid references public.courses(id) on delete set null;
alter table public.documents add column course_id uuid references public.courses(id) on delete cascade;
create index on public.documents (course_id);

create table public.course_members (
  course_id uuid not null references public.courses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (course_id, user_id)
);
create index on public.course_members (user_id);

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.teachers where user_id = auth.uid());
$$;

create or replace function public.can_read_course(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.courses c where c.id = p_course and c.owner_id = auth.uid())
      or exists (select 1 from public.course_members m where m.course_id = p_course and m.user_id = auth.uid());
$$;

alter table public.teachers enable row level security;
alter table public.courses enable row level security;
alter table public.course_members enable row level security;

create policy "own teacher row" on public.teachers for select using (user_id = auth.uid());
create policy "course read" on public.courses for select using ((select public.is_active_session()) and public.can_read_course(id));
create policy "course insert" on public.courses for insert with check (owner_id = auth.uid() and (select public.is_active_session()) and (select public.is_teacher()));
create policy "course update" on public.courses for update using (owner_id = auth.uid() and (select public.is_active_session()))
  with check (owner_id = auth.uid());
create policy "own membership read" on public.course_members for select using (user_id = auth.uid() and (select public.is_active_session()));

-- course lectures: the doctor uploads once, every member reads them
create policy "course docs read" on public.documents for select using (
  course_id is not null and (select public.is_active_session()) and public.can_read_course(course_id));
create policy "course docs insert" on public.documents for insert with check (
  user_id = auth.uid() and course_id is not null and subject_id is null and (select public.is_active_session())
  and exists (select 1 from public.courses c where c.id = course_id and c.owner_id = auth.uid()));
create policy "course sections read" on public.sections for select using (
  (select public.is_active_session()) and exists (
    select 1 from public.documents d where d.id = document_id and d.course_id is not null and public.can_read_course(d.course_id)));
create policy "course lessons read" on public.lessons for select using (
  (select public.is_active_session()) and exists (
    select 1 from public.sections s join public.documents d on d.id = s.document_id
    where s.id = section_id and d.course_id is not null and public.can_read_course(d.course_id)));

-- a document belongs either to a student's subject or to a course, never both
alter table public.documents add constraint documents_one_owner check (subject_id is null or course_id is null);

-- students join with the code: creates their own subject (payment works as before)
create or replace function public.join_course(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c record; v_subject uuid;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'unauthorized'; end if;
  select * into c from public.courses where join_code = upper(trim(p_code)) and active;
  if not found then raise exception 'bad_code'; end if;
  select subject_id into v_subject from public.course_members where course_id = c.id and user_id = auth.uid();
  if found then return v_subject; end if;
  insert into public.subjects (user_id, name, course_id) values (auth.uid(), c.name, c.id) returning id into v_subject;
  insert into public.course_members (course_id, user_id, subject_id) values (c.id, auth.uid(), v_subject);
  return v_subject;
end $$;

-- ---------- access: own subject or course membership ----------
create or replace function public.document_access(p_user uuid, p_document uuid, p_kind text, p_free_lessons int, p_free_questions int)
returns text language plpgsql stable security definer set search_path = public, auth as $$
declare d record; v_paid timestamptz; v_created timestamptz;
begin
  select user_id, subject_id, course_id into d from public.documents where id = p_document;
  if not found then return 'locked'; end if;
  if d.course_id is not null then
    if exists (select 1 from public.courses where id = d.course_id and owner_id = p_user) then return 'paid'; end if;
    select s.paid_until into v_paid from public.course_members m join public.subjects s on s.id = m.subject_id
      where m.course_id = d.course_id and m.user_id = p_user;
    if not found then return 'locked'; end if;
  else
    if d.user_id <> p_user then return 'locked'; end if;
    select paid_until into v_paid from public.subjects where id = d.subject_id;
  end if;
  if v_paid is not null and v_paid > now() then return 'paid'; end if;
  select created_at into v_created from auth.users where id = p_user;
  if v_created is not null and now() < v_created + interval '7 days' then return 'trial'; end if;
  return 'locked';
end $$;

-- ---------- learning events, spaced review ----------
create table public.learning_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  kind text not null check (kind in ('lesson_done', 'check_right', 'check_wrong', 'predict_right', 'predict_wrong', 'explain_back', 'review_right', 'review_wrong')),
  created_at timestamptz not null default now()
);
create index on public.learning_events (section_id, created_at);
create index on public.learning_events (user_id, created_at);

create table public.review_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  interval_days int not null default 1,
  due_at timestamptz not null,
  primary key (user_id, section_id)
);
create index on public.review_items (user_id, due_at);

alter table public.learning_events enable row level security;
alter table public.review_items enable row level security;
create policy "own events read" on public.learning_events for select using (user_id = auth.uid());
create policy "own reviews read" on public.review_items for select using (user_id = auth.uid() and (select public.is_active_session()));

-- one call per learning action; right answers push the next review further away (1, 3, 7, 16, 35 days)
create or replace function public.record_learning(p_section uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'unauthorized'; end if;
  select exists (select 1 from public.sections s join public.documents d on d.id = s.document_id
    where s.id = p_section and (d.user_id = auth.uid() or (d.course_id is not null and public.can_read_course(d.course_id)))) into ok;
  if not ok then raise exception 'not_found'; end if;
  if (select count(*) from public.learning_events where user_id = auth.uid() and created_at > now() - interval '1 day') > 600 then
    raise exception 'daily_limit';
  end if;
  insert into public.learning_events (user_id, section_id, kind) values (auth.uid(), p_section, p_kind);
  if p_kind in ('check_wrong', 'review_wrong') then
    insert into public.review_items (user_id, section_id, interval_days, due_at) values (auth.uid(), p_section, 1, now() + interval '1 day')
      on conflict (user_id, section_id) do update set interval_days = 1, due_at = now() + interval '1 day';
  elsif p_kind in ('check_right', 'review_right', 'lesson_done') then
    insert into public.review_items (user_id, section_id, interval_days, due_at) values (auth.uid(), p_section, 3, now() + interval '3 days')
      on conflict (user_id, section_id) do update
        set interval_days = case when p_kind = 'lesson_done' then review_items.interval_days
                                 else least(60, (review_items.interval_days * 2.2)::int + 1) end,
            due_at = case when p_kind = 'lesson_done' then review_items.due_at
                          else now() + make_interval(days => least(60, (review_items.interval_days * 2.2)::int + 1)) end;
  end if;
end $$;

-- ---------- past exams (exam mode) ----------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 20 and 20000),
  created_at timestamptz not null default now()
);
alter table public.exams enable row level security;
create policy "own exams read" on public.exams for select using (user_id = auth.uid() and (select public.is_active_session()));
create policy "own exams insert" on public.exams for insert with check (
  user_id = auth.uid() and (select public.is_active_session())
  and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()));
create policy "own exams delete" on public.exams for delete using (user_id = auth.uid());

-- ---------- course report (doctor / admin) ----------
create or replace function public.course_report(p_course uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; c record;
begin
  select * into c from public.courses where id = p_course;
  if not found or not (c.owner_id = auth.uid() or exists (select 1 from public.admins where user_id = auth.uid())) then
    raise exception 'forbidden';
  end if;
  with m as (
    select m.user_id, s.paid_until from public.course_members m join public.subjects s on s.id = m.subject_id where m.course_id = p_course
  ), ev as (
    select e.* from public.learning_events e
    join public.sections sc on sc.id = e.section_id join public.documents d on d.id = sc.document_id
    where d.course_id = p_course and e.user_id in (select user_id from m)
  )
  select jsonb_build_object(
    'members', (select count(*) from m),
    'paid', (select count(*) from m where paid_until > now()),
    'university_share', c.university_share,
    'university_due', (select count(*) from m where paid_until > now()) * c.university_share,
    'active_7d', (select count(distinct user_id) from ev where created_at > now() - interval '7 days'),
    'lessons_done', (select count(*) from ev where kind = 'lesson_done'),
    'checks', (select count(*) from ev where kind in ('check_right', 'check_wrong')),
    'check_accuracy', (select round(100.0 * count(*) filter (where kind = 'check_right') / nullif(count(*), 0))
                       from ev where kind in ('check_right', 'check_wrong')),
    'lectures', coalesce((select jsonb_agg(x order by x->>'title') from (
        select jsonb_build_object('title', d.title,
          'done', count(e.*) filter (where e.kind = 'lesson_done'),
          'accuracy', round(100.0 * count(e.*) filter (where e.kind = 'check_right')
                      / nullif(count(e.*) filter (where e.kind in ('check_right', 'check_wrong')), 0))) as x
        from public.documents d left join public.sections sc on sc.document_id = d.id
        left join ev e on e.section_id = sc.id
        where d.course_id = p_course group by d.id, d.title) q), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- ---------- admin tools ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.admin_student(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare u record;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select id, email, created_at into u from auth.users where lower(email) = lower(trim(p_email));
  if not found then return null; end if;
  return jsonb_build_object(
    'id', u.id, 'email', u.email, 'created_at', u.created_at,
    'name', (select full_name from public.profiles where id = u.id),
    'teacher', exists (select 1 from public.teachers where user_id = u.id),
    'blocked', (select blocked_reason from public.account_origins where user_id = u.id),
    'session_at', (select updated_at from public.active_sessions where user_id = u.id),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', device_id, 'agent', user_agent, 'last', last_seen) order by last_seen desc)
                         from public.user_devices where user_id = u.id), '[]'::jsonb));
end $$;

create or replace function public.admin_remove_device(p_device text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.user_devices where device_id = p_device;
end $$;

create or replace function public.admin_reset_session(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.active_sessions where user_id = p_user;
end $$;

create or replace function public.admin_set_teacher(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_on then insert into public.teachers (user_id) values (p_user) on conflict do nothing;
  else delete from public.teachers where user_id = p_user; end if;
end $$;

-- ---------- grants ----------
revoke all on public.teachers, public.courses, public.course_members, public.learning_events, public.review_items, public.exams from anon, authenticated;
grant select on public.teachers, public.course_members, public.learning_events, public.review_items to authenticated;
grant select on public.courses to authenticated;
grant insert (name, university, faculty) on public.courses to authenticated;   -- share + code are set by the server/admin
grant update (name, active) on public.courses to authenticated;
grant select, insert, delete on public.exams to authenticated;
grant all on public.teachers, public.courses, public.course_members, public.learning_events,
  public.review_items, public.exams to service_role;
revoke all on function public.join_course(text), public.record_learning(uuid, text), public.course_report(uuid),
  public.admin_student(text), public.admin_remove_device(text), public.admin_reset_session(uuid),
  public.admin_set_teacher(uuid, boolean), public.is_teacher(), public.is_admin(), public.can_read_course(uuid) from public, anon;
grant execute on function public.join_course(text), public.record_learning(uuid, text), public.course_report(uuid),
  public.admin_student(text), public.admin_remove_device(text), public.admin_reset_session(uuid),
  public.admin_set_teacher(uuid, boolean), public.is_teacher(), public.is_admin(), public.can_read_course(uuid) to authenticated;
grant execute on function public.document_access(uuid, uuid, text, int, int) to service_role;
